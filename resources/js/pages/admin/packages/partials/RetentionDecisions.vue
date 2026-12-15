<script setup lang="ts">
import { Badge, Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@noix-dev/brix-vue';
import { computed } from 'vue';
import { DECISION_COLUMNS, decisionBadge, NO_TAGS } from '../dockerRetention';

/**
 * One retention decision per tag: what the unsaved preview and the saved dry run both show on
 * the Docker repository's Aufbewahrung tab. The reason wraps; it is the long cell.
 *
 * `onWash`: drawn on the preview's primary wash, where the muted text role is not measured to
 * reach 4.5:1, so every cell keeps the foreground role there.
 */
const props = defineProps<{
    tags: { name: string; pushed_at: string | null; keep: boolean; reason: string | null }[];
    label: string;
    onWash?: boolean;
}>();

const quiet = computed(() => (props.onWash ? undefined : 'text-muted-foreground'));
</script>

<template>
    <Table :aria-label="props.label">
        <TableHeader>
            <TableRow>
                <TableHead v-for="column in DECISION_COLUMNS" :key="column">{{ column }}</TableHead>
            </TableRow>
        </TableHeader>
        <TableBody>
            <TableRow v-for="tag in props.tags" :key="tag.name" class="align-top">
                <TableCell class="font-mono break-words whitespace-normal">{{ tag.name }}</TableCell>
                <TableCell :class="quiet">{{ tag.pushed_at ?? '—' }}</TableCell>
                <TableCell>
                    <Badge :tone="decisionBadge(tag.keep).tone">{{ decisionBadge(tag.keep).label }}</Badge>
                </TableCell>
                <TableCell :class="['min-w-40 break-words whitespace-normal', quiet]">{{ tag.reason ?? '—' }}</TableCell>
            </TableRow>
            <TableEmpty v-if="props.tags.length === 0" :colspan="DECISION_COLUMNS.length" :class="quiet">
                {{ NO_TAGS }}
            </TableEmpty>
        </TableBody>
    </Table>
</template>
