import { ref, type Ref } from 'vue';
import { probeOutcome, type ProbeOutcome } from '../lib/settingsProbe';
import { postJson } from './previewTransport';

/**
 * Runs one settings test at a time and keeps its result.
 *
 * A run empties the previous outcome first. `clear()` is for when the form changes under a shown result: it empties the outcome and
 * marks a request still in flight as stale, so its answer is dropped. `running` still ends
 * when that request ends.
 */
export function useSettingsProbe(failedTitle: string): {
    running: Ref<boolean>;
    outcome: Ref<ProbeOutcome | null>;
    run: (url: string, body: Record<string, unknown>) => Promise<void>;
    clear: () => void;
} {
    const running = ref(false);
    const outcome = ref<ProbeOutcome | null>(null);
    let generation = 0;

    async function run(url: string, body: Record<string, unknown>): Promise<void> {
        if (running.value) {
            return;
        }

        running.value = true;
        // The old result speaks for other values: it goes while the new test runs.
        outcome.value = null;
        const mine = generation;

        try {
            const result = await postJson(url, body);

            if (mine === generation) {
                outcome.value = probeOutcome(result, failedTitle);
            }
        } finally {
            running.value = false;
        }
    }

    function clear(): void {
        generation++;
        outcome.value = null;
    }

    return { running, outcome, run, clear };
}
