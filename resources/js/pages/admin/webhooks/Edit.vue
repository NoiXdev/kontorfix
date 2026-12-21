<script setup lang="ts">
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router, useForm, type InertiaForm } from '@inertiajs/vue3';
import { toast } from '@noix-dev/brix-core';
import { Button, Callout, PageHeader } from '@noix-dev/brix-vue';
import { computed, provide, ref } from 'vue';
import Form from './Form.vue';
import { webhookFormKey, type WebhookEditFormData, type WebhookFormData } from './webhookForm';
import { FORM_COPY, retiredEventsNote, TEST_FAILED } from './webhooks';

interface WebhookRecord {
    id: string;
    // The full URL: the one place it reaches the browser (V66). The secret never does.
    url: string;
    events: WebhookEditFormData['events'];
    // Stored events that can no longer be subscribed to (App\Enums\WebhookEvent::selectable()).
    retired_events: string[];
    enabled: boolean;
    has_secret: boolean;
    organization: string | null;
}

const props = defineProps<{
    webhook: WebhookRecord;
}>();

const breadcrumbs: BreadcrumbItem[] = [
    { title: FORM_COPY.crumbIndex, href: route('admin.webhooks.index', { tab: 'ausgehend' }) },
    { title: FORM_COPY.crumbEdit, href: route('admin.webhooks.edit', props.webhook.id) },
];

const form = useForm<WebhookEditFormData>({
    url: props.webhook.url,
    // Never pre-filled: blank keeps the stored secret, a value replaces it.
    secret: '',
    events: [...props.webhook.events],
    enabled: props.webhook.enabled,
    remove_secret: false,
});

provide(webhookFormKey, form as unknown as InertiaForm<WebhookFormData>);

const retiredNote = computed(() => retiredEventsNote(props.webhook.retired_events));

function submit() {
    form.transform((data) => ({ ...data, secret: data.secret || null })).put(route('admin.webhooks.update', props.webhook.id), {
        preserveScroll: true,
        onSuccess: () => form.reset('secret', 'remove_secret'),
    });
}

// The test goes to the stored webhook, so it needs the stored state to be on.
const testing = ref(false);
// Returning false keeps Inertia's error dialog off the screen.
function failed() {
    toast.error(TEST_FAILED);
    return false as const;
}
function sendTest() {
    router.post(
        route('admin.webhooks.test', props.webhook.id),
        {},
        {
            preserveScroll: true,
            preserveState: true,
            onStart: () => (testing.value = true),
            onError: () => {
                failed();
            },
            onHttpException: failed,
            onNetworkError: failed,
            onFinish: () => (testing.value = false),
        },
    );
}
</script>

<template>
    <Head :title="FORM_COPY.editTitle" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <div class="mx-auto flex w-full max-w-2xl flex-col gap-4">
                <PageHeader :title="FORM_COPY.editTitle" />

                <div class="flex flex-col gap-1.5">
                    <span class="text-sm font-semibold">{{ FORM_COPY.organization }}</span>
                    <p class="text-sm">
                        <span class="font-medium">{{ props.webhook.organization ?? '—' }}</span>
                        <span class="text-muted-foreground"> · {{ FORM_COPY.organizationFixed }}</span>
                    </p>
                </div>

                <form class="space-y-4" @submit.prevent="submit">
                    <Callout v-if="retiredNote" tone="warning">{{ retiredNote }}</Callout>
                    <Form mode="edit" :has-secret="props.webhook.has_secret" />

                    <div class="flex flex-wrap items-start justify-between gap-2">
                        <div class="flex flex-col gap-1">
                            <Button type="button" variant="outline" :disabled="!props.webhook.enabled" :loading="testing" @click="sendTest">
                                {{ testing ? FORM_COPY.testing : FORM_COPY.test }}
                            </Button>
                            <p v-if="!props.webhook.enabled" class="text-xs text-muted-foreground">{{ FORM_COPY.testDisabledHint }}</p>
                        </div>
                        <div class="flex gap-2">
                            <Button as-child variant="outline">
                                <Link :href="route('admin.webhooks.index', { tab: 'ausgehend' })">{{ FORM_COPY.cancel }}</Link>
                            </Button>
                            <Button type="submit" :loading="form.processing">{{ FORM_COPY.save }}</Button>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    </AppLayout>
</template>
