<script setup lang="ts">
import { Link } from '@inertiajs/vue3';
import { Badge, Button, PageHeader } from '@noix-dev/brix-vue';
import { ExternalLink } from 'lucide-vue-next';
import { HEADER_COPY, substitute, TYPE_LABELS } from '../organizations';

/**
 * The customer page's head (V78): name, slug, type, the portal link while the portal is on, and the
 * way to this customer's activity.
 */
const props = defineProps<{
    organization: { id: string; name: string; slug: string; is_operator: boolean; portal_enabled: boolean };
    portalPathTemplate: string;
}>();

const activityHref = `${route('admin.activity.index')}?${new URLSearchParams({ subject_type: 'Organization', subject_id: props.organization.id })}`;
</script>

<template>
    <PageHeader :title="props.organization.name">
        <template #badges>
            <span class="font-mono text-sm text-muted-foreground">{{ props.organization.slug }}</span>
            <Badge :tone="props.organization.is_operator ? 'teal' : 'neutral'">
                {{ props.organization.is_operator ? TYPE_LABELS.operator : TYPE_LABELS.customer }}
            </Badge>
        </template>
        <template #actions>
            <Link
                v-if="props.organization.portal_enabled"
                :href="substitute(props.portalPathTemplate, props.organization.slug)"
                class="inline-flex items-center gap-1.5 text-sm font-medium text-foreground underline-offset-4 hover:underline"
            >
                {{ HEADER_COPY.openPortal }}
                <ExternalLink class="size-3.5" aria-hidden="true" />
            </Link>
            <Button as-child variant="ghost">
                <Link :href="activityHref">{{ HEADER_COPY.activity }}</Link>
            </Button>
        </template>
    </PageHeader>
</template>
