<script setup lang="ts">
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem } from '@/types';
import { Head, router } from '@inertiajs/vue3';
import { Badge, Button, Card, CardContent, PageHeader } from '@noix-dev/brix-vue';
import { RefreshCw } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import { checkLink, groupChecks, STATUS_COPY, summaryLine, type Check } from './status';

const props = defineProps<{
    checks: Check[];
}>();

const breadcrumbs: BreadcrumbItem[] = [{ title: STATUS_COPY.title, href: '/admin/status' }];

const busy = ref(false);
const checkedAt = ref(new Date());

const groups = computed(() => groupChecks(props.checks));
const summary = computed(() => summaryLine(props.checks, checkedAt.value));

// Problems first, each section under its own subheading; an empty one is not drawn.
const sections = computed(() =>
    [
        { key: 'problems', heading: STATUS_COPY.problems, checks: groups.value.problems },
        { key: 'fine', heading: STATUS_COPY.fine, checks: groups.value.fine },
    ].filter((section) => section.checks.length > 0),
);

function refresh(): void {
    router.reload({
        only: ['checks'],
        onStart: () => {
            busy.value = true;
        },
        onFinish: () => {
            busy.value = false;
            checkedAt.value = new Date();
        },
    });
}
</script>

<template>
    <Head :title="STATUS_COPY.title" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <PageHeader :title="STATUS_COPY.title" :description="STATUS_COPY.lead">
                <template #actions>
                    <Button type="button" variant="outline" :loading="busy" :disabled="busy" @click="refresh">
                        <RefreshCw class="size-4" aria-hidden="true" />
                        {{ busy ? STATUS_COPY.refreshing : STATUS_COPY.refresh }}
                    </Button>
                </template>
            </PageHeader>

            <p class="text-sm text-muted-foreground" role="status">
                {{ summary }}<template v-if="busy"> · {{ STATUS_COPY.slowHint }}</template>
            </p>

            <Card>
                <CardContent :aria-busy="busy ? 'true' : 'false'" :class="['flex flex-col gap-4', busy && 'opacity-60']">
                    <section v-for="section in sections" :key="section.key" class="flex flex-col gap-2">
                        <h2 class="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{{ section.heading }}</h2>
                        <ul class="flex flex-col gap-2">
                            <li
                                v-for="check in section.checks"
                                :key="check.key"
                                :class="['flex min-w-0 flex-col gap-1 rounded-lg px-3 py-2.5', !check.ok && 'bg-destructive-wash']"
                            >
                                <div class="flex min-w-0 items-center gap-2">
                                    <!-- Hand-built: brix 1.3.0's StatusDot always prints its label, which the row already shows. -->
                                    <span aria-hidden="true" class="size-2 shrink-0 rounded-full" :class="check.ok ? 'bg-success' : 'bg-destructive'" />
                                    <span class="min-w-0 font-medium [overflow-wrap:break-word]">{{ check.label }}</span>
                                    <Badge :tone="check.ok ? 'success' : 'danger'" class="ml-auto shrink-0">
                                        {{ check.ok ? STATUS_COPY.fine : STATUS_COPY.problem }}
                                    </Badge>
                                </div>
                                <p :class="['min-w-0 text-sm [overflow-wrap:break-word]', check.ok ? 'text-muted-foreground' : 'text-foreground']">
                                    {{ check.detail }}
                                    <a
                                        v-if="checkLink(check)"
                                        :href="checkLink(check)!.href"
                                        class="font-medium text-destructive-on-wash underline underline-offset-2"
                                    >
                                        {{ checkLink(check)!.text }}
                                    </a>
                                </p>
                            </li>
                        </ul>
                    </section>
                </CardContent>
            </Card>
        </div>
    </AppLayout>
</template>
