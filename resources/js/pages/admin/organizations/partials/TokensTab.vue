<script setup lang="ts">
import { abilityLabel, type TokenAbilityChoice } from '@/pages/portal/portalTokens';
import { Link } from '@inertiajs/vue3';
import { Badge, DataTable, type DataTableColumn } from '@noix-dev/brix-vue';
import { TOKENS_COPY, type TokenRow } from '../organizations';

/** The customer's tokens (V78), read only: revoking happens in the token list this links to. */
const props = defineProps<{ organizationId: string; tokens: TokenRow[] }>();

const columns: DataTableColumn[] = [
    { key: 'name', label: TOKENS_COPY.columns.name, cellClass: 'whitespace-normal [overflow-wrap:break-word]' },
    { key: 'ability', label: TOKENS_COPY.columns.ability },
    { key: 'group', label: TOKENS_COPY.columns.registry, cellClass: 'whitespace-normal [overflow-wrap:break-word]' },
];
</script>

<template>
    <div class="flex flex-col gap-3">
        <DataTable
            :columns="columns"
            :rows="props.tokens"
            :row-key="(row: TokenRow) => row.id"
            :row-label="(row: TokenRow) => row.name"
            :sort="null"
            :column-menu="false"
            :empty-text="TOKENS_COPY.empty"
            :aria-label="TOKENS_COPY.columns.name"
        >
            <template #cell:name="{ row }">
                <span class="font-mono">{{ row.name }}</span>
            </template>
            <template #cell:ability="{ row }">
                <Badge tone="neutral">{{ abilityLabel(row.ability as TokenAbilityChoice) }}</Badge>
            </template>
            <template #cell:group="{ row }">
                <span v-if="row.group === null" class="text-muted-foreground">—</span>
                <template v-else>{{ row.group }}</template>
            </template>
        </DataTable>

        <p class="text-sm">
            <Link :href="route('admin.tokens.index', { org: props.organizationId })" class="text-primary-on-wash hover:underline">{{
                TOKENS_COPY.openList
            }}</Link>
        </p>
    </div>
</template>
