<script setup lang="ts">
import { createRevealHandoff, revealHandoffKey } from '@/pages/admin/webhooks/revealHandoff';
import { useForm } from '@inertiajs/vue3';
import { Button, Callout, Dialog, FormField, Input, SearchSelect, SegmentedChoice } from '@noix-dev/brix-vue';
import { DatePicker } from '@noix-dev/brix-vue/date-picker';
import { computed, inject, onBeforeUnmount, ref, watch } from 'vue';
import {
    abilityAfterScopeChange,
    abilityHint,
    GLOBAL_SCOPE,
    scopeOptions,
    tokenAbilityChoices,
    tokenExpiryHint,
    TOKENS_COPY,
    tomorrow,
    type TokenAbility,
    type TokenGroup,
    type TokenHome,
} from '../access';

/**
 * The token form. The scope decides the right: „Veröffentlichen“ is offered only where the server
 * allows it, and switching the scope runs the chosen right through `abilityAfterScopeChange`, so a
 * forbidden one falls back to „Lesen“ before anything is sent. A 403 or a lost connection says so
 * in the dialog, which stays open with the typed values.
 */
const props = defineProps<{
    open: boolean;
    home: TokenHome | null;
    groups: TokenGroup[];
    ttlDays: number;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
}>();

const COPY = TOKENS_COPY.dialog;

const options = computed(() => scopeOptions(props.home, props.groups));
const defaultScope = () => (props.home !== null ? GLOBAL_SCOPE : (props.groups[0]?.id ?? GLOBAL_SCOPE));

const form = useForm<{ name: string; group_id: string; ability: TokenAbility; expires_at: string }>({
    name: '',
    group_id: defaultScope(),
    ability: 'read',
    expires_at: '',
});

const createError = ref<string | null>(null);
const earliest = ref(tomorrow(new Date()));

const scope = computed(() => options.value.find((o) => o.value === form.group_id) ?? null);
const mayPublish = computed(() => scope.value?.mayPublish ?? false);
const organization = computed(() => (form.group_id === GLOBAL_SCOPE ? (props.home?.name ?? '') : (scope.value?.group ?? '')));
const abilityChoices = computed(() => tokenAbilityChoices(mayPublish.value));

function reset() {
    form.reset();
    form.clearErrors();
    form.group_id = defaultScope();
    form.ability = 'read';
    createError.value = null;
}

// Each opening starts clean and takes today's date again, so a dialog left over midnight is right.
watch(
    () => props.open,
    (open) => {
        if (open) {
            reset();
            earliest.value = tomorrow(new Date());
        }
    },
);

function setScope(value: string | number | null) {
    form.group_id = value === null ? GLOBAL_SCOPE : String(value);
    form.ability = abilityAfterScopeChange(form.ability, mayPublish.value);
}

function setAbility(value: string) {
    form.ability = value === 'publish' && mayPublish.value ? 'publish' : 'read';
}

function setName(value: string | number | undefined) {
    form.name = value === undefined ? '' : String(value);
}

// The page shows the new secret once this dialog is gone, so its return focus must not win.
const handoff = inject(revealHandoffKey, null) ?? createRevealHandoff(() => undefined);
onBeforeUnmount(() => handoff.release());

function close() {
    if (!form.processing) {
        emit('update:open', false);
    }
}

function submit() {
    createError.value = null;
    handoff.hold();

    form.transform((d) => ({
        name: d.name,
        group_id: d.group_id || null,
        // Never sent where the scope forbids it, whatever the control holds.
        ability: d.ability === 'publish' && mayPublish.value ? 'publish' : 'read',
        expires_at: d.expires_at || null,
    })).post(route('tokens.store'), {
        preserveScroll: true,
        onSuccess: () => {
            emit('update:open', false);
            reset();
        },
        onHttpException: () => {
            createError.value = TOKENS_COPY.createFailed;
            return false;
        },
        onNetworkError: () => {
            createError.value = TOKENS_COPY.createFailed;
            return false;
        },
    });
}
</script>

<template>
    <Dialog
        :open="props.open"
        :title="COPY.title"
        :description="COPY.description"
        size="md"
        initial-focus="first-field"
        :persistent="form.processing"
        @close-auto-focus="handoff.release"
        @update:open="(value: boolean) => (value ? emit('update:open', true) : close())"
    >
        <form id="create-token-form" class="flex flex-col gap-4" @submit.prevent="submit">
            <Callout v-if="createError !== null" tone="danger" role="alert">{{ createError }}</Callout>

            <FormField v-slot="{ attrs }" id="token_name" :label="COPY.name" :error="form.errors.name">
                <Input
                    v-bind="attrs"
                    :model-value="form.name"
                    :placeholder="COPY.namePlaceholder"
                    autocomplete="off"
                    class="font-mono"
                    @update:model-value="setName"
                />
            </FormField>

            <FormField v-slot="{ attrs }" id="token_scope" :label="COPY.scope" :error="form.errors.group_id">
                <SearchSelect
                    v-bind="attrs"
                    :model-value="form.group_id"
                    :options="options.map((o) => ({ value: o.value, label: o.label, ...(o.group !== undefined ? { group: o.group } : {}) }))"
                    :clearable="false"
                    @update:model-value="setScope"
                />
            </FormField>

            <FormField v-slot="{ attrs }" :label="COPY.right" :error="form.errors.ability" :hint="abilityHint(mayPublish, organization)">
                <SegmentedChoice
                    v-bind="attrs"
                    :model-value="form.ability"
                    :options="abilityChoices"
                    :group-label="COPY.right"
                    @update:model-value="setAbility"
                />
            </FormField>

            <FormField v-slot="{ attrs }" id="token_expires_at" :label="COPY.expires" :error="form.errors.expires_at" :hint="tokenExpiryHint(props.ttlDays)">
                <DatePicker v-bind="attrs" v-model="form.expires_at" :min="earliest" />
            </FormField>
        </form>

        <template #footer>
            <Button type="button" variant="ghost" :disabled="form.processing" @click="close">{{ COPY.cancel }}</Button>
            <Button type="submit" form="create-token-form" :loading="form.processing">{{ COPY.submit }}</Button>
        </template>
    </Dialog>
</template>
