<script setup lang="ts">
import { postJson } from '@/composables/previewTransport';
import { ROLE_OPTIONS } from '@/lib/roles';
import {
    Button,
    Callout,
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    FormField,
    Input,
    SearchSelect,
    SelectField,
    SwitchField,
} from '@noix-dev/brix-vue';
import { DownloadCloud } from 'lucide-vue-next';
import { computed, inject, ref } from 'vue';
import {
    DISCOVERY_COPY,
    discoveredHost,
    discoveryConflicts,
    discoveryOutcome,
    FORM_COPY,
    mergeDiscovery,
    NO_ISSUER,
    SECRET_KEEP,
    SECRET_ROTATE_HINT,
    TRUST_WARNING,
    type DiscoveredEndpoints,
    type DiscoveryConflict,
} from './oidc';
import { oidcFormKey, type OidcRole } from './oidcForm';
import DiscoveryOverwriteDialog from './partials/DiscoveryOverwriteDialog.vue';
import RedirectUriField from './partials/RedirectUriField.vue';

interface OrganizationOption {
    id: string;
    name: string;
}

const props = defineProps<{
    organizations: OrganizationOption[];
    mode: 'create' | 'edit';
    hasSecret: boolean;
    redirectUriTemplate: string;
}>();

// Provided by Create.vue / Edit.vue (see oidcForm.ts) rather than passed as a prop: this form
// object is meant to be written into (`v-model="form.xxx"`), and an injected value is not subject
// to Vue's no-mutating-props rule the way a prop would be.
const injectedForm = inject(oidcFormKey);
if (!injectedForm) {
    throw new Error('Form.vue requires a form to be provided via oidcFormKey — see Create.vue / Edit.vue.');
}
const form = injectedForm;

const copy = FORM_COPY;
const fields = FORM_COPY.fields;

// On edit the secret is never sent to the page: blank keeps the stored one.
const keepsSecret = computed(() => props.mode === 'edit' && props.hasSecret);

const orgOptions = computed(() => props.organizations.map((o) => ({ value: o.id, label: o.name })));
const organizationId = computed<string | null>({
    get: () => form.default_organization_id || null,
    set: (value) => {
        form.default_organization_id = value ?? '';
    },
});
const defaultRole = computed<string>({
    get: () => form.default_role,
    set: (value) => {
        form.default_role = value as OidcRole;
    },
});

// --- Discovery (V88): never overwrites a typed endpoint without asking ---
const discovering = ref(false);
const notice = ref<{ tone: 'success' | 'danger' | 'warning'; text: string } | null>(null);
const pending = ref<{ found: DiscoveredEndpoints; conflicts: DiscoveryConflict[] } | null>(null);
const overwriteOpen = ref(false);

function typedEndpoints() {
    return {
        issuer: form.issuer,
        authorization_endpoint: form.authorization_endpoint,
        token_endpoint: form.token_endpoint,
        userinfo_endpoint: form.userinfo_endpoint,
        jwks_uri: form.jwks_uri,
    };
}

function apply(found: DiscoveredEndpoints, replaceConflicts: boolean) {
    const merged = mergeDiscovery(typedEndpoints(), found, replaceConflicts);
    form.issuer = merged.issuer;
    form.authorization_endpoint = merged.authorization_endpoint;
    form.token_endpoint = merged.token_endpoint;
    form.userinfo_endpoint = merged.userinfo_endpoint;
    form.jwks_uri = merged.jwks_uri;
    notice.value = { tone: 'success', text: DISCOVERY_COPY.discovered(discoveredHost(merged.issuer)) };
}

async function loadFromDiscovery() {
    if (discovering.value) {
        return;
    }
    notice.value = null;

    if (!form.issuer) {
        notice.value = { tone: 'danger', text: NO_ISSUER };
        return;
    }

    discovering.value = true;
    const outcome = discoveryOutcome(await postJson(route('admin.oidc.discover'), { issuer: form.issuer }));
    discovering.value = false;

    if (outcome.kind === 'error') {
        notice.value = { tone: outcome.tone, text: outcome.text };
        return;
    }

    const conflicts = discoveryConflicts(typedEndpoints(), outcome.endpoints);
    if (conflicts.length === 0) {
        apply(outcome.endpoints, false);
        return;
    }

    pending.value = { found: outcome.endpoints, conflicts };
    overwriteOpen.value = true;
}

function choose(replace: boolean) {
    if (pending.value !== null) {
        apply(pending.value.found, replace);
    }
    overwriteOpen.value = false;
}
</script>

