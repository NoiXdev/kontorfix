<script setup lang="ts">
import OrgPortalHint from '@/components/kontorfix/OrgPortalHint.vue';
import { type Severity } from '@/lib/severity';
import { useForm } from '@inertiajs/vue3';
import { Button, Card, CardContent, ConfirmDialog, FormField, Input, SwitchField } from '@noix-dev/brix-vue';
import { computed, ref } from 'vue';
import { EDIT_COPY, slugChanged, slugConfirmDialog } from '../registryPage';
import ScanBlocking from './ScanBlocking.vue';

/**
 * The Bearbeiten tab: name, visibility, portal, slug (V38), then the registry's
 * vulnerability blocking. A changed slug is asked about first in a brix ConfirmDialog with the
 * old and the new address (V39); an unchanged one saves without asking.
 */
const props = defineProps<{
    group: {
        id: string;
        name: string;
        slug: string;
        public: boolean;
        portal_enabled: boolean;
        organization_portal_enabled: boolean;
        organization_id: string | null;
        // From App\Services\Registry\RegistryUrl: `url` as it stands, `url_pattern` with
        // `{registry}` where the slug goes. Nothing here builds a registry URL.
        url: string;
        url_pattern: string;
    };
    canManageOrganization: boolean;
    scanBlocking: { enabled: boolean; severity: Severity | null; grace_days: number };
}>();

const form = useForm({
    name: props.group.name,
    slug: props.group.slug,
    public: props.group.public,
    portal_enabled: props.group.portal_enabled,
});

const changed = computed(() => slugChanged(props.group.slug, form.slug));

// The URL the registry would answer to after the change, from the pattern the controller sent.
const nextUrl = computed(() => props.group.url_pattern.replace('{registry}', form.slug || '…'));

// The words live in their own ref, taken as the dialog opens, and `open` is a separate boolean:
// the dialog never changes or blanks while it closes.
const confirmOpen = ref(false);
const confirmWords = ref(slugConfirmDialog('', ''));

function put() {
    form.put(route('admin.groups.update', props.group.id), {
        preserveScroll: true,
        // A refusal (a slug already taken) is shown under its field, so the dialog closes either way.
        onFinish: () => (confirmOpen.value = false),
    });
}

function save() {
    if (!changed.value) {
        put();
        return;
    }
    confirmWords.value = slugConfirmDialog(props.group.url, nextUrl.value);
    confirmOpen.value = true;
}

function onConfirmOpen(value: boolean) {
    // A dismissal while the request runs would hide a dialog whose answer is still coming.
    if (!value && form.processing) {
        return;
    }
    confirmOpen.value = value;
}
</script>

<template>
    <div class="flex flex-col gap-4">
        <Card class="max-w-2xl">
            <CardContent>
                <form class="flex flex-col gap-4" @submit.prevent="save">
                    <FormField v-slot="{ attrs }" :label="EDIT_COPY.name" :error="form.errors.name">
                        <Input v-bind="attrs" v-model="form.name" autocomplete="off" class="max-w-md" />
                    </FormField>

                    <FormField v-slot="{ attrs }" :error="form.errors.public">
                        <SwitchField v-bind="attrs" v-model="form.public" side="start" :label="EDIT_COPY.public" />
                    </FormField>

                    <FormField v-slot="{ attrs }" :error="form.errors.portal_enabled">
                        <SwitchField
                            v-bind="attrs"
                            v-model="form.portal_enabled"
                            side="start"
                            :label="EDIT_COPY.portal"
                            :description="EDIT_COPY.portalHelp"
                        />
                    </FormField>

                    <OrgPortalHint
                        :portal-enabled="props.group.organization_portal_enabled"
                        :can-manage-organization="props.canManageOrganization"
                        :organization-id="props.group.organization_id"
                    />

                    <FormField v-slot="{ attrs }" :label="EDIT_COPY.slug" :error="form.errors.slug">
                        <Input v-bind="attrs" v-model="form.slug" autocomplete="off" class="max-w-md font-mono" />
                        <p class="mt-2 font-mono text-xs break-words text-muted-foreground">{{ nextUrl }}</p>
                        <p v-if="changed" class="mt-1 text-xs text-warning-on-wash">
                            {{ EDIT_COPY.slugChangedParts[0] }}<span class="font-mono break-words">{{ props.group.url }}</span
                            >{{ EDIT_COPY.slugChangedParts[1] }}
                        </p>
                        <p v-else class="mt-1 text-xs text-muted-foreground">{{ EDIT_COPY.slugUnchanged }}</p>
                    </FormField>

                    <div>
                        <Button type="submit" :loading="form.processing">{{ EDIT_COPY.save }}</Button>
                    </div>
                </form>
            </CardContent>
        </Card>

        <!-- Today's ScanBlocking; Task 9 rebuilds it on brix (V40). -->
        <ScanBlocking :group-id="props.group.id" :blocking="props.scanBlocking" />

        <ConfirmDialog
            :open="confirmOpen"
            :title="confirmWords.title"
            :subject="confirmWords.subject"
            :description="confirmWords.description"
            :confirm-label="confirmWords.confirmLabel"
            :cancel-label="confirmWords.cancelLabel"
            :busy="form.processing"
            @update:open="onConfirmOpen"
            @confirm="put"
        />
    </div>
</template>
