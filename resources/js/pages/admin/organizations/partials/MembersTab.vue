<script setup lang="ts">
import { useToggleVisit } from '@/composables/useToggleVisit';
import { ROLE_OPTIONS, roleLabel } from '@/lib/roles';
import { ROLE_CHANGE_FAILED, userOptionLabel } from '@/pages/admin/users/memberships';
import { Link, router } from '@inertiajs/vue3';
import { Badge, Button, DataTable, FormField, SearchSelect, SelectField, type DataTableColumn } from '@noix-dev/brix-vue';
import { ShieldCheck, Trash2 } from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';
import { HOME_USERS_LEAD, MEMBERS_COPY } from '../organizations';
import DetachMemberDialog from './DetachMemberDialog.vue';

interface HomeUser {
    id: string;
    name: string;
    email: string | null;
    role: string;
    is_super_admin?: boolean;
    is_effective_super_admin?: boolean;
}

interface Member {
    id: string;
    name: string;
    email: string | null;
    role?: string;
}

/**
 * The customer's people (V71, V74, V78, V80, V81): the home users, then the members from other
 * organizations with a labelled add row, a role changed in place and a named detach.
 */
const props = defineProps<{
    organization: { id: string; name: string };
    users: HomeUser[];
    members: Member[];
    assignableUsers: Member[];
}>();

const copy = MEMBERS_COPY;
const columns: DataTableColumn[] = [
    { key: 'name', label: copy.columns.name },
    { key: 'email', label: copy.columns.email, cellClass: 'whitespace-normal [overflow-wrap:break-word]' },
    { key: 'role', label: copy.columns.role },
];

// --- The add row ---

const userId = ref<string | null>(null);
const role = ref('member');
const adding = ref(false);
const errors = ref<Record<string, string>>({});

// A new pick clears that field's error: the error described the old pick.
watch(userId, () => {
    delete errors.value.user_id;
});
watch(role, () => {
    delete errors.value.role;
});

const userOptions = computed(() => props.assignableUsers.map((u) => ({ value: u.id, label: userOptionLabel(u) })));

function attach() {
    if (userId.value === null || adding.value) {
        return;
    }

    adding.value = true;
    errors.value = {};
    router.post(
        route('admin.organizations.members.store', props.organization.id),
        { user_id: userId.value, role: role.value },
        {
            preserveScroll: true,
            onSuccess: () => {
                userId.value = null;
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

// --- A role in place: the select shows the server's value, so a refusal snaps back ---

const { pending: rolePending, toggle } = useToggleVisit(ROLE_CHANGE_FAILED);

function changeRole(member: Member, next: string) {
    if (next === (member.role ?? 'member')) {
        return;
    }

    toggle(member.id, (callbacks) =>
        router.put(route('admin.organizations.members.update', [props.organization.id, member.id]), { role: next }, callbacks),
    );
}

// --- The detach question ---

const detachOpen = ref(false);
const detachTarget = ref<Member | null>(null);

function askDetach(member: Member) {
    detachTarget.value = member;
    detachOpen.value = true;
}
</script>

<template>
    <div class="flex flex-col gap-6">
        <section class="flex flex-col gap-3">
            <h2 class="text-lg font-medium">{{ copy.homeTitle }}</h2>
            <p class="text-sm text-muted-foreground">
                {{ HOME_USERS_LEAD.before }}<Link :href="route('admin.users.index')" class="text-primary-on-wash hover:underline">{{ HOME_USERS_LEAD.link }}</Link
                >{{ HOME_USERS_LEAD.after }}
            </p>
            <DataTable
                :columns="columns"
                :rows="props.users"
                :row-key="(row: HomeUser) => row.id"
                :row-label="(row: HomeUser) => row.name"
                :sort="null"
                :column-menu="false"
                :empty-text="copy.homeEmpty"
                :aria-label="copy.homeTitle"
            >
                <template #cell:name="{ row }">
                    <span class="flex items-center gap-2">
                        <Link :href="route('admin.users.edit', row.id)" class="text-primary-on-wash hover:underline">{{ row.name }}</Link>
                        <Badge v-if="row.is_effective_super_admin" tone="info"><ShieldCheck class="size-3" aria-hidden="true" />{{ copy.superAdmin }}</Badge>
                    </span>
                </template>
                <template #cell:email="{ row }">
                    <span v-if="row.email" class="font-mono">{{ row.email }}</span>
                    <span v-else class="text-muted-foreground">—</span>
                </template>
                <template #cell:role="{ row }">{{ roleLabel(row.role) }}</template>
            </DataTable>
        </section>

        <section class="flex flex-col gap-3">
            <div>
                <h2 class="text-lg font-medium">{{ copy.title }}</h2>
                <p class="text-sm text-muted-foreground">{{ copy.lead }}</p>
            </div>

            <form class="flex flex-wrap items-start gap-3" @submit.prevent="attach">
                <FormField v-slot="{ attrs }" :label="copy.user" :error="errors.user_id" class="w-full sm:w-80">
                    <SearchSelect v-bind="attrs" v-model="userId" :options="userOptions" :placeholder="copy.userPlaceholder" />
                </FormField>
                <FormField v-slot="{ attrs }" :label="copy.role" :error="errors.role" class="w-full sm:w-44">
                    <SelectField v-bind="attrs" v-model="role" :options="ROLE_OPTIONS" />
                </FormField>
                <!-- The label row of a field sits above its control; the button's top margin lines it up. -->
                <Button type="submit" variant="outline" class="sm:mt-6" :loading="adding" :disabled="userId === null">{{ copy.add }}</Button>
            </form>

            <DataTable
                :columns="columns"
                :rows="props.members"
                :row-key="(row: Member) => row.id"
                :row-label="(row: Member) => row.name"
                :sort="null"
                :column-menu="false"
                :empty-text="copy.empty"
                :aria-label="copy.title"
            >
                <template #cell:name="{ row }">
                    <Link :href="route('admin.users.edit', row.id)" class="text-primary-on-wash hover:underline">{{ row.name }}</Link>
                </template>
                <template #cell:email="{ row }">
                    <span v-if="row.email" class="font-mono">{{ row.email }}</span>
                    <span v-else class="text-muted-foreground">—</span>
                </template>
                <template #cell:role="{ row }">
                    <SelectField
                        :model-value="row.role ?? 'member'"
                        :options="ROLE_OPTIONS"
                        :aria-label="copy.memberRoleLabel(row.name)"
                        :disabled="rolePending.has(row.id)"
                        size="sm"
                        class="w-40"
                        @update:model-value="changeRole(row, $event)"
                    />
                </template>
                <template #actions="{ row }">
                    <Button variant="ghost" size="icon" :aria-label="copy.detachLabel(row.name)" @click="askDetach(row)">
                        <Trash2 class="size-4 text-destructive" />
                    </Button>
                </template>
            </DataTable>
        </section>

        <DetachMemberDialog
            v-model:open="detachOpen"
            :organization-id="props.organization.id"
            :organization-name="props.organization.name"
            :target="detachTarget"
        />
    </div>
</template>
