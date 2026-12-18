<script setup lang="ts">
import { useToggleVisit } from '@/composables/useToggleVisit';
import { ROLE_OPTIONS } from '@/lib/roles';
import { Link, router } from '@inertiajs/vue3';
import {
    Button,
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
    DataTable,
    FormField,
    SearchSelect,
    SelectField,
    type DataTableColumn,
} from '@noix-dev/brix-vue';
import { Trash2 } from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';
import { ROLE_CHANGE_FAILED } from '../memberships';
import { assignableOrgs, MEMBERSHIPS_COPY } from '../users';
import RemoveMembershipDialog from './RemoveMembershipDialog.vue';

interface Membership {
    id: string;
    name: string;
    role: string;
}

/**
 * The user's additional organizations (V80, V81, V82): a card of its own under the form, because
 * every change here is saved at once and „Speichern“ has nothing to do with it. A role is changed
 * in place; removing a membership asks first.
 */
const props = defineProps<{
    user: { id: string; name: string; email: string | null; organization_id: string | null; memberships: Membership[] };
    organizations: { id: string; name: string }[];
}>();

const copy = MEMBERSHIPS_COPY;
const columns: DataTableColumn[] = [
    { key: 'organization', label: copy.columns.organization },
    { key: 'role', label: copy.columns.role },
];

// --- A role in place: the select shows the server's value, so a refusal snaps back ---

const { pending: rolePending, toggle } = useToggleVisit(ROLE_CHANGE_FAILED);

function changeRole(membership: Membership, next: string) {
    if (next === membership.role) {
        return;
    }

    toggle(membership.id, (callbacks) =>
        router.put(route('admin.users.organizations.update', [props.user.id, membership.id]), { role: next }, callbacks),
    );
}

// --- The add row ---

const organizationId = ref<string | null>(null);
const role = ref('member');
const adding = ref(false);
const errors = ref<Record<string, string>>({});

// A new pick clears that field's error: the error described the old pick.
watch(organizationId, () => {
    delete errors.value.organization_id;
});
watch(role, () => {
    delete errors.value.role;
});

const options = computed(() =>
    assignableOrgs(props.organizations, props.user.organization_id, props.user.memberships).map((o) => ({ value: o.id, label: o.name })),
);

function attach() {
    if (organizationId.value === null || adding.value) {
        return;
    }

    adding.value = true;
    errors.value = {};
    router.post(
        route('admin.users.organizations.store', props.user.id),
        { organization_id: organizationId.value, role: role.value },
        {
            preserveScroll: true,
            onSuccess: () => {
                organizationId.value = null;
                role.value = 'member';
            },
            onError: (e: Record<string, string>) => {
                errors.value = e;
            },
            onFinish: () => {
                adding.value = false;
            },
        },
    );
}

// --- The remove question ---

const removeOpen = ref(false);
const removeTarget = ref<{
    userId: string;
    name: string;
    email: string | null;
    organizationId: string;
    organizationName: string;
    role: string;
} | null>(null);

function askRemove(membership: Membership) {
    removeTarget.value = {
        userId: props.user.id,
        name: props.user.name,
        email: props.user.email,
        organizationId: membership.id,
        organizationName: membership.name,
        role: membership.role,
    };
    removeOpen.value = true;
}
</script>

<template>
    <Card class="gap-4 py-4">
        <CardHeader>
            <CardTitle as="h2">{{ copy.title }}</CardTitle>
            <CardDescription>{{ copy.lead }}</CardDescription>
        </CardHeader>
        <CardContent class="flex flex-col gap-4">
            <DataTable
                :columns="columns"
                :rows="props.user.memberships"
                :row-key="(row: Membership) => row.id"
                :row-label="(row: Membership) => row.name"
                :sort="null"
                :column-menu="false"
                :empty-text="copy.empty"
                :aria-label="copy.title"
            >
                <template #cell:organization="{ row }">
                    <Link :href="route('admin.organizations.show', row.id)" class="text-primary-on-wash hover:underline">{{ row.name }}</Link>
                </template>
                <template #cell:role="{ row }">
                    <SelectField
                        :model-value="row.role"
                        :options="ROLE_OPTIONS"
                        :aria-label="copy.membershipRoleLabel(row.name)"
                        :disabled="rolePending.has(row.id)"
                        size="sm"
                        class="w-40"
                        @update:model-value="changeRole(row, $event)"
                    />
                </template>
                <template #actions="{ row }">
                    <Button variant="ghost" size="icon" :aria-label="copy.removeMembershipLabel(row.name)" @click="askRemove(row)">
                        <Trash2 class="size-4 text-destructive" />
                    </Button>
                </template>
            </DataTable>

            <form class="flex flex-wrap items-start gap-3" @submit.prevent="attach">
                <FormField v-slot="{ attrs }" :label="copy.organization" :error="errors.organization_id" class="w-full sm:w-72">
                    <SearchSelect v-bind="attrs" v-model="organizationId" :options="options" :placeholder="copy.organizationPlaceholder" />
                </FormField>
                <FormField v-slot="{ attrs }" :label="copy.role" :error="errors.role" class="w-full sm:w-44">
                    <SelectField v-bind="attrs" v-model="role" :options="ROLE_OPTIONS" />
                </FormField>
                <!-- The label row of a field sits above its control; the button's top margin lines it up. -->
                <Button type="submit" variant="outline" class="sm:mt-6" :loading="adding" :disabled="organizationId === null">{{ copy.add }}</Button>
            </form>
        </CardContent>
    </Card>

    <RemoveMembershipDialog v-model:open="removeOpen" :target="removeTarget" />
</template>
