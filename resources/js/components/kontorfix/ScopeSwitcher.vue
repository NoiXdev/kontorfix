<script setup lang="ts">
import { type SharedData } from '@/types';
import { router, usePage } from '@inertiajs/vue3';
import { SearchSelect, type SearchSelectOption } from '@noix-dev/brix-vue';
import { Building2 } from 'lucide-vue-next';
import { computed, ref, useId, watch } from 'vue';

const page = usePage<SharedData>();

const scope = computed(() => page.props.scope ?? null);

// The sentinel for "all organizations": the endpoint takes null for it, the select an option
// value, so we map null <-> '' here.
const ALL = '';
const selected = ref<string>(scope.value?.active ?? ALL);
const id = useId();

// Keep the local selection in step with server state (e.g. after a scope change reloads
// the shared props, or when navigating between pages).
watch(
    () => scope.value?.active,
    (active) => {
        selected.value = active ?? ALL;
    },
);

const options = computed<SearchSelectOption[]>(() => [
    { value: ALL, label: 'Alle Organisationen' },
    ...(scope.value?.organizations ?? []).map((o) => ({ value: o.id, label: o.name })),
]);

function change(value: string | undefined) {
    const next = value ?? ALL;
    if (next === (scope.value?.active ?? ALL)) {
        return;
    }

    // The endpoint redirects back, so Inertia reloads the current page against the new
    // scope — every scoped list re-renders without an extra round-trip.
    router.post(route('admin.scope.set'), { organization_id: next === ALL ? null : next }, { preserveScroll: true });
}

watch(selected, (value) => change(value));

// "Alle Organisationen" is an option of its own, so a cleared select (null) means it too.
function choose(value: string | number | null) {
    selected.value = value === null ? ALL : String(value);
}
</script>

<template>
    <div v-if="scope?.canSelectAll" class="px-1 pb-1">
        <label :for="id" class="mb-1 flex items-center gap-1.5 px-1 text-xs font-medium text-muted-foreground">
            <Building2 class="size-3.5" aria-hidden="true" />
            <span>Organisation</span>
        </label>
        <SearchSelect
            :id="id"
            :model-value="selected"
            :options="options"
            :clearable="false"
            placeholder="Alle Organisationen"
            class="w-full"
            @update:model-value="choose"
        />
    </div>
</template>
