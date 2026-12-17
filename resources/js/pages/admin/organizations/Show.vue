<script setup lang="ts">
import InputError from '@/components/InputError.vue';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import AppLayout from '@/layouts/AppLayout.vue';
import { OCI_AUTO_CREATE_LABEL } from '@/pages/admin/ociAutoCreate';
import LizenzEditor, { type LicencePreview } from '@/pages/admin/packages/partials/LizenzEditor.vue';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router, useForm } from '@inertiajs/vue3';
import { Trash2 } from 'lucide-vue-next';
import { computed, ref } from 'vue';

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
    // The bare URL form with both slugs left open — see admin/groups/Index.vue's use of the
    // same field for a registry that does not exist yet. Here it lets the slug confirmation
    // show the /r/... pattern before and after without ever assembling a path itself; see
    // oldPathPattern/newPathPattern below.
    registryUrlTemplate: string;
    // The portal's address form with the organization slug left open, in the same shape and
    // for the same reason: the slug also moves /c/{slug}, and this page substitutes rather
    // than assembling that path itself. See oldPortalPath/newPortalPath below.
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

// Per-org registry types: start from the effective set, choose within the instance ceiling.
const typesForm = useForm<{ enabled_registry_types: string[] }>({
    enabled_registry_types: [...props.registryTypes.effective],
});

function toggleRegistryType(type: string, on: boolean) {
    typesForm.enabled_registry_types = on
        ? [...new Set([...typesForm.enabled_registry_types, type])]
        : typesForm.enabled_registry_types.filter((t) => t !== type);
}

function saveRegistryTypes() {
    typesForm.put(route('admin.organizations.registry-types.update', props.organization.id), { preserveScroll: true });
}

const cadenceOptions = [
    { value: 'hourly', label: 'Stündlich' },
    { value: 'daily', label: 'Täglich' },
    { value: 'off', label: 'Aus' },
];

// Name, slug, cadence and the portal switch all live on the same `update()` route, so
// every field travels along on each submit rather than the form clobbering the others
// with an empty value.
const settingsForm = useForm<{
    name: string;
    slug: string;
    notification_cadence: string;
    portal_enabled: boolean;
    oci_auto_create_repositories: boolean | null;
}>({
    name: props.organization.name,
    slug: props.organization.slug,
    notification_cadence: props.organization.notification_cadence,
    portal_enabled: props.organization.portal_enabled,
    oci_auto_create_repositories: props.organization.oci_auto_create_repositories,
});

// The three states of push-time creation, as a radio group. „Erben“ carries `value: null`
// and travels as a real JSON null rather than an empty string, which is what
// UpdateOrganizationRequest's `nullable` rule is written for. A SearchableSelect binds
// string values and would send "true"/"false"/"" instead, defeating `boolean` and
// `nullable` alike.
const autoCreateChoices: { value: boolean | null; label: string }[] = [
    { value: null, label: 'Erben' },
    { value: true, label: 'An' },
    { value: false, label: 'Aus' },
];

const slugChanged = computed(() => settingsForm.slug !== props.organization.slug);

// The organization slug is the first path segment of every registry URL it owns — unlike a
// registry's own slug edit (admin/groups/Show.vue), which shows one concrete before/after
// URL because it moves exactly one address, this one moves all of them at once and for N
// different registry slugs. A single before/after URL cannot represent that truthfully, so
// the dialog shows the *pattern* instead — /r/{old-org}/… -> /r/{new-org}/… — built by
// substituting only the organization segment into registryUrlTemplate (never assembled by
// hand here) and leaving the registry segment as the same generic "…" GroupSheet.vue and
// admin/groups/Show.vue already use for "some slug, not this specific one".
const oldPathPattern = computed(() => props.registryUrlTemplate.replace('{organization}', props.organization.slug).replace('{registry}', '…'));
const newPathPattern = computed(() =>
    props.registryUrlTemplate.replace('{organization}', settingsForm.slug || '…').replace('{registry}', '…'),
);