<template>
    <Card>
        <CardHeader>
            <CardTitle as="h2">{{ copy.sections.connection }}</CardTitle>
        </CardHeader>
        <CardContent class="flex flex-col gap-4">
            <div class="grid gap-4 sm:grid-cols-2">
                <FormField v-slot="{ attrs }" :label="fields.name" :error="form.errors.name">
                    <Input v-bind="attrs" v-model="form.name" autocomplete="off" />
                </FormField>
                <FormField v-slot="{ attrs }" :label="fields.slug" :error="form.errors.slug">
                    <Input v-bind="attrs" v-model="form.slug" :placeholder="copy.slugPlaceholder" autocomplete="off" class="font-mono" />
                </FormField>
            </div>

            <RedirectUriField :template="props.redirectUriTemplate" :slug="form.slug" />

            <div class="grid gap-4 sm:grid-cols-2">
                <FormField v-slot="{ attrs }" :label="fields.client_id" :error="form.errors.client_id">
                    <Input v-bind="attrs" v-model="form.client_id" autocomplete="off" class="font-mono" />
                </FormField>
                <FormField
                    v-slot="{ attrs }"
                    :label="fields.client_secret"
                    :hint="keepsSecret ? SECRET_ROTATE_HINT : undefined"
                    :error="form.errors.client_secret"
                >
                    <Input
                        v-bind="attrs"
                        v-model="form.client_secret"
                        type="password"
                        :placeholder="keepsSecret ? SECRET_KEEP : undefined"
                        autocomplete="new-password"
                        class="font-mono"
                    />
                </FormField>
            </div>
        </CardContent>
    </Card>

    <Card>
        <CardHeader>
            <CardTitle as="h2">{{ copy.sections.endpoints }}</CardTitle>
        </CardHeader>
        <CardContent class="flex flex-col gap-4">
            <FormField v-slot="{ attrs }" :label="fields.issuer" :error="form.errors.issuer">
                <div class="flex flex-col gap-2 sm:flex-row">
                    <Input v-bind="attrs" v-model="form.issuer" :placeholder="copy.issuerPlaceholder" autocomplete="off" class="flex-1 font-mono" />
                    <Button type="button" variant="outline" :loading="discovering" @click="loadFromDiscovery">
                        <DownloadCloud v-if="!discovering" class="size-4" aria-hidden="true" />
                        {{ discovering ? DISCOVERY_COPY.loading : DISCOVERY_COPY.load }}
                    </Button>
                </div>
            </FormField>

            <Callout v-if="notice" :tone="notice.tone">{{ notice.text }}</Callout>

            <FormField v-slot="{ attrs }" :label="fields.authorization_endpoint" :error="form.errors.authorization_endpoint">
                <Input v-bind="attrs" v-model="form.authorization_endpoint" autocomplete="off" class="font-mono" />
            </FormField>
            <FormField v-slot="{ attrs }" :label="fields.token_endpoint" :error="form.errors.token_endpoint">
                <Input v-bind="attrs" v-model="form.token_endpoint" autocomplete="off" class="font-mono" />
            </FormField>
            <div class="grid gap-4 sm:grid-cols-2">
                <FormField v-slot="{ attrs }" :label="fields.userinfo_endpoint" :error="form.errors.userinfo_endpoint">
                    <Input v-bind="attrs" v-model="form.userinfo_endpoint" autocomplete="off" class="font-mono" />
                </FormField>
                <FormField v-slot="{ attrs }" :label="fields.jwks_uri" :error="form.errors.jwks_uri">
                    <Input v-bind="attrs" v-model="form.jwks_uri" autocomplete="off" class="font-mono" />
                </FormField>
            </div>
            <FormField v-slot="{ attrs }" :label="fields.scopes" :error="form.errors.scopes">
                <Input v-bind="attrs" v-model="form.scopes" :placeholder="copy.scopesPlaceholder" autocomplete="off" class="font-mono" />
            </FormField>
        </CardContent>
    </Card>

    <Card>
        <CardHeader>
            <CardTitle as="h2">{{ copy.sections.accounts }}</CardTitle>
        </CardHeader>
        <CardContent class="flex flex-col gap-4">
            <FormField v-slot="{ attrs }" :error="form.errors.allow_registration">
                <SwitchField
                    v-bind="attrs"
                    v-model="form.allow_registration"
                    side="start"
                    :label="fields.allow_registration"
                    :description="copy.registrationHint"
                />
            </FormField>

            <div class="flex flex-col gap-2">
                <div class="grid gap-4 sm:grid-cols-2">
                    <FormField v-slot="{ attrs }" :label="fields.default_organization_id" :error="form.errors.default_organization_id">
                        <SearchSelect v-bind="attrs" v-model="organizationId" :options="orgOptions" />
                    </FormField>
                    <FormField v-slot="{ attrs }" :label="fields.default_role" :error="form.errors.default_role">
                        <SelectField v-bind="attrs" v-model="defaultRole" :options="ROLE_OPTIONS" />
                    </FormField>
                </div>
                <p class="text-sm text-muted-foreground">{{ copy.defaultsHint }}</p>
            </div>
        </CardContent>
    </Card>

    <Card>
        <CardHeader>
            <CardTitle as="h2">{{ copy.sections.security }}</CardTitle>
        </CardHeader>
        <CardContent class="flex flex-col gap-4">
            <FormField v-slot="{ attrs }" :error="form.errors.enabled">
                <SwitchField v-bind="attrs" v-model="form.enabled" side="start" :label="fields.enabled" :description="copy.enabledHint" />
            </FormField>

            <FormField v-slot="{ attrs }" :error="form.errors.trusts_email_claim">
                <SwitchField v-bind="attrs" v-model="form.trusts_email_claim" side="start" :label="fields.trusts_email_claim" />
            </FormField>
            <Callout v-if="form.trusts_email_claim" tone="warning">{{ TRUST_WARNING }}</Callout>
        </CardContent>
    </Card>

    <DiscoveryOverwriteDialog v-model:open="overwriteOpen" :conflicts="pending?.conflicts ?? []" @choose="choose" />
</template>
