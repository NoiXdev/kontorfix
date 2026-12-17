<script setup lang="ts">
import { postJson } from '@/composables/previewTransport';
import { Button, Callout, FormField, Input } from '@noix-dev/brix-vue';
import { computed, ref, watch } from 'vue';
import { TEST_COPY, testLabel, testOutcome } from '../gitCredentials';

/**
 * The test row of one git token (V59): a repository URL, one call, and the server's own reason
 * for a refusal. The page keys this component by credential, so opening another one starts empty.
 */
const props = defineProps<{
    credentialId: string;
    name: string;
}>();

const url = ref('');
const running = ref(false);
const result = ref<ReturnType<typeof testOutcome> | null>(null);

// An edited URL was not tested: do not keep the last answer beside it.
watch(url, () => {
    if (!running.value) {
        result.value = null;
    }
});

const canRun = computed(() => !running.value && url.value.trim() !== '');

async function run() {
    if (!canRun.value) {
        return;
    }

    running.value = true;
    result.value = null;
    try {
        result.value = testOutcome(await postJson(route('admin.git-credentials.test', props.credentialId), { repository_url: url.value }));
    } finally {
        running.value = false;
    }
}
</script>

<template>
    <div role="group" :aria-label="testLabel(name)" class="flex flex-col gap-3 p-4">
        <div class="flex flex-wrap items-end gap-3">
            <FormField v-slot="{ attrs }" :id="`test-url-${credentialId}`" :label="TEST_COPY.label" class="max-w-xl min-w-64 flex-1">
                <Input v-bind="attrs" v-model="url" :placeholder="TEST_COPY.placeholder" autocomplete="off" class="font-mono" @keyup.enter="run" />
            </FormField>
            <Button type="button" variant="outline" :loading="running" :disabled="!canRun" @click="run">
                {{ running ? TEST_COPY.running : TEST_COPY.start }}
            </Button>
        </div>
        <p v-if="running" class="text-sm text-muted-foreground">{{ TEST_COPY.slow }}</p>
        <Callout v-if="result !== null" :tone="result.tone">{{ result.text }}</Callout>
    </div>
</template>
