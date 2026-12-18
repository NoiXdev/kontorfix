<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { useUrlTab } from '@/composables/useUrlTab';
import AppLayout from '@/layouts/AppLayout.vue';
import LizenzEditor, { type LicencePreview } from '@/pages/admin/packages/partials/LizenzEditor.vue';
import { type BreadcrumbItem } from '@/types';
import { Head, router } from '@inertiajs/vue3';
import { Badge, Tabs } from '@noix-dev/brix-vue';
import { ShieldCheck, Trash2 } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import { HEADER_COPY, ORG_TABS, TAB_LABELS, type OrgTab } from './organizations';
import OrganizationHeader from './partials/OrganizationHeader.vue';
import SettingsTab from './partials/SettingsTab.vue';

interface RegistryRow {
    id: string;
    name: string;
    slug: string;
    // Supplied by App\Services\Registry\RegistryUrl — the /r/{org}/{registry} address,
    // stated once in PHP rather than reassembled here from the bare slug.
    url_path: string;
    packages_count: number;
    domains: string[];
}

interface UserRow {
    id: string;
    name: string;
    email: string | null;
    role: string;
    is_super_admin?: boolean;
}

interface MemberRow {
    id: string;
    name: string;
    email: string | null;
    role?: string;
}

interface TokenRow {
    id: string;
    name: string;
    ability: string;
    group: string | null;
}

/**
 * One org-wide licence this organization holds, as `OrganizationController::show()` sends
 * it — the "Lizenzierte Pakete" section, the customer-page twin of the package page's
 * "Organisationen" block (`freigaben.ts`'s `OrganizationLicenceRow`). `expired` is computed
 * server-side, the same way `PackageController::organizationLicences()` computes it for the
 * other entry point, so the two never compare `available_until` against "now" differently.
 */
interface LicenceRow {
    package_id: string;
    package_name: string;
    package_type: string;
    version_min: string | null;
    version_max: string | null;
    available_until: string | null;
    expired: boolean;
}

/** One package the "Paket lizenzieren" picker may offer: shared, non-Docker, not yet licensed. */
interface LicensablePackage {
    id: string;
    name: string;
    type: string;
}

const props = defineProps<{
    organization: {
        id: string;
        name: string;
        slug: string;
        is_operator: boolean;
        // Whether this customer has a portal at all. Off means /c/{slug} answers 404; the
        // organization's registries keep serving. Not the per-registry `portal_enabled`,
        // which only hides one card inside an open portal.
        portal_enabled: boolean;
        notification_cadence: string;
        // Three states: null inherits the instance setting („Erben“), true/false are this
        // organization's own answer. Deliberately not a plain boolean — a two-state switch
        // cannot express "inherit" and would write an explicit false for every organization
        // the first time anyone saved this form.
        oci_auto_create_repositories: boolean | null;
        // How many registries this organization owns — every one of them changes URL when
        // the organization slug changes, since it is the first segment of each address.
        // Supplied so the confirmation dialog can name the count rather than guess it from
        // a `registries` list that a future page might paginate or filter.
        registries_count: number;
    };
    // The bare URL form with both slugs left open: the slug consequences substitute into it and
    // never assemble a path themselves (organizations.ts `slugChange`).
    registryUrlTemplate: string;
    // The portal's address form with the organization slug left open, used the same way.
    portalPathTemplate: string;
    registryTypes: { global: string[]; effective: string[]; overridden: boolean };
    // `global` is the instance-wide ceiling, `effective` the intersection of that ceiling
    // AND this organization's own choice. Both come from PHP so the page never forms that
    // intersection a second time — and possibly differently. Same reason
    // `registryTypes.effective` is computed there.
    ociAutoCreate: { global: boolean; effective: boolean };
    registries: RegistryRow[];
    users: UserRow[];
    members: MemberRow[];
    assignableUsers: MemberRow[];
    tokens: TokenRow[];
    licences: LicenceRow[];
    licensablePackages: LicensablePackage[];
}>();

const tab = useUrlTab<OrgTab>(() => ORG_TABS, 'einstellungen');

// Tasks 8 and 9 rebuild the other panels; the counts are the tabs' own.
const tabItems = computed(() => [
    { value: 'einstellungen', label: TAB_LABELS.einstellungen },
    { value: 'lizenzen', label: TAB_LABELS.lizenzen, count: props.licences.length },
    { value: 'registries', label: TAB_LABELS.registries, count: props.registries.length },
    { value: 'mitglieder', label: TAB_LABELS.mitglieder, count: props.users.length + props.members.length },
    { value: 'tokens', label: TAB_LABELS.tokens, count: props.tokens.length },
]);

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Kunden', href: '/admin/organizations' },
    { title: props.organization.name, href: route('admin.organizations.show', props.organization.id) },
];

