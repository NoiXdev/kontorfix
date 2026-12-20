<script setup lang="ts">
import { useUrlTab } from '@/composables/useUrlTab';
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem } from '@/types';
import { Head } from '@inertiajs/vue3';
import { Tabs } from '@noix-dev/brix-vue';
import { computed } from 'vue';
import {
    HEADER_COPY,
    ORG_TABS,
    TAB_LABELS,
    type LicenceRow,
    type LicensablePackage,
    type OrgTab,
    type RegistryRow,
    type TokenRow,
} from './organizations';
import LicencesTab from './partials/LicencesTab.vue';
import MembersTab from './partials/MembersTab.vue';
import OrganizationHeader from './partials/OrganizationHeader.vue';
import RegistriesTab from './partials/RegistriesTab.vue';
import SettingsTab from './partials/SettingsTab.vue';
import TokensTab from './partials/TokensTab.vue';

interface UserRow {
    id: string;
    name: string;
    email: string | null;
    role: string;
    is_super_admin?: boolean;
    is_effective_super_admin?: boolean;
}

interface MemberRow {
    id: string;
    name: string;
    email: string | null;
    role?: string;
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
                        <LicencesTab
                            :organization="{ id: props.organization.id, name: props.organization.name }"
                            :licences="props.licences"
                            :licensable-packages="props.licensablePackages"
                        />
                    </div>
                </template>

                <template #registries>
                    <div class="pt-4">
                        <RegistriesTab :registries="props.registries" />
                    </div>
                </template>

                <template #mitglieder>
                    <div class="pt-4">
                        <MembersTab
                            :organization="{ id: props.organization.id, name: props.organization.name }"
                            :users="props.users"
                            :members="props.members"
                            :assignable-users="props.assignableUsers"
                        />
                    </div>
                </template>

                <template #tokens>
                    <div class="pt-4">
                        <TokensTab :organization-id="props.organization.id" :tokens="props.tokens" />
                    </div>
                </template>
            </Tabs>
        </div>
    </AppLayout>
</template>
