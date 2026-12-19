<script setup lang="ts">
import LabelScope from '@/components/kontorfix/LabelScope.vue';
import {
    CONSOLE_SEARCH_PLACEHOLDER,
    createSearchRunner,
    fetchSearch,
    hitDestination,
    isSearchShortcut,
    type SearchState,
} from '@/lib/consoleSearch';
import { router } from '@inertiajs/vue3';
import { ResultWindow } from '@noix-dev/brix-vue';
import { onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';

// The console's ⌘K / Ctrl+K search: packages, registries and customers. The shell owns `open`
// (its top-bar trigger opens it too); this component binds the shortcut and runs the requests.
const open = defineModel<boolean>('open', { default: false });

const query = ref('');
const state = reactive<SearchState>({ sections: [], pending: false, failed: false });
const runner = createSearchRunner((q, signal) => fetchSearch(route('admin.search'), q, signal), state);

// A closed window starts afresh next time, as the old palette did.
watch(open, (isOpen) => {
    if (!isOpen) {
        query.value = '';
        runner.reset();
    }
});

function select(opens: string) {
    const destination = hitDestination(opens);
    open.value = false;
    if (destination) {
        router.visit(route(destination.name, destination.id));
    }
}

function onKeydown(event: KeyboardEvent) {
    if (isSearchShortcut(event)) {
        event.preventDefault();
        open.value = !open.value;
    }
}

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKeydown);
    runner.reset();
});
</script>

<template>
    <LabelScope :labels="{ resultWindowPlaceholder: CONSOLE_SEARCH_PLACEHOLDER }">
        <ResultWindow
            v-model:open="open"
            v-model:query="query"
            :sections="state.sections"
            :pending="state.pending"
            :failed="state.failed"
            :min-query="1"
            @search="runner.run"
            @select="select"
            @retry="runner.retry"
        />
    </LabelScope>
</template>