// The organization slug is also the first segment of the customer portal's address, so a
// rename moves that too, and NOT as a milder version of the registry consequence. BOTH
// addresses break: `groups.legacy_slug` freezes only the one-segment PRE-UPGRADE address
// /r/{registry}, so an organization rename leaves /r/{old-org}/{registry} answering 404 —
// OrganizationSlugEditTest's first case asserts exactly that.
//
// The ONE exception both warnings now name is the one-segment PRE-UPGRADE address itself:
// LegacySlugRedirector::target() builds its destination through RegistryUrl::path(), which
// reads the organization's CURRENT slug, so /r/{registry} keeps pointing at the registry
// through a rename rather than at the old path. "Keine Weiterleitungen" without that clause
// was conservative but false for every registry that predates the slug-scoping migration —
// OrganizationSlugEditTest pins it. What differs is WHO is
// affected: the /r/ addresses are held by machines the operator reconfigures deliberately,
// the portal address by people whose bookmarks nobody collects. Offering the portal's
// missing redirect as a CONTRAST with /r/ would be false, and this page's own neighbouring
// sentence — that existing client configurations stop working until they are changed —
// already says so. Substituted out of the server's template for the same reason the /r/
// patterns are, so this page never assembles a portal path of its own.
const oldPortalPath = computed(() => props.portalPathTemplate.replace('{organization}', props.organization.slug));
const newPortalPath = computed(() => props.portalPathTemplate.replace('{organization}', settingsForm.slug || '…'));

// Named so the confirmation states the exact count instead of a vague "some registries".
const registryImpact = computed(() => {
    const n = props.organization.registries_count;
    if (n === 0) {
        return 'Diese Organisation besitzt aktuell keine Registries.';
    }
    if (n === 1) {
        return 'Die 1 Registry dieser Organisation ändert dadurch ihre Adresse.';
    }
    return `Alle ${n} Registries dieser Organisation ändern dadurch ihre Adresse.`;
});

// True when at least one of this organization's registries answers on a hostname of its
// own — those keep working under that domain unchanged; only their /r/... address (still
// reachable, just not usually the one clients are configured against) moves with the org
// slug. Worth saying explicitly: an operator who only ever uses the custom domain should
// not be alarmed, and one with clients pinned to /r/... must not be reassured.
const hasCustomDomainRegistries = computed(() => props.registries.some((registry) => registry.domains.length > 0));

