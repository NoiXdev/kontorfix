<script setup lang="ts">
import { Button, DescriptionList, Dialog } from '@noix-dev/brix-vue';
import { computed } from 'vue';
import { DISCOVERY_COPY, FORM_COPY, type DiscoveryConflict } from '../oidc';

/**
 * „Eingetragene Endpunkte ersetzen?“ (V88): asked when discovery would change endpoints the user
 * typed. It changes nothing itself: „Behalten“ and „Ersetzen“ emit `choose`, and closing it any
 * other way leaves the form as it was. The owner keeps `conflicts` set while the dialog closes, so
 * the rows do not flicker out.
 */
const props = defineProps<{
    open: boolean;
    conflicts: DiscoveryConflict[];
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
    (e: 'choose', replace: boolean): void;
}>();

const rows = computed(() => props.conflicts.map((c) => ({ key: c.field, label: FORM_COPY.fields[c.field], value: c.after })));
const byField = computed(() => new Map(props.conflicts.map((c) => [c.field as string, c])));
</script>

<template>
    <Dialog
        :open="props.open"
        :title="DISCOVERY_COPY.dialogTitle"
        :description="DISCOVERY_COPY.dialogLead"
        size="lg"
        @update:open="emit('update:open', $event)"
    >
        <DescriptionList :items="rows">
            <template #value="{ item }">
                <div class="flex min-w-0 flex-col gap-0.5 font-mono text-xs [overflow-wrap:break-word] whitespace-normal">
                    <span
                        ><span class="text-muted-foreground">{{ DISCOVERY_COPY.before }}</span> {{ byField.get(item.key ?? '')?.before }}</span
                    >
                    <span
                        ><span class="text-muted-foreground">{{ DISCOVERY_COPY.after }}</span> {{ byField.get(item.key ?? '')?.after || '—' }}</span
                    >
                </div>
            </template>
        </DescriptionList>
        <template #footer>
            <Button variant="ghost" @click="emit('choose', false)">{{ DISCOVERY_COPY.keep }}</Button>
            <Button @click="emit('choose', true)">{{ DISCOVERY_COPY.replace }}</Button>
        </template>
    </Dialog>
</template>
