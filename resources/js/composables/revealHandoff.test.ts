import { describe, expect, it, vi } from 'vitest';
import { createRevealHandoff, revealHandoffKey } from './revealHandoff';

describe('createRevealHandoff', () => {
    it('shows a secret at once when no dialog holds it', () => {
        const show = vi.fn();
        createRevealHandoff(show).request();
        expect(show).toHaveBeenCalledTimes(1);
    });

    it('waits for the dialog to close, then cancels its return focus and shows', () => {
        const order: string[] = [];
        const handoff = createRevealHandoff(() => order.push('show'));

        handoff.hold();
        handoff.request();
        expect(order).toEqual([]);

        handoff.release({ preventDefault: () => order.push('preventDefault') });
        expect(order).toEqual(['preventDefault', 'show']);
    });

    it('leaves the return focus alone when the dialog closes without a new secret', () => {
        const show = vi.fn();
        const preventDefault = vi.fn();
        const handoff = createRevealHandoff(show);

        handoff.hold();
        handoff.release({ preventDefault });

        expect(preventDefault).not.toHaveBeenCalled();
        expect(show).not.toHaveBeenCalled();
    });

    it('shows a later secret at once after the release', () => {
        const show = vi.fn();
        const handoff = createRevealHandoff(show);

        handoff.hold();
        handoff.release();
        handoff.request();

        expect(show).toHaveBeenCalledTimes(1);
    });
});

describe('revealHandoffKey', () => {
    it('is named for the shared composable, not for one page', () => {
        expect(revealHandoffKey.description).toBe('reveal-handoff');
    });
});