const roleOptions = [
    { value: 'admin', label: 'Admin' },
    { value: 'maintainer', label: 'Maintainer' },
    { value: 'member', label: 'Member' },
];

const addUserId = ref('');
const addRole = ref('member');

function attachMember() {
    if (!addUserId.value) {
        return;
    }
    router.post(
        route('admin.organizations.members.store', props.organization.id),
        { user_id: addUserId.value, role: addRole.value },
        {
            preserveScroll: true,
            onSuccess: () => {
                addUserId.value = '';
                addRole.value = 'member';
            },
        },
    );
}

function detachMember(userId: string) {
    router.delete(route('admin.organizations.members.destroy', [props.organization.id, userId]), { preserveScroll: true });
}

// --- The licence editor dialog: the customer-page entry point over the same write surface
// the package page's "Organisationen" block uses (`Admin\OrganizationPackageController`).
// Embeds LizenzEditor.vue — the one editor both hosts share — with packages as the picker's
// options rather than organizations, and posts through the organization-first routes
// instead of the package-first ones. ---

type LicenceEditorMode = 'create' | 'edit';

const licenceEditorOpen = ref(false);
const licenceEditorMode = ref<LicenceEditorMode>('create');
const licenceEditorTarget = ref<LicenceRow | null>(null);
const licenceEditorErrors = ref<Record<string, string>>({});
const licenceEditorSaving = ref(false);

const licenceEditorInitial = computed(() => {
    const target = licenceEditorTarget.value;

    return target === null
        ? { id: null, availableUntil: '', versionMin: '', versionMax: '' }
        : {
              id: target.package_id,
              availableUntil: target.available_until ?? '',
              versionMin: target.version_min ?? '',
              versionMax: target.version_max ?? '',
          };
});

function openLicenceEditor(row?: LicenceRow) {
    licenceEditorMode.value = row ? 'edit' : 'create';
    licenceEditorTarget.value = row ?? null;
    licenceEditorErrors.value = {};
    licenceEditorOpen.value = true;
}

function closeLicenceEditor() {
    licenceEditorOpen.value = false;
}

const licencePreview = ref<LicencePreview | null>(null);

/**
 * Asks the server what the entered window would do before it is written. Fetched rather
 * than computed here on purpose: comparing versions in the browser needs ecosystem-aware
 * ordering, and the last client-side attempt rated `2.0.0-beta1` equal to `2.0.0`. The
 * endpoint runs the same method that later decides for real.
 */
async function fetchLicencePreview(payload: {
    id: string | null;
    available_until: string | null;
    version_min: string | null;
    version_max: string | null;
}) {
    if (payload.id === null) {
        licencePreview.value = null;

        return;
    }

    licencePreview.value = null;

    try {
        const response = await fetch(route('admin.organizations.licences.preview', props.organization.id), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ ...payload, package_id: payload.id }),
        });

        licencePreview.value = response.ok ? await response.json() : null;
    } catch {
        // A failed preview stays silent rather than claiming anything: it is an aid, and a
        // wrong count is worse than none where the operator is about to act on it.
        licencePreview.value = null;
    }
}

function saveLicence(payload: { id: string | null; available_until: string | null; version_min: string | null; version_max: string | null }) {
    licenceEditorSaving.value = true;
    licenceEditorErrors.value = {};

    const options = {
        preserveScroll: true,
        onSuccess: () => closeLicenceEditor(),
        onError: (errors: Record<string, string>) => {
            licenceEditorErrors.value = errors;
        },
        onFinish: () => {
            licenceEditorSaving.value = false;
        },
    };

    if (licenceEditorMode.value === 'create') {
        router.post(
            route('admin.organizations.licences.store', props.organization.id),
            {
                package_id: payload.id,
                available_until: payload.available_until,
                version_min: payload.version_min,
                version_max: payload.version_max,
            },
            options,
        );
    } else {
        const packageId = licenceEditorTarget.value?.package_id ?? '';
        router.put(
            route('admin.organizations.licences.update', [props.organization.id, packageId]),
            {
                available_until: payload.available_until,
                version_min: payload.version_min,
                version_max: payload.version_max,
            },
            options,
        );
    }
}

function removeLicence(row: LicenceRow) {
    router.delete(route('admin.organizations.licences.destroy', [props.organization.id, row.package_id]), {
        preserveScroll: true,
        // Same confirm-then-cancel shape Freigaben.vue's removeLicence() uses: a declined
        // dialog cancels the request outright, via onBefore.
        onBefore: () =>
            confirm(
                `Lizenz für „${row.package_name}" wirklich entfernen?\n\n` +
                    'Anders als ein Ablaufdatum entfernt dies nur die organisationsweite Obergrenze: bestehende ' +
                    'Registry-Freigaben dieser Organisation bleiben unverändert bestehen.',
            ),
    });
}
</script>

