import type { UiLabels } from '@noix-dev/brix-core';

/**
 * The copy-button words of every reveal and copy button on the access pages, laid over the
 * application's labels through `LabelScope`. Inventory §7.3 keeps „Kopiert!“, §0.4 the „Sie“
 * register of the key hints.
 */
export const COPY_LABELS_DE: Partial<UiLabels> = {
    copied: 'Kopiert!',
    copyReveal: 'Anzeigen',
    copyPressKeys: 'Drücken Sie {keys} zum Kopieren.',
    copyRevealFirst: 'Zeigen Sie den Wert an und drücken Sie dann {keys} zum Kopieren.',
};
