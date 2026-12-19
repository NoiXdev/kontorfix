<script setup lang="ts">
import {
    abilityChoices,
    abilityLabel,
    newTokenCallout,
    REVOKE_DIALOG_LABELS,
    revokeDialog,
    TOKEN_EXPIRY_CHOICES,
    withExpiry,
    type TokenAbilityChoice,
    type TokenExpiryChoice,
} from '@/pages/portal/portalTokens';
import ConfirmFirst from '@/components/kontorfix/ConfirmFirst.vue';
import { useHeldFlash } from '@/composables/useHeldFlash';
import { type SharedData } from '@/types';
import { router, useForm, usePage } from '@inertiajs/vue3';
import { Button, Callout, ConfirmDialog, CopyField, DataTable, FormField, Input, SelectField, type DataTableColumn } from '@noix-dev/brix-vue';
import { Trash2 } from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';
import { TAB_HEADINGS, TOKEN_COPY, tokenExpiryLabel } from '../registryPage';

/**
 * The Tokens tab of the registry page (V44): the registry's tokens that are not revoked, the
 * mint form with an expiry, the one-time reveal of a token minted here, and a revocation asked
 * about first.
 */
interface TokenRow {
    id: string;
    name: string;
    ability: TokenAbilityChoice;
    // A German relative string ("vor 3 Tagen") from the server, or null for never used.
    last_used_at: string | null;
    // `YYYY-MM-DD`, or null for a token that never expires.
    expires_at: string | null;
}

const props = defineProps<{
    groupId: string;
    organizationId: string | null;
    tokens: TokenRow[];
}>();

const copy = TOKEN_COPY;

const columns: DataTableColumn[] = [
    { key: 'name', label: copy.name, cellClass: 'whitespace-normal break-words' },
    { key: 'ability', label: copy.ability },
    { key: 'last_used_at', label: copy.lastUsed },
    { key: 'expires_at', label: copy.expires },
];

// The console's caller administers or maintains the organization, which is whom
// RegistryTokenPolicy::create() allows Publish, so both rights are offered.
const abilityOptions = abilityChoices(true);

// --- Mint ---
const form = useForm({
    organization_id: props.organizationId,
    group_id: props.groupId,
    name: '',
    ability: 'read' as TokenAbilityChoice,
});

// V16: kept beside the form rather than in it, so „Nie“ posts exactly the payload it always
// did and only a chosen expiry adds `expires_at`.
const expiry = ref<TokenExpiryChoice>('never');
// `expires_at` is not a key of the form's data, so its server error is read through a wider type.
const expiresError = computed(() => (form.errors as Record<string, string | undefined>).expires_at);

// --- The one-time reveal ---
// Shown only for a token THIS form minted: the Einrichtung tab posts to the same route and
// reveals its own token in its snippets, the same `awaitingToken` pattern RegistrySetup uses.
const callout = newTokenCallout();
const page = usePage<SharedData>();
const { held: plainTextToken, clear: clearHeldToken } = useHeldFlash(() => page.props.flash?.plainTextToken ?? null, { scrub: ['plainTextToken'] });
const awaitingToken = ref(false);
const revealed = ref<string | null>(null);

watch(plainTextToken, (value) => {
    if (value && awaitingToken.value) {
        revealed.value = value;
        awaitingToken.value = false;
    }
});

// Dismissed means gone: the held copy goes too, so the secret outlives its callout nowhere.
function dismissReveal() {
    revealed.value = null;
    clearHeldToken();
}

function mint() {
    const chosen = expiry.value;
    awaitingToken.value = true;

    form.transform((data) => withExpiry(data, chosen, page.props.serverToday)).post(route('admin.tokens.store'), {
        preserveScroll: true,
        onSuccess: () => {
            form.reset('name');
            expiry.value = 'never';
        },
        onError: () => {
            awaitingToken.value = false;
        },
    });
}

// --- Revoke ---
// The words live in their own ref, taken as the dialog opens, and `open` is a separate boolean:
// the dialog never changes or blanks while it closes.
const revokeOpen = ref(false);
const revokeTarget = ref<TokenRow | null>(null);
const revokeWords = ref(revokeDialog(''));
const revoking = ref(false);
const revokeError = ref<string | null>(null);

