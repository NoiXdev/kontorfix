<script setup lang="ts">
import de from '@noix-dev/brix-core/catalogues/de.json';
import { FormField, provideUiLabels } from '@noix-dev/brix-vue';
import { UntilDatePicker } from '@noix-dev/brix-vue/date-picker';
import { ref, watch } from 'vue';
import { OPEN_END_LABEL } from './lizenzEditor';

/**
 * „Verfügbar bis“ for both editors on the Freigaben tab: brix `UntilDatePicker` in a `FormField`,
 * modelling the `YYYY-MM-DD` string the hosts already hold, `''` for no expiry.
 *
 * The picker models the open end as a second switch (`openEnd`), so this part keeps that switch
 * and gives `''` back while it is on; the hosts turn `''` into `null` as before. The switch starts
 * on for an empty date and goes off by itself once a date arrives.
 *
 * The picker's words are for a period that is still running („bis heute“, „Heute“). Here the open
 * end means no expiry, so both read „unbegrenzt“. The labels are laid over the German catalogue
 * the app installs, not over the labels in force read through brix, which would pull brix's
 * English table into the entry chunk.
 *
 * While the open end is on, the picker draws no date input, so the `FormField`'s label `for` and
 * error reference name nothing, and the label clicks through to nothing (it never toggles the
 * switch). A `role="group"` wrapper takes the field's name from the label and its description
 * from the error, so the toggle, the one control drawn then, is announced inside „Verfügbar
 * bis“. While the date input is drawn, the label and `attrs` name it as before.
 *
 * `openEndLabel` names the open end where a host has its own word for it: the registry page
 * calls an assignment without a date „unbefristet“ in its table, so its switch says the same.
 */
const props = withDefaults(
    defineProps<{
        modelValue: string;
        id: string;
        label: string;
        error?: string;
        openEndLabel?: string;
    }>(),
    { error: undefined, openEndLabel: OPEN_END_LABEL },
);

const emit = defineEmits<{ 'update:modelValue': [value: string] }>();

provideUiLabels(() => ({ ...de, dateToday: props.openEndLabel }));

const openEnd = ref(props.modelValue === '');

watch(
    () => props.modelValue,
    (value) => {
        if (value !== '') {
            openEnd.value = false;
        }
    },
);

function setOpenEnd(value: boolean) {
    openEnd.value = value;
    if (value) {
        emit('update:modelValue', '');
    }
}
</script>

<template>
    <FormField v-slot="{ attrs }" :id="props.id" :label="props.label" :error="props.error">
        <div role="group" :aria-labelledby="`${props.id}-label`" :aria-describedby="props.error && openEnd ? `${props.id}-error` : undefined">
            <UntilDatePicker
                v-bind="attrs"
                class="max-w-xs"
                :model-value="props.modelValue"
                :open-end="openEnd"
                :open-end-label="props.openEndLabel"
                @update:model-value="emit('update:modelValue', $event)"
                @update:open-end="setOpenEnd"
            />
        </div>
    </FormField>
</template>
