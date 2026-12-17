<script setup lang="ts">
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem } from '@/types';
import { Head, Link } from '@inertiajs/vue3';
import { Badge, Button, EmptyState, PageHeader, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, Tooltip } from '@noix-dev/brix-vue';
import { FlaskConical, Pencil, Plus, Trash2 } from 'lucide-vue-next';
import { ref } from 'vue';
import DeletePolicyDialog from './partials/DeletePolicyDialog.vue';
import { RETENTION_INDEX_COPY as COPY } from './retentionPages';

interface PolicyRow {
    id: string;
    name: string;
    // Already-described rules (RetentionRule::describe()), one string per rule — the same
    // wording the dry run's reason column and the portal use.
    rules: string[];
    is_global: boolean;
    // Null for an org admin: the governed count spans the instance and is operator info.
    package_count: number | null;
    is_instance_default: boolean;
}

const props = defineProps<{
    policies: PolicyRow[];
    // False for an org admin: the page lists the PUBLISHED policies read-only; every
    // mutating route stays in the super group regardless of what is rendered here.
    can_manage: boolean;
}>();

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Retention', href: '/admin/retention-policies' }];

// `deleteTarget` stays set while the dialog closes, so its words stay.
const deleteOpen = ref(false);
const deleteTarget = ref<{ id: string; name: string } | null>(null);

function askDelete(policy: PolicyRow) {
    deleteTarget.value = { id: policy.id, name: policy.name };
    deleteOpen.value = true;
}
</script>

<template>
    <Head title="Retention" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <PageHeader :title="COPY.title" :description="COPY.lead">
                <template v-if="props.can_manage" #actions>
                    <Button as-child>
                        <Link :href="route('admin.retention-policies.create')">
                            <Plus class="size-4" />
                            {{ COPY.add }}
                        </Link>
                    </Button>
                </template>
            </PageHeader>

            <EmptyState v-if="props.policies.length === 0" hide-title :description="COPY.empty" />

            <Table v-else :aria-label="COPY.title">
                <TableHeader>
                    <TableRow>
                        <TableHead>{{ COPY.columns.name }}</TableHead>
                        <TableHead>{{ COPY.columns.rules }}</TableHead>
                        <TableHead>{{ COPY.columns.repositories }}</TableHead>
                        <TableHead class="text-right"
                            ><span class="sr-only">{{ COPY.actions }}</span></TableHead
                        >
                    </TableRow>
                </TableHeader>
                <TableBody>
                    <TableRow v-for="policy in props.policies" :key="policy.id" class="align-top">
                        <TableCell class="break-words whitespace-normal">
                            <span class="font-medium">{{ policy.name }}</span>
                            <span v-if="policy.is_instance_default || policy.is_global" class="mt-1 flex flex-wrap gap-1">
                                <Badge v-if="policy.is_instance_default" tone="info">{{ COPY.instanceDefault }}</Badge>
                                <Badge v-if="policy.is_global" tone="success">{{ COPY.published }}</Badge>
                            </span>
                        </TableCell>
                        <TableCell class="break-words whitespace-normal text-muted-foreground">
                            <ul class="flex flex-col gap-0.5">
                                <li v-for="(rule, index) in policy.rules" :key="index">{{ rule }}</li>
                            </ul>
                        </TableCell>
                        <TableCell>{{ policy.package_count ?? '—' }}</TableCell>
                        <TableCell class="text-right">
                            <div v-if="props.can_manage" class="flex items-center justify-end gap-1">
                                <Button as-child variant="ghost" size="icon" :aria-label="COPY.dryRunLabel(policy.name)">
                                    <Link :href="route('admin.retention-policies.dry-run', policy.id)">
                                        <FlaskConical class="size-4" />
                                    </Link>
                                </Button>
                                <Button as-child variant="ghost" size="icon" :aria-label="COPY.editLabel(policy.name)">
                                    <Link :href="route('admin.retention-policies.edit', policy.id)">
                                        <Pencil class="size-4" />
                                    </Link>
                                </Button>
                                <!-- Disabled for the instance default WITH the reason in reach: an unexplained dead
                                     button sends the operator hunting. The server refuses the delete too (409); this
                                     is the polite layer. A disabled button takes no focus, so the focusable
                                     wrapper is the tooltip's trigger and keeps the reason reachable by keyboard. -->
                                <Tooltip v-if="policy.is_instance_default">
                                    <template #trigger>
                                        <span tabindex="0" class="inline-flex rounded-md">
                                            <Button variant="ghost" size="icon" disabled :aria-label="COPY.deleteUnavailable">
                                                <Trash2 class="size-4" />
                                            </Button>
                                        </span>
                                    </template>
                                    <template #content>{{ COPY.deleteBlocked }}</template>
                                </Tooltip>
                                <Button v-else variant="ghost" size="icon" :aria-label="COPY.deleteLabel(policy.name)" @click="askDelete(policy)">
                                    <Trash2 class="size-4 text-destructive" />
                                </Button>
                            </div>
                            <span v-else class="text-xs text-muted-foreground">{{ COPY.readOnly }}</span>
                        </TableCell>
                    </TableRow>
                </TableBody>
            </Table>
        </div>

        <DeletePolicyDialog v-model:open="deleteOpen" :target="deleteTarget" />
    </AppLayout>
</template>