function askRevoke(token: TokenRow) {
    revokeTarget.value = token;
    revokeWords.value = revokeDialog(token.name);
    // A refusal belongs to the attempt that drew it, not to the next token asked about.
    revokeError.value = null;
    revokeOpen.value = true;
}

function onRevokeOpen(value: boolean) {
    // A dismissal while the request runs would hide a dialog whose answer is still coming.
    if (!value && revoking.value) {
        return;
    }
    revokeOpen.value = value;
}

function confirmRevoke() {
    if (revokeTarget.value === null || revoking.value) {
        return;
    }

    revokeError.value = null;
    router.delete(route('admin.tokens.destroy', revokeTarget.value.id), {
        preserveScroll: true,
        onStart: () => (revoking.value = true),
        onSuccess: () => (revokeOpen.value = false),
        // A refusal is said in the dialog, which stays open: the organization-scope guard's 403,
        // a page Inertia cannot show. Any other HTTP error keeps Inertia's default handling.
        onError: () => (revokeError.value = copy.revokeFailed),
        onHttpException: (response) => {
            if (response.status === 403) {
                revokeError.value = copy.revokeFailed;
                return false;
            }
        },
        onFinish: () => (revoking.value = false),
    });
}
</script>

<template>
    <div class="flex flex-col gap-4">
        <Callout v-if="revealed" tone="success" :title="callout.title">
            <div class="flex flex-col gap-2">
                <CopyField :value="revealed" :label="callout.copyLabel" />
                <p class="text-sm">{{ callout.note }}</p>
            </div>
            <template #actions>
                <Button variant="ghost" size="sm" @click="dismissReveal">{{ callout.dismiss }}</Button>
            </template>
        </Callout>

        <DataTable
            :columns="columns"
            :rows="props.tokens"
            :row-key="(token: TokenRow) => token.id"
            :row-label="(token: TokenRow) => token.name"
            :sort="null"
            :column-menu="false"
            :empty-text="copy.empty"
            :aria-label="TAB_HEADINGS.tokens"
        >
            <template #cell:name="{ row }">
                <span class="font-mono">{{ row.name }}</span>
            </template>
            <template #cell:ability="{ row }">{{ abilityLabel(row.ability) }}</template>
            <template #cell:last_used_at="{ row }">
                <span class="text-muted-foreground">{{ row.last_used_at ?? copy.never }}</span>
            </template>
            <template #cell:expires_at="{ row }">
                <span class="text-muted-foreground">{{ tokenExpiryLabel(row.expires_at) }}</span>
            </template>
            <template #actions="{ row }">
                <Button variant="ghost" size="icon" :aria-label="copy.revoke" @click="askRevoke(row)">
                    <Trash2 class="size-4 text-destructive" />
                </Button>
            </template>
        </DataTable>

        <ConfirmFirst :dirty="form.isDirty || expiry !== 'never'">
            <form class="flex flex-wrap items-end gap-3" @submit.prevent="mint">
                <FormField v-slot="{ attrs }" id="token_name" :label="copy.name" :error="form.errors.name" class="w-52">
                    <Input v-bind="attrs" v-model="form.name" :placeholder="copy.namePlaceholder" autocomplete="off" class="font-mono" />
                </FormField>
                <FormField v-slot="{ attrs }" id="token_ability" :label="copy.ability" :error="form.errors.ability" class="w-40">
                    <SelectField v-bind="attrs" v-model="form.ability" :options="abilityOptions" />
                </FormField>
                <FormField v-slot="{ attrs }" id="token_expires" :label="copy.expires" :error="expiresError" class="w-40">
                    <SelectField v-bind="attrs" v-model="expiry" :options="TOKEN_EXPIRY_CHOICES" />
                </FormField>
                <Button type="submit" :disabled="!form.name" :loading="form.processing">{{ copy.create }}</Button>
            </form>
        </ConfirmFirst>

        <ConfirmDialog
            :open="revokeOpen"
            tone="danger"
            :title="revokeWords.title"
            :subject="revokeWords.subject"
            :description="revokeWords.description"
            :confirm-label="REVOKE_DIALOG_LABELS.confirm"
            :cancel-label="REVOKE_DIALOG_LABELS.cancel"
            :busy="revoking"
            :error="revokeError"
            @update:open="onRevokeOpen"
            @confirm="confirmRevoke"
        />
    </div>
</template>
