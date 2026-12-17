<script setup lang="ts">
import { Badge, Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@noix-dev/brix-vue';
import { DECISION_COLUMNS, decisionBadge, formatPushedAt, NO_TAGS } from '../dockerRetention';

/**
 * One retention decision per tag: what the unsaved preview and the saved dry run both show on
 * the Docker repository's Aufbewahrung tab. The reason wraps; it is the long cell. Muted text
 * stays muted on the preview's wash too: it measures about 5.2:1 there in light mode and 5.5:1
 * in dark mode.
 */
const props = withDefaults(
    defineProps<{
        tags: { name: string; pushed_at: string | null; keep: boolean; reason: string | null }[];
        label: string;
        // The empty row's words; the dry run of a policy says „Keine Tags.“ under a repository's name.
        emptyText?: string;
    }>(),
    { emptyText: NO_TAGS },
);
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
                <TableCell class="text-muted-foreground">{{ formatPushedAt(tag.pushed_at) }}</TableCell>
                <TableCell>
                    <Badge :tone="decisionBadge(tag.keep).tone">{{ decisionBadge(tag.keep).label }}</Badge>
                </TableCell>
                <TableCell class="min-w-40 break-words whitespace-normal text-muted-foreground">{{ tag.reason ?? '—' }}</TableCell>
            </TableRow>
            <TableEmpty v-if="props.tags.length === 0" :colspan="DECISION_COLUMNS.length" class="text-muted-foreground">
                {{ props.emptyText }}
            </TableEmpty>
        </TableBody>
    </Table>
</template>
