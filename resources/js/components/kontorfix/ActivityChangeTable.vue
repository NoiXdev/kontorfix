<script setup lang="ts">
import { ACTIVITY_COPY, type changeRows } from '@/lib/activityPresentation';

type Rows = Exclude<ReturnType<typeof changeRows>, 'deleted' | 'none'>;
type Cell = Rows[number]['before'];

defineProps<{ rows: Rows }>();

/** Only a plain value is struck through; new, structured, empty and null are words, not values. */
function valueClass(cell: Cell, role: 'before' | 'after'): string {
    if (cell.kind !== 'text') {
        return 'text-xs text-muted-foreground italic';
    }

    return role === 'before' ? 'text-muted-foreground line-through' : '';
}
</script>

<template>
    <div class="overflow-hidden rounded-lg border border-border">
        <!-- Column heads for sm and up. Every value carries its own caption for a screen reader, so these stay silent. -->
        <div aria-hidden="true" class="hidden bg-muted px-3 py-2 text-xs font-medium text-muted-foreground sm:grid sm:grid-cols-[10rem_1fr_1fr] sm:gap-3">
            <span>{{ ACTIVITY_COPY.field }}</span>
            <span>{{ ACTIVITY_COPY.before }}</span>
            <span>{{ ACTIVITY_COPY.after }}</span>
        </div>
        <div class="divide-y divide-border">
            <dl v-for="row in rows" :key="row.field" class="grid gap-1 px-3 py-2 text-sm sm:grid-cols-[10rem_1fr_1fr] sm:gap-3">
                <div class="min-w-0">
                    <dt class="sr-only">{{ ACTIVITY_COPY.field }}</dt>
                    <dd class="min-w-0 font-mono text-xs [overflow-wrap:break-word] text-muted-foreground sm:pt-0.5">{{ row.field }}</dd>
                </div>
                <div class="min-w-0">
                    <dt class="text-xs text-muted-foreground sm:sr-only">{{ ACTIVITY_COPY.before }}</dt>
                    <dd class="min-w-0 [overflow-wrap:break-word]" :class="valueClass(row.before, 'before')">{{ row.before.text }}</dd>
                </div>
                <div class="min-w-0">
                    <dt class="text-xs text-muted-foreground sm:sr-only">{{ ACTIVITY_COPY.after }}</dt>
                    <dd class="min-w-0 [overflow-wrap:break-word]" :class="valueClass(row.after, 'after')">{{ row.after.text }}</dd>
                </div>
            </dl>
        </div>
    </div>
</template>
