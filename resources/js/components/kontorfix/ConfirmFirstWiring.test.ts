/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const confirmFirst = readFileSync('resources/js/components/kontorfix/ConfirmFirst.vue', 'utf8');
const registrySetup = readFileSync('resources/js/components/kontorfix/RegistrySetup.vue', 'utf8');
const portalRegistry = readFileSync('resources/js/pages/portal/Registry.vue', 'utf8');
const registryTokens = readFileSync('resources/js/pages/admin/groups/partials/RegistryTokens.vue', 'utf8');

describe('ConfirmFirst (G9-6)', () => {
    it('decides slot and button through confirmFirstView', () => {
        expect(confirmFirst).toContain('confirmFirstView(fresh, props.dirty)');
    });

    it('forwards returnTo to the confirmation, and keeps the default without it', () => {
        expect(confirmFirst).toContain('returnTo?: string');
        expect(confirmFirst).toContain('@click="confirmFirst(props.returnTo)"');
        // Every other user passes nothing, so they return to the current page as before.
        expect(portalRegistry).not.toContain('return-to');
        expect(registryTokens).not.toContain('return-to');
    });

    it('still guards the submit of a kept form', () => {
        expect(confirmFirst).toContain('@submit.capture="guardSubmit"');
    });

    it('is told by every inline form whether it is dirty', () => {
        // The expiry choice lives outside the form's fields, so a changed expiry counts too.
        expect(registrySetup).toMatch(/<ConfirmFirst[^>]*:dirty="form\.isDirty \|\| expiry !== 'never'"/);
        expect(portalRegistry).toMatch(/<ConfirmFirst[^>]*:dirty="tokenForm\.isDirty \|\| expiry !== 'never'"/);
        expect(registryTokens).toMatch(/<ConfirmFirst[^>]*:dirty="form\.isDirty \|\| expiry !== 'never'"/);
    });
});

describe('RegistrySetup open-create flag (G9-9)', () => {
    it('reads the flag from the URL', () => {
        expect(registrySetup).toContain('useUrlParam(CREATE_FLAG)');
    });

    it('opens the form from the in-box toggle through openCreate, so a stale toggle keeps the flag', () => {
        expect(registrySetup).toMatch(/<Button[^>]*:aria-expanded="showCreate"[^>]*@click="toggleCreate"/);
        const start = registrySetup.indexOf('function toggleCreate(');
        expect(start).toBeGreaterThan(-1);
        const body = registrySetup.slice(start, registrySetup.indexOf('\n}', start));
        expect(body).toContain('showCreate.value = false');
        expect(body).toContain('openCreate()');
        expect(body).not.toContain('showCreate.value = true');
    });

    it('sends a stale opener through the confirmation with the flag set', () => {
        expect(registrySetup).toContain('confirmFirst(createReturnTo())');
    });

    it('builds the return URL with the create flag, for the toggle and for the stale form button', () => {
        expect(registrySetup).toMatch(/function createReturnTo\(\): string \{\s*return withCreateFlag\(window\.location\.pathname, window\.location\.search\);/);
        expect(registrySetup).toMatch(/<ConfirmFirst[^>]*:return-to="createReturnTo\(\)"/);
    });

    it('strips the flag on mount, then opens only for a viewer who may mint, while fresh', () => {
        // Review Focus 3: a flag on a page where the viewer may not mint opens nothing.
        const start = registrySetup.indexOf('onMounted(');
        expect(start).toBeGreaterThan(-1);
        const handler = registrySetup.slice(start, registrySetup.indexOf('\n});', start));

        const strip = handler.indexOf('createFlag.value = null');
        const gate = handler.indexOf('mayMint.value && isFresh()');
        const open = handler.indexOf('revealCreate()');
        expect(strip).toBeGreaterThan(-1);
        expect(gate).toBeGreaterThan(strip);
        expect(open).toBeGreaterThan(gate);
        // Never the whole opener: its stale branch would send a still-stale return straight back
        // to the confirmation.
        expect(handler).not.toContain('openCreate(');
    });
});