<template>
    <Head :title="props.organization.name" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <OrganizationHeader :organization="props.organization" :portal-path-template="props.portalPathTemplate" />

            <Tabs
                :items="tabItems"
                :model-value="tab"
                kind="tabs"
                force-mount
                :list-label="HEADER_COPY.tabsLabel"
                @update:model-value="tab = $event as OrgTab"
            >
                <template #einstellungen>
                    <div class="pt-4">
                        <SettingsTab
                            :organization="props.organization"
                            :registry-url-template="props.registryUrlTemplate"
                            :portal-path-template="props.portalPathTemplate"
                            :registry-types="props.registryTypes"
                            :oci-auto-create="props.ociAutoCreate"
                            :registries="props.registries"
                        />
                    </div>
                </template>

                <template #lizenzen>
                    <div class="pt-4">
                        <div class="space-y-4">
                            <div class="flex items-center justify-between">
                                <h2 class="text-lg font-medium">Lizenzierte Pakete</h2>
                                <Button size="sm" :disabled="props.licensablePackages.length === 0" @click="openLicenceEditor()">
                                    Paket lizenzieren
                                </Button>
                            </div>

                            <p class="text-sm text-muted-foreground">
                                Eine Lizenz wird über die organisationsweite Quelle ausgeliefert und ist zugleich die Obergrenze für jede Registry
                                dieser Organisation. Läuft sie ab, liefert auch keine Registry dieses Paket mehr — eine Lizenz zu entfernen hebt
                                dagegen nur die Obergrenze auf.
                            </p>

                            <table class="w-full text-sm">
                                <thead>
                                    <tr class="text-left text-muted-foreground">
                                        <th class="py-2 font-medium">Paket</th>
                                        <th class="font-medium">Versionsfenster</th>
                                        <th class="font-medium">Verfügbar bis</th>
                                        <th></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr v-for="licence in props.licences" :key="licence.package_id">
                                        <td class="py-2">{{ licence.package_name }}</td>
                                        <td>{{ licence.version_min ?? '–' }} bis {{ licence.version_max ?? '–' }}</td>
                                        <td>
                                            <span v-if="licence.expired" class="text-destructive">abgelaufen</span>
                                            <span v-else>{{ licence.available_until ?? 'unbegrenzt' }}</span>
                                        </td>
                                        <td class="text-right">
                                            <Button size="sm" variant="ghost" @click="openLicenceEditor(licence)">Bearbeiten</Button>
                                            <Button size="sm" variant="ghost" @click="removeLicence(licence)">Entfernen</Button>
                                        </td>
                                    </tr>
                                    <tr v-if="props.licences.length === 0">
                                        <td colspan="4" class="py-8 text-center text-muted-foreground">Keine lizenzierten Pakete.</td>
                                    </tr>
                                </tbody>
                            </table>

                            <LizenzEditor
                                v-model:open="licenceEditorOpen"
                                :mode="licenceEditorMode"
                                :title="licenceEditorMode === 'create' ? 'Paket lizenzieren' : 'Lizenz bearbeiten'"
                                picker-label="Paket"
                                :options="props.licensablePackages.map((p) => ({ value: p.id, label: p.name }))"
                                :initial="licenceEditorInitial"
                                :errors="licenceEditorErrors"
                                :saving="licenceEditorSaving"
                                :preview="licencePreview"
                                @preview="fetchLicencePreview"
                                @submit="saveLicence"
                            />
                        </div>
                    </div>
                </template>

                <template #registries>
                    <div class="pt-4">
                        <section class="flex flex-col gap-3">
                            <h2 class="text-lg font-medium">Registries</h2>
                            <div class="overflow-x-auto rounded-xl border border-border">
                                <table class="w-full text-left text-sm">
                                    <thead class="border-b border-border bg-muted">
                                        <tr>
                                            <th class="px-4 py-3 font-medium">Name</th>
                                            <th class="px-4 py-3 font-medium">URL</th>
                                            <th class="px-4 py-3 font-medium">Pakete</th>
                                            <th class="px-4 py-3 font-medium">Domains</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr v-for="registry in props.registries" :key="registry.id" class="border-b border-border last:border-0">
                                            <td class="px-4 py-3">{{ registry.name }}</td>
                                            <td class="px-4 py-3 font-mono text-xs">{{ registry.url_path }}</td>
                                            <td class="px-4 py-3">{{ registry.packages_count }}</td>
                                            <td class="px-4 py-3 font-mono text-xs">{{ registry.domains.join(', ') || '—' }}</td>
                                        </tr>
                                        <tr v-if="props.registries.length === 0">
                                            <td colspan="4" class="px-4 py-8 text-center text-muted-foreground">Keine Registries.</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </section>
                    </div>
                </template>

                <template #mitglieder>
                    <div class="flex flex-col gap-6 pt-4">
                        <section class="flex flex-col gap-3">
                            <h2 class="text-lg font-medium">Nutzer</h2>
                            <div class="overflow-x-auto rounded-xl border border-border">
                                <table class="w-full text-left text-sm">
                                    <thead class="border-b border-border bg-muted">
                                        <tr>
                                            <th class="px-4 py-3 font-medium">Name</th>
                                            <th class="px-4 py-3 font-medium">E-Mail</th>
                                            <th class="px-4 py-3 font-medium">Rolle</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr v-for="user in props.users" :key="user.id" class="border-b border-border last:border-0">
                                            <td class="px-4 py-3">
                                                <span class="flex items-center gap-2">
                                                    {{ user.name }}
                                                    <Badge v-if="user.is_super_admin" tone="info"
                                                        ><ShieldCheck class="size-3" aria-hidden="true" />Super-Admin</Badge
                                                    >
                                                </span>
                                            </td>
                                            <td class="px-4 py-3">{{ user.email ?? '—' }}</td>
                                            <td class="px-4 py-3">{{ user.role }}</td>
                                        </tr>
                                        <tr v-if="props.users.length === 0">
                                            <td colspan="3" class="px-4 py-8 text-center text-muted-foreground">Keine Nutzer.</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </section>

                        <section class="flex flex-col gap-3">
                            <div>
                                <h2 class="text-lg font-medium">Weitere Mitglieder</h2>
                                <p class="text-sm text-muted-foreground">
                                    Nutzer anderer Organisationen, die zusätzlich Zugriff auf die Registries dieser Organisation haben.
                                </p>
                            </div>

                            <form class="flex flex-wrap items-end gap-2" @submit.prevent="attachMember">
                                <SearchableSelect
                                    v-model="addUserId"
                                    class="min-w-64"
                                    placeholder="Nutzer hinzufügen …"
                                    :options="props.assignableUsers.map((u) => ({ value: u.id, label: u.email ? `${u.name} (${u.email})` : u.name }))"
                                />
                                <SearchableSelect v-model="addRole" class="w-40" :options="roleOptions" />
                                <Button type="submit" variant="outline" :disabled="!addUserId">Hinzufügen</Button>
                            </form>

                            <div class="overflow-x-auto rounded-xl border border-border">
                                <table class="w-full text-left text-sm">
                                    <thead class="border-b border-border bg-muted">
                                        <tr>
                                            <th class="px-4 py-3 font-medium">Name</th>
                                            <th class="px-4 py-3 font-medium">E-Mail</th>
                                            <th class="px-4 py-3 font-medium">Rolle</th>
                                            <th class="px-4 py-3 font-medium">Aktionen</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr v-for="member in props.members" :key="member.id" class="border-b border-border last:border-0">
                                            <td class="px-4 py-3">{{ member.name }}</td>
                                            <td class="px-4 py-3">{{ member.email ?? '—' }}</td>
                                            <td class="px-4 py-3">{{ member.role ?? 'member' }}</td>
                                            <td class="px-4 py-3">
                                                <Button variant="ghost" size="icon" aria-label="Zugriff entziehen" @click="detachMember(member.id)">
                                                    <Trash2 class="size-4 text-destructive" />
                                                </Button>
                                            </td>
                                        </tr>
                                        <tr v-if="props.members.length === 0">
                                            <td colspan="4" class="px-4 py-8 text-center text-muted-foreground">Keine weiteren Mitglieder.</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </section>
                    </div>
                </template>

                <template #tokens>
                    <div class="pt-4">
                        <section class="flex flex-col gap-3">
                            <h2 class="text-lg font-medium">Tokens</h2>
                            <div class="overflow-x-auto rounded-xl border border-border">
                                <table class="w-full text-left text-sm">
                                    <thead class="border-b border-border bg-muted">
                                        <tr>
                                            <th class="px-4 py-3 font-medium">Name</th>
                                            <th class="px-4 py-3 font-medium">Berechtigung</th>
                                            <th class="px-4 py-3 font-medium">Registry</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr v-for="token in props.tokens" :key="token.id" class="border-b border-border last:border-0">
                                            <td class="px-4 py-3">{{ token.name }}</td>
                                            <td class="px-4 py-3">{{ token.ability }}</td>
                                            <td class="px-4 py-3">{{ token.group ?? '—' }}</td>
                                        </tr>
                                        <tr v-if="props.tokens.length === 0">
                                            <td colspan="3" class="px-4 py-8 text-center text-muted-foreground">Keine Tokens.</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </section>
                    </div>
                </template>
            </Tabs>
        </div>
    </AppLayout>
</template>
