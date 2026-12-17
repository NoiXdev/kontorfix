import { describe, expect, it } from 'vitest';
import { COPY_LABELS_DE } from './copyLabels';

describe('COPY_LABELS_DE', () => {
    it('has the exact copy-button words', () => {
        expect(COPY_LABELS_DE).toEqual({
            copied: 'Kopiert!',
            copyReveal: 'Anzeigen',
            copyPressKeys: 'Drücken Sie {keys} zum Kopieren.',
            copyRevealFirst: 'Zeigen Sie den Wert an und drücken Sie dann {keys} zum Kopieren.',
        });
    });
});