function saveSettings() {
    settingsForm.put(route('admin.organizations.update', props.organization.id), {
        preserveScroll: true,
        // Same shape as the registry-slug confirmation in admin/groups/Show.vue: a native
        // confirm in `onBefore`, so a declined dialog cancels the request outright.
        onBefore: () =>
            !slugChanged.value ||
            confirm(
                'Slug der Organisation ändern?\n\n' +
                    `Bisher: ${oldPathPattern.value}\n` +
                    `Neu:    ${newPathPattern.value}\n\n` +
                    `${registryImpact.value}\n\n` +
                    (hasCustomDomainRegistries.value
                        ? 'Registries auf einer eigenen Domain bleiben unter dieser Domain erreichbar — nur ihre /r/-Adresse ändert sich mit. '
                        : '') +
                    'Bestehende Client-Konfigurationen, die auf die alten /r/-Adressen zeigen (composer.json, .npmrc, pip.conf, ' +
                    'CI-Variablen), funktionieren erst wieder, wenn sie auf die neuen Adressen umgestellt sind.\n\n' +
                    `Auch die Portal-Adresse dieser Organisation ändert sich, von ${oldPortalPath.value} auf ${newPortalPath.value}. ` +
                    'Gespeicherte Links müssen ebenfalls ersetzt werden.\n\n' +
                    'Weiterleitungen von den alten Adressen gibt es in keinem der beiden Fälle. Nur die alten ' +
                    'einsegmentigen /r/-Adressen ohne Organisation folgen der Umbenennung weiterhin.',
            ),
    });
}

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
async function fetchLicencePreview(payload: { id: string | null; available_until: string | null; version_min: string | null; version_max: string | null }) {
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
        <div class="flex flex-1 flex-col gap-6 p-4">
            <div class="flex items-center gap-3">
                <h1 class="text-xl font-semibold">{{ props.organization.name }}</h1>
                <span class="font-mono text-xs text-muted-foreground">{{ props.organization.slug }}</span>
                <span
                    :class="
                        cn(
                            'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium',
                            props.organization.is_operator
                                ? 'border-copper/30 bg-copper/15 text-copper-hi'
                                : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
                        )
                    "
                >
                    {{ props.organization.is_operator ? 'Betreiber' : 'Kunde' }}
                </span>
                <button
                    type="button"
                    class="ml-auto text-sm text-muted-foreground underline-offset-4 hover:underline"
                    @click="router.get(route('admin.activity.index'), { subject_type: 'Organization', subject_id: props.organization.id })"
                >
                    Aktivität ansehen
                </button>
            </div>

            <section class="flex flex-col gap-3">
                <div>
                    <h2 class="text-lg font-medium">Registry-Typen</h2>
                    <p class="text-sm text-muted-foreground">
                        Welche Registry-Typen diese Organisation anbietet — nur innerhalb der instanzweit erlaubten Typen. Deaktivierte Typen liefern
                        für die Registries dieser Org kein Protokoll aus.
                    </p>
                </div>
                <form
                    class="flex flex-wrap items-center gap-4 rounded-xl border border-sidebar-border/70 p-4 dark:border-sidebar-border"
                    @submit.prevent="saveRegistryTypes"
                >
                    <label v-for="type in props.registryTypes.global" :key="type" class="flex items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            class="size-4 rounded border-input"
                            :checked="typesForm.enabled_registry_types.includes(type)"
                            @change="toggleRegistryType(type, ($event.target as HTMLInputElement).checked)"
                        />
                        <span class="font-mono">{{ type }}</span>
                    </label>
                    <span v-if="props.registryTypes.global.length === 0" class="text-sm text-muted-foreground">
                        Instanzweit sind aktuell keine Registry-Typen aktiviert.
                    </span>
                    <Button type="submit" :disabled="typesForm.processing" class="ml-auto">Speichern</Button>
                </form>
            </section>

            <section class="flex flex-col gap-3">
                <div>
                    <h2 class="text-lg font-medium">Organisation bearbeiten</h2>
                    <p class="text-sm text-muted-foreground">
                        Name, Slug und Ausfall-Digest dieser Organisation. Der Slug ist der oberste Namensraum der Registry-Adresse — er steht als
                        erstes Segment vor jeder Registry dieser Organisation.
                    </p>
                </div>
                <form
                    class="flex flex-col gap-4 rounded-xl border border-sidebar-border/70 p-4 dark:border-sidebar-border"
                    @submit.prevent="saveSettings"
                >
                    <div class="flex flex-col gap-1.5">
                        <label for="org-name" class="text-sm font-medium">Name</label>
                        <input
                            id="org-name"
                            v-model="settingsForm.name"
                            type="text"
                            class="w-full max-w-md rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs focus:border-ring focus:ring-1 focus:ring-ring focus:outline-hidden"
                        />
                        <InputError :message="settingsForm.errors.name" />
                    </div>

                    <div class="flex flex-col gap-1.5">
                        <label for="org-slug" class="text-sm font-medium">Slug</label>
                        <input
                            id="org-slug"
                            v-model="settingsForm.slug"
                            type="text"
                            class="w-full max-w-md rounded-md border border-input bg-background px-3 py-2 font-mono text-sm shadow-xs focus:border-ring focus:ring-1 focus:ring-ring focus:outline-hidden"
                        />
                        <p v-if="slugChanged" class="text-xs text-copper-hi">
                            {{ oldPathPattern }} wird zu {{ newPathPattern }}. {{ registryImpact }}
                            <template v-if="hasCustomDomainRegistries">
                                Registries auf einer eigenen Domain bleiben unter dieser Domain erreichbar — nur ihre /r/-Adresse ändert sich mit.
                            </template>
                            Bestehende Client-Konfigurationen, die auf die alten Adressen zeigen, funktionieren erst wieder, wenn sie umgestellt
                            sind. Auch die Portal-Adresse ändert sich, von <code>{{ oldPortalPath }}</code> auf
                            <code>{{ newPortalPath }}</code
                            >: Gespeicherte Links müssen ebenfalls ersetzt werden. Weiterleitungen von den alten Adressen gibt es in keinem der
                            beiden Fälle. Nur die alten einsegmentigen /r/-Adressen ohne Organisation folgen der Umbenennung weiterhin.
                        </p>
                        <p v-else class="text-xs text-muted-foreground">
                            Der Slug ist der oberste Namensraum aller Registries dieser Organisation. Eine Änderung wird vor dem Speichern noch
                            einmal bestätigt.
                        </p>
                        <InputError :message="settingsForm.errors.slug" />
                    </div>

                    <div class="grid gap-2">
                        <label for="org-cadence" class="text-sm font-medium">Ausfall-Digest</label>
                        <p class="text-xs text-muted-foreground">
                            Wie oft diese Organisation eine Sammel-Mail über neue Hintergrund-Fehlschläge erhält. „Aus“ stoppt jede Mail für diese
                            Organisation, unabhängig davon, wie viele
                            <Link :href="route('admin.notification-recipients.index')" class="underline underline-offset-2 hover:text-foreground"
                                >Empfänger</Link
                            >
                            eingetragen sind.
                        </p>
                        <SearchableSelect id="org-cadence" v-model="settingsForm.notification_cadence" class="w-48" :options="cadenceOptions" />
                        <InputError :message="settingsForm.errors.notification_cadence" />
                    </div>

                    <div class="flex items-start gap-3">
                        <Switch id="org-portal" v-model="settingsForm.portal_enabled" class="mt-1" />
                        <div>
                            <Label for="org-portal">Kundenportal</Label>
                            <p class="text-sm text-muted-foreground">
                                Aus: <code>/c/{{ settingsForm.slug }}</code> antwortet mit 404. Die Registries der Organisation liefern weiter aus —
                                Builds sind nicht betroffen.
                            </p>
                        </div>
                    </div>
                    <InputError :message="settingsForm.errors.portal_enabled" />

                    <div class="flex flex-col gap-1.5">
                        <span class="text-sm font-medium">{{ OCI_AUTO_CREATE_LABEL }}</span>
                        <p class="text-sm text-muted-foreground">
                            Ob ein <code>docker push</code> auf einen unbekannten Namen das Repository dieser Organisation anlegt. „Erben“ übernimmt
                            die Systemeinstellung (aktuell: <strong>{{ props.ociAutoCreate.global ? 'an' : 'aus' }}</strong
                            >). Eine Organisation kann nur einschränken — ist es instanzweit aus, bleibt „An“ hier wirkungslos. Aktuell gilt für diese
                            Organisation: <strong>{{ props.ociAutoCreate.effective ? 'an' : 'aus' }}</strong
                            >.
                        </p>
                        <div class="flex flex-wrap gap-4">
                            <label v-for="choice in autoCreateChoices" :key="String(choice.value)" class="flex items-center gap-2 text-sm">
                                <input
                                    v-model="settingsForm.oci_auto_create_repositories"
                                    type="radio"
                                    name="oci_auto_create_repositories"
                                    class="size-4 border-input"
                                    :value="choice.value"
                                />
                                <span>{{ choice.label }}</span>
                            </label>
                        </div>
                        <InputError :message="settingsForm.errors.oci_auto_create_repositories" />
                    </div>

                    <div>
                        <Button type="submit" :disabled="settingsForm.processing">Speichern</Button>
                    </div>
                </form>
            </section>

            <div class="space-y-4">
                <div class="flex items-center justify-between">
                    <h2 class="text-lg font-medium">Lizenzierte Pakete</h2>
                    <Button size="sm" :disabled="props.licensablePackages.length === 0" @click="openLicenceEditor()">
                        Paket lizenzieren
                    </Button>
                </div>

                <p class="text-sm text-muted-foreground">
                    Eine Lizenz wird über die organisationsweite Quelle ausgeliefert und ist zugleich die Obergrenze für jede
                    Registry dieser Organisation. Läuft sie ab, liefert auch keine Registry dieses Paket mehr — eine Lizenz zu
                    entfernen hebt dagegen nur die Obergrenze auf.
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

            <section class="flex flex-col gap-3">
                <h2 class="text-lg font-medium">Registries</h2>
                <div class="overflow-x-auto rounded-xl border border-sidebar-border/70 dark:border-sidebar-border">
                    <table class="w-full text-left text-sm">
                        <thead class="border-b border-sidebar-border/70 bg-muted/50 dark:border-sidebar-border">
                            <tr>
                                <th class="px-4 py-3 font-medium">Name</th>
                                <th class="px-4 py-3 font-medium">URL</th>
                                <th class="px-4 py-3 font-medium">Pakete</th>
                                <th class="px-4 py-3 font-medium">Domains</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr
                                v-for="registry in props.registries"
                                :key="registry.id"
                                class="border-b border-sidebar-border/70 last:border-0 dark:border-sidebar-border"
                            >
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

            <section class="flex flex-col gap-3">
                <h2 class="text-lg font-medium">Nutzer</h2>
                <div class="overflow-x-auto rounded-xl border border-sidebar-border/70 dark:border-sidebar-border">
                    <table class="w-full text-left text-sm">
                        <thead class="border-b border-sidebar-border/70 bg-muted/50 dark:border-sidebar-border">
                            <tr>
                                <th class="px-4 py-3 font-medium">Name</th>
                                <th class="px-4 py-3 font-medium">E-Mail</th>
                                <th class="px-4 py-3 font-medium">Rolle</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr
                                v-for="user in props.users"
                                :key="user.id"
                                class="border-b border-sidebar-border/70 last:border-0 dark:border-sidebar-border"
                            >
                                <td class="px-4 py-3">
                                    <span class="flex items-center gap-2">
                                        {{ user.name }}
                                        <span
                                            v-if="user.is_super_admin"
                                            class="inline-flex items-center rounded-md border border-verdigris/40 bg-verdigris/15 px-2 py-0.5 text-xs font-medium text-verdigris"
                                        >
                                            Super-Admin
                                        </span>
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

                <div class="overflow-x-auto rounded-xl border border-sidebar-border/70 dark:border-sidebar-border">
                    <table class="w-full text-left text-sm">
                        <thead class="border-b border-sidebar-border/70 bg-muted/50 dark:border-sidebar-border">
                            <tr>
                                <th class="px-4 py-3 font-medium">Name</th>
                                <th class="px-4 py-3 font-medium">E-Mail</th>
                                <th class="px-4 py-3 font-medium">Rolle</th>
                                <th class="px-4 py-3 font-medium">Aktionen</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr
                                v-for="member in props.members"
                                :key="member.id"
                                class="border-b border-sidebar-border/70 last:border-0 dark:border-sidebar-border"
                            >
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

            <section class="flex flex-col gap-3">
                <h2 class="text-lg font-medium">Tokens</h2>
                <div class="overflow-x-auto rounded-xl border border-sidebar-border/70 dark:border-sidebar-border">
                    <table class="w-full text-left text-sm">
                        <thead class="border-b border-sidebar-border/70 bg-muted/50 dark:border-sidebar-border">
                            <tr>
                                <th class="px-4 py-3 font-medium">Name</th>
                                <th class="px-4 py-3 font-medium">Berechtigung</th>
                                <th class="px-4 py-3 font-medium">Registry</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr
                                v-for="token in props.tokens"
                                :key="token.id"
                                class="border-b border-sidebar-border/70 last:border-0 dark:border-sidebar-border"
                            >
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
    </AppLayout>
</template>
