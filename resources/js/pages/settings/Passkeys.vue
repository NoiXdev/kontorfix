<script setup lang="ts">
import { useConfirmVisit } from '@/composables/useConfirmVisit';
import AppLayout from '@/layouts/AppLayout.vue';
import SettingsLayout from '@/layouts/settings/Layout.vue';
import { passkeysSupported, registerPasskey } from '@/lib/passkeys';
import { settingsCrumbs } from '@/lib/settingsNav';
import { Head, router } from '@inertiajs/vue3';
import { Button, Callout, ConfirmDialog, EmptyState, Input, RelativeTime, SettingsBlock, SettingsCard, SettingsList, SettingsListItem, SettingsRow } from '@noix-dev/brix-vue';
import { computed, ref } from 'vue';
import { PASSKEY_COPY as COPY, passkeyErrorMessage, passkeyMeta, passkeyNameError, type PasskeyRow, type PasskeyView } from './security';

const props = defineProps<{ passkeys: PasskeyRow[] }>();

// The meta line is worked out once per row; the template reads `p.meta`.
const rows = computed<PasskeyView[]>(() => props.passkeys.map((p) => ({ ...p, meta: passkeyMeta(p) })));

const name = ref('');
const registering = ref(false);
const error = ref<string | null>(null);
const added = ref<string | null>(null);

const supported = passkeysSupported();

function clearResult() {
    error.value = null;
    added.value = null;
}

async function addPasskey() {
    if (registering.value) return;

    const refusal = passkeyNameError(name.value);
    if (refusal) {
        added.value = null;
        error.value = refusal;
        return;
    }

    registering.value = true;
    clearResult();
    const trimmed = name.value.trim();

    try {
        await registerPasskey(trimmed);
        name.value = '';
        added.value = COPY.added(trimmed);
        router.reload({ only: ['passkeys'] });
    } catch (e) {
        error.value = passkeyErrorMessage(e);
    } finally {
        registering.value = false;
    }
}

// `removing` keeps the last name while the close animation runs; `removeOpen` is what opens the dialog.
const removing = ref<PasskeyRow | null>(null);
const removeOpen = ref(false);
const {
    busy: removeBusy,
    error: removeError,
    guardOpen,
    submit,
} = useConfirmVisit({
    failed: COPY.removeDialog.failed,
    onSuccess: () => (removeOpen.value = false),
});

function confirmRemove() {
    const target = removing.value;
    if (!target) return;

    submit((callbacks) => router.delete(route('passkey.destroy', target.id), callbacks));
}

function openRemove(p: PasskeyRow) {
    removing.value = p;
    removeError.value = null;
    removeOpen.value = true;
}

function setOpen(open: boolean) {
    guardOpen(open, (value) => (removeOpen.value = value));
}
</script>

<template>
    <Head :title="COPY.title" />

    <AppLayout :breadcrumbs="settingsCrumbs('/settings/passkeys')">
        <SettingsLayout>
            <SettingsCard :title="COPY.card" :description="COPY.lead">
                <SettingsRow v-if="supported" id="passkey-name" :label="COPY.add.label" :hint="COPY.add.hint" :error="error ?? undefined">
                    <template #default="{ attrs }">
                        <div class="flex min-w-0 flex-1 flex-wrap gap-2">
                            <Input
                                v-bind="attrs"
                                class="min-w-48 flex-1"
                                v-model="name"
                                :placeholder="COPY.add.placeholder"
                                autocomplete="off"
                                @update:model-value="clearResult"
                                @keydown.enter.prevent="addPasskey"
                            />
                            <Button type="button" :loading="registering" @click="addPasskey">{{ COPY.add.button }}</Button>
                        </div>
                    </template>
                </SettingsRow>
                <SettingsBlock v-else>
                    <Callout tone="warning">{{ COPY.unsupported }}</Callout>
                </SettingsBlock>

                <SettingsBlock v-if="added">
                    <Callout tone="success" role="status">{{ added }}</Callout>
                </SettingsBlock>

                <SettingsList v-if="rows.length > 0" :aria-label="COPY.card">
                    <SettingsListItem v-for="p in rows" :key="p.id" :title="p.name">
                        <template #meta>
                            <template v-if="p.meta.prefix">{{ p.meta.prefix }} · </template>
                            {{ p.meta.word }}
                            <RelativeTime v-if="p.meta.iso" :datetime="p.meta.iso" />
                        </template>
                        <template #actions>
                            <Button type="button" variant="secondary" size="sm" @click="openRemove(p)">{{ COPY.remove }}</Button>
                        </template>
                    </SettingsListItem>
                </SettingsList>
                <EmptyState v-else size="block" :title="COPY.empty" />
            </SettingsCard>

            <ConfirmDialog
                :open="removeOpen"
                tone="danger"
                :title="COPY.removeDialog.title"
                :subject="removing?.name"
                :description="COPY.removeDialog.description"
                :confirm-label="COPY.removeDialog.confirm"
                :cancel-label="COPY.removeDialog.cancel"
                :busy="removeBusy"
                :error="removeError"
                @update:open="setOpen"
                @confirm="confirmRemove"
            />
        </SettingsLayout>
    </AppLayout>
</template>
