<script setup lang="ts">
import LabelScope from '@/components/kontorfix/LabelScope.vue';
import { COPY_LABELS_DE } from '@/lib/copyLabels';
import { CopyButton } from '@noix-dev/brix-vue';
import { computed, useId } from 'vue';
import { FORM_COPY, redirectUriFor } from '../oidc';

/**
 * The redirect URI (V87), drawn live from the typed slug. With no slug yet the address shows an
 * ellipsis in its place and there is nothing worth copying, so the copy button rests.
 */
const props = defineProps<{
    template: string;
    slug: string;
}>();

const id = useId();
const uri = computed(() => redirectUriFor(props.template, props.slug));
const empty = computed(() => props.slug === '');
</script>

<template>
    <div role="group" :aria-labelledby="`${id}-label`" :aria-describedby="`${id}-hint`" class="flex flex-col gap-1.5">
        <p :id="`${id}-label`" class="text-sm font-medium">{{ FORM_COPY.redirectUri }}</p>
        <LabelScope :labels="COPY_LABELS_DE">
            <div class="flex items-start gap-2 rounded-md border border-border bg-muted px-3 py-2">
                <span
                    class="min-w-0 flex-1 font-mono text-sm [overflow-wrap:break-word] whitespace-normal"
                    :class="empty ? 'text-muted-foreground' : 'text-foreground'"
                    >{{ uri }}</span
                >
                <CopyButton :value="uri" :label="FORM_COPY.copyRedirectUri" size="xs" :disabled="empty" />
            </div>
        </LabelScope>
        <p :id="`${id}-hint`" class="text-sm text-muted-foreground">{{ FORM_COPY.redirectUriHint }}</p>
    </div>
</template>
