<script setup lang="ts">
import de from '@noix-dev/brix-core/catalogues/de.json';
import { FormField, provideUiLabels } from '@noix-dev/brix-vue';
import { UntilDatePicker } from '@noix-dev/brix-vue/date-picker';
import { ref, useTemplateRef, watch } from 'vue';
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
 * the app installs, not read through `useUiLabels()`, which would pull brix's English table into
 * the entry chunk.
 *
 * While the open end is on, the picker draws no date input, so the `FormField`'s label `for` and
 * error reference would name nothing. The toggle, the one control drawn then, takes the field's
 * id and description, and is named by the label and its own word. `UntilDatePicker` passes no
 * attributes to its toggle, so they are set on the rendered button and taken off again when the
 * date input is back.
 */
const props = defineProps<{
    modelValue: string;
    id: string;
    label: string;
    error?: string;
}>();

const emit = defineEmits<{ 'update:modelValue': [value: string] }>();

provideUiLabels(() => ({ ...de, dateToday: OPEN_END_LABEL }));

const openEnd = ref(props.modelValue === '');

watch(
    () => props.modelValue,
    (value) => {
        if (value !== '') {
            openEnd.value = false;
        }
    },
);

const wrapper = useTemplateRef<HTMLElement>('wrapper');

watch(
    [openEnd, () => props.id, () => props.error, wrapper],
    () => {
        const toggle = wrapper.value?.querySelector<HTMLElement>('[data-slot="until-date-picker-toggle"]');
        if (!toggle) {
            return;
        }

        if (openEnd.value) {
            toggle.id = props.id;
            toggle.setAttribute('aria-labelledby', `${props.id}-label ${props.id}`);
            if (props.error) {
                toggle.setAttribute('aria-describedby', `${props.id}-error`);
            } else {
                toggle.removeAttribute('aria-describedby');
            }
        } else {
            toggle.removeAttribute('id');
            toggle.removeAttribute('aria-labelledby');
            toggle.removeAttribute('aria-describedby');
        }
    },
    { flush: 'post', immediate: true },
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
        <div ref="wrapper" class="contents">
            <UntilDatePicker
                v-bind="attrs"
                class="max-w-xs"
                :model-value="props.modelValue"
                :open-end="openEnd"
                :open-end-label="OPEN_END_LABEL"
                @update:model-value="emit('update:modelValue', $event)"
                @update:open-end="setOpenEnd"
            />
        </div>
    </FormField>
</template>
