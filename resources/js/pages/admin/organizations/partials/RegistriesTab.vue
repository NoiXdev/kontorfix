<script setup lang="ts">
import LabelScope from '@/components/kontorfix/LabelScope.vue';
import { COPY_LABELS_DE } from '@/lib/copyLabels';
import { Link } from '@inertiajs/vue3';
import { Badge, CopyButton, DataTable, type DataTableColumn } from '@noix-dev/brix-vue';
import { REGISTRIES_COPY, type RegistryRow } from '../organizations';

/** The customer's registries (V78): the name leads to the registry page, the address copies. */
const props = defineProps<{ registries: RegistryRow[] }>();

const columns: DataTableColumn[] = [
    { key: 'name', label: REGISTRIES_COPY.columns.name, cellClass: 'whitespace-normal [overflow-wrap:break-word]' },
    { key: 'url_path', label: REGISTRIES_COPY.columns.url, cellClass: 'whitespace-normal [overflow-wrap:break-word]' },
    { key: 'packages_count', label: REGISTRIES_COPY.columns.packages, align: 'right' },
    { key: 'domains', label: REGISTRIES_COPY.columns.domains, cellClass: 'whitespace-normal [overflow-wrap:break-word]' },
];
</script>

<template>
    <LabelScope :labels="COPY_LABELS_DE">
        <DataTable
            :columns="columns"
            :rows="props.registries"
            :row-key="(row: RegistryRow) => row.id"
            :row-label="(row: RegistryRow) => row.name"
            :sort="null"
            :column-menu="false"
            :empty-text="REGISTRIES_COPY.empty"
            :aria-label="REGISTRIES_COPY.columns.name"
        >
            <template #cell:name="{ row }">
                <Link :href="route('admin.groups.show', row.id)" class="font-medium text-primary-on-wash hover:underline">{{ row.name }}</Link>
            </template>
            <template #cell:url_path="{ row }">
                <span class="inline-flex items-start gap-1">
                    <span class="font-mono text-xs">{{ row.url_path }}</span>
                    <CopyButton :value="row.url_path" :label="REGISTRIES_COPY.copyLabel(row.name)" size="xs" />
                </span>
            </template>
            <template #cell:packages_count="{ row }">{{ row.packages_count }}</template>
            <template #cell:domains="{ row }">
                <span v-if="row.domains.length === 0" class="text-muted-foreground">—</span>
                <span v-else class="flex flex-wrap gap-1">
                    <Badge v-for="domain in row.domains" :key="domain" tone="neutral" class="font-mono">{{ domain }}</Badge>
                </span>
            </template>
        </DataTable>
    </LabelScope>
</template>
