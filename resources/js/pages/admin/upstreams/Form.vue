<script setup lang="ts">
import { useRegistryTypes } from '@/composables/useRegistryTypes';
import { Link } from '@inertiajs/vue3';
import { FormField, Input, SearchSelect, SegmentedChoice, SwitchField, Textarea } from '@noix-dev/brix-vue';
import { computed, inject, ref } from 'vue';
import { UPSTREAM_POLICY_OPTIONS, UPSTREAM_TYPES } from '../groups/registryLinks';
import { FORM_COPY, URL_HELP } from './upstreams';
import { allowlistErrors, upstreamFormKey } from './upstreamForm';

interface GroupOption {
    id: string;
    name: string;
}

const props = defineProps<{
    groups: GroupOption[];
    mode: 'create' | 'edit';
    // Edit mode only: whether the upstream currently has a stored mirror token — enables
    // the "remove token" switch and swaps the input's placeholder. Never the token itself.
    hasAuth?: boolean;
}>();

// Provided by Create.vue / Edit.vue (see upstreamForm.ts) rather than passed as a prop: this
// form object is meant to be written into (`v-model="form.xxx"`), and an injected value is
// not subject to Vue's no-mutating-props rule the way a prop would be.
const injectedForm = inject(upstreamFormKey);
if (!injectedForm) {
    throw new Error('Form.vue requires a form to be provided via upstreamFormKey — see Create.vue / Edit.vue.');
}
const form = injectedForm;

// Upstream types are the registry types, from the single source of truth.
const { options: registryTypeOptions } = useRegistryTypes();
const typeOptions = computed(() => registryTypeOptions(UPSTREAM_TYPES));

const groupOptions = computed(() => props.groups.map((g) => ({ value: g.id, label: g.name })));
const registryName = computed(() => props.groups.find((g) => g.id === form.group_id)?.name ?? null);

// The picker holds `string | number | null`; the form's field is a plain string.
const groupId = computed<string | number | null>({
    get: () => form.group_id || null,
    set: (value) => (form.group_id = value === null ? '' : String(value)),
});

// `form.transform()` submits the allowlist under `allowed_packages`, which is not part of the form's
// own data shape, so `form.errors` doesn't statically know those keys.
const allowlistMessages = computed(() => allowlistErrors(form.errors as Record<string, string | undefined>, form.allowed_packages_text));

const urlHelpOpen = ref(false);
</script>

<template>
    <div v-if="mode === 'create'">
        <FormField v-slot="{ attrs }" :label="FORM_COPY.registry" :error="form.errors.group_id">
            <SearchSelect v-bind="attrs" v-model="groupId" :options="groupOptions" :placeholder="FORM_COPY.registryPlaceholder" :clearable="false" />
        </FormField>
    </div>
    <div v-else class="flex flex-col gap-1.5">
        <span class="text-sm font-semibold">{{ FORM_COPY.registry }}</span>
        <p class="text-sm">
            <Link
                v-if="registryName !== null"
                :href="route('admin.groups.show', form.group_id)"
                class="font-medium text-primary-on-wash hover:underline"
                >{{ registryName }}</Link
            >
            <span class="text-muted-foreground"> · {{ FORM_COPY.registryFixed }}</span>
        </p>
        <p v-if="form.errors.group_id" role="alert" class="text-sm text-destructive">{{ form.errors.group_id }}</p>
    </div>

    <FormField v-slot="{ attrs }" :label="FORM_COPY.type" :error="form.errors.type">
        <SegmentedChoice v-bind="attrs" v-model="form.type" :options="typeOptions" :group-label="FORM_COPY.type" />
    </FormField>

    <FormField v-slot="{ attrs }" :label="FORM_COPY.url" :error="form.errors.url">
        <Input
            v-bind="attrs"
            v-model="form.url"
            :placeholder="FORM_COPY.urlPlaceholder"
            autocomplete="off"
            class="font-mono"
            :aria-describedby="[attrs['aria-describedby'], 'upstream-url-first'].filter(Boolean).join(' ')"
        />
        <div class="mt-1">
            <p id="upstream-url-first" class="text-xs text-muted-foreground">
                {{ URL_HELP.first }}
                <button
                    type="button"
                    class="font-medium text-primary-on-wash hover:underline"
                    :aria-expanded="urlHelpOpen"
                    aria-controls="upstream-url-help"
                    @click="urlHelpOpen = !urlHelpOpen"
                >
                    {{ urlHelpOpen ? FORM_COPY.less : FORM_COPY.more }}
                </button>
            </p>
            <p v-show="urlHelpOpen" id="upstream-url-help" class="mt-1 text-xs text-muted-foreground">{{ URL_HELP.rest }}</p>
        </div>
    </FormField>

    <FormField
        v-slot="{ attrs }"
        :label="FORM_COPY.policy"
        :hint="form.policy === 'strict' ? FORM_COPY.strictHint : undefined"
        :error="form.errors.policy"
    >
        <SegmentedChoice v-bind="attrs" v-model="form.policy" :options="UPSTREAM_POLICY_OPTIONS" :group-label="FORM_COPY.policy" />
    </FormField>

    <FormField v-if="form.policy === 'strict'" v-slot="{ attrs }" :label="FORM_COPY.allowlist">
        <Textarea
            v-bind="attrs"
            v-model="form.allowed_packages_text"
            rows="4"
            placeholder="symfony/console&#10;psr/log"
            class="font-mono"
            :aria-invalid="allowlistMessages.length > 0 ? 'true' : undefined"
            :aria-describedby="
                [attrs['aria-describedby'], allowlistMessages.length > 0 ? 'upstream-allowlist-errors' : undefined].filter(Boolean).join(' ') ||
                undefined
            "
        />
        <ul
            v-if="allowlistMessages.length > 0"
            id="upstream-allowlist-errors"
            role="alert"
            class="mt-1 flex flex-col gap-0.5 text-sm text-destructive"
        >
            <li v-for="message in allowlistMessages" :key="message">{{ message }}</li>
        </ul>
    </FormField>

    <div class="grid grid-cols-[1fr_7.5rem] items-start gap-4">
        <FormField v-slot="{ attrs }" :label="FORM_COPY.authToken" optional :error="form.errors.auth_token">
            <Input
                v-bind="attrs"
                v-model="form.auth_token"
                type="password"
                autocomplete="off"
                :placeholder="hasAuth ? FORM_COPY.authTokenKeepPlaceholder : FORM_COPY.authTokenPlaceholder"
            />
            <SwitchField v-if="hasAuth" v-model="form.remove_auth_token" side="start" :label="FORM_COPY.removeToken" class="mt-2" />
        </FormField>

        <FormField v-slot="{ attrs }" :label="FORM_COPY.priority" :error="form.errors.priority">
            <Input v-bind="attrs" v-model="form.priority" type="number" min="0" />
        </FormField>
    </div>

    <FormField v-if="mode === 'edit'" :error="form.errors.enabled">
        <SwitchField v-model="form.enabled" side="start" :label="FORM_COPY.enabled" :description="FORM_COPY.enabledHint" />
    </FormField>
</template>
