import { describe, expect, it } from 'vitest';
import {
    EDIT_COPY,
    headerLead,
    REGISTRY_TABS,
    slugChanged,
    slugConfirmDialog,
    STAT_COPY,
    TAB_HEADINGS,
    TAB_LABELS,
    TOKEN_COPY,
    tokenExpiryLabel,
} from './registryPage';

/** The `window.confirm` text the registry page asked before a slug change, as it stood. */
function todaysConfirmText(url: string, nextUrl: string): string {
    return (
        'Slug der Registry ändern?\n\n' +
        `Bisher:  ${url}\n` +
        `Neu:     ${nextUrl}\n\n` +
        'Die bisherige Adresse antwortet danach nicht mehr. Bestehende Client-Konfigurationen, ' +
        'die auf sie zeigen (composer.json, .npmrc, pip.conf, CI-Variablen), funktionieren erst ' +
        'wieder, wenn sie auf die neue Adresse umgestellt sind.'
    );
}

describe('REGISTRY_TABS', () => {
    it('lists the seven tabs in today’s order, Bearbeiten first', () => {
        expect(REGISTRY_TABS).toEqual(['bearbeiten', 'pakete', 'domains', 'upstreams', 'tokens', 'einrichtung', 'aktivitaet']);
    });

    it('labels every tab as today', () => {
        expect(REGISTRY_TABS.map((tab) => TAB_LABELS[tab])).toEqual([
            'Bearbeiten',
            'Pakete',
            'Domains',
            'Upstreams',
            'Tokens',
            'Einrichtung',
            'Aktivität',
        ]);
    });

    it('gives every panel its heading', () => {
        expect(REGISTRY_TABS.map((tab) => TAB_HEADINGS[tab])).toEqual([
            'Registry bearbeiten',
            'Pakete',
            'Domains',
            'Upstreams',
            'Tokens',
            'Einrichtung',
            'Aktivität',
        ]);
    });
});

describe('headerLead', () => {
    it('says where the registry answers', () => {
        expect(headerLead('/r/acme/releases', null)).toBe('Erreichbar unter /r/acme/releases');
    });

    it('names the customer when there is one', () => {
        expect(headerLead('/r/acme/releases', 'Acme GmbH')).toBe('Erreichbar unter /r/acme/releases · Kunde / Org: Acme GmbH');
    });
});

describe('STAT_COPY', () => {
    it('labels the three figures and says the downloads count other registries too', () => {
        expect(STAT_COPY.downloads).toBe('Downloads');
        expect(STAT_COPY.storage).toBe('Speicher');
        expect(STAT_COPY.packages).toBe('Pakete');
        expect(STAT_COPY.downloadsDetail).toBe('aller Pakete, auch über andere Registries');
    });
});

describe('slugChanged', () => {
    it('is false for the slug the registry has', () => {
        expect(slugChanged('releases', 'releases')).toBe(false);
    });

    it('is true for any other slug, an empty one included', () => {
        expect(slugChanged('releases', 'kunden-releases')).toBe(true);
        expect(slugChanged('releases', '')).toBe(true);
    });
});

describe('slugConfirmDialog', () => {
    const oldUrl = 'https://kontorfix.test/r/acme/releases';
    const newUrl = 'https://kontorfix.test/r/acme/kunden-releases';

    it('asks today’s question and confirms with „Slug ändern“', () => {
        const words = slugConfirmDialog(oldUrl, newUrl);

        expect(words.title).toBe('Slug der Registry ändern?');
        expect(words.title).toBe(todaysConfirmText(oldUrl, newUrl).split('\n')[0]);
        expect(words.confirmLabel).toBe('Slug ändern');
        expect(words.cancelLabel).toBe('Abbrechen');
    });

    it('keeps today’s consequence paragraph unchanged', () => {
        const paragraphs = todaysConfirmText(oldUrl, newUrl).split('\n\n');

        // Today's text without its first line (the title) and without the Bisher/Neu lines.
        expect(slugConfirmDialog(oldUrl, newUrl).description).toBe(paragraphs[2]);
    });

    it('names the old and the new address', () => {
        expect(slugConfirmDialog(oldUrl, newUrl).subject).toBe(`Bisher: ${oldUrl} → Neu: ${newUrl}`);
    });
});

describe('EDIT_COPY', () => {
    it('keeps today’s form words', () => {
        expect(EDIT_COPY.name).toBe('Name');
        expect(EDIT_COPY.public).toBe('Öffentlich (ohne Token lesbar)');
        expect(EDIT_COPY.portal).toBe('Im Kundenportal als Registry anzeigen');
        expect(EDIT_COPY.slug).toBe('Slug');
        expect(EDIT_COPY.save).toBe('Speichern');
        expect(EDIT_COPY.slugUnchanged).toBe('Der Slug ist der Registry-Endpunkt. Eine Änderung wird vor dem Speichern noch einmal bestätigt.');
    });

    it('says „Registry“ in the portal help, never „Gruppe“ (V34)', () => {
        expect(EDIT_COPY.portalHelp).toBe(
            'Deaktivieren, wenn die Registry nur eine Paketsammlung ist, deren Pakete anderen Registries derselben Organisation zugewiesen werden.',
        );
    });

    it('wraps the old address into the slug warning', () => {
        const [before, after] = EDIT_COPY.slugChangedParts;

        expect(`${before}https://kontorfix.test/r/acme/releases${after}`).toBe(
            'Der Slug ist Teil der Registry-Adresse. Nach dem Speichern antwortet https://kontorfix.test/r/acme/releases nicht mehr — bestehende Client-Konfigurationen müssen auf die neue Adresse umgestellt werden.',
        );
    });

    it('never says „Gruppe“ anywhere on the page', () => {
        const words = JSON.stringify([
            EDIT_COPY,
            STAT_COPY,
            TAB_LABELS,
            TAB_HEADINGS,
            slugConfirmDialog('a', 'b'),
            headerLead('/r/x', 'Org'),
            TOKEN_COPY,
        ]);

        expect(words).not.toMatch(/Gruppe/);
    });
});

describe('TOKEN_COPY', () => {
    it('names the token table’s columns as the portal does, plus the expiry', () => {
        expect([TOKEN_COPY.name, TOKEN_COPY.ability, TOKEN_COPY.lastUsed, TOKEN_COPY.expires]).toEqual([
            'Name',
            'Recht',
            'Zuletzt genutzt',
            'Läuft ab',
        ]);
    });

    it('keeps today’s empty sentence and says „nie“ for a token never used', () => {
        expect(TOKEN_COPY.empty).toBe('Noch keine Tokens erstellt.');
        expect(TOKEN_COPY.never).toBe('nie');
    });

    it('keeps today’s form words', () => {
        expect([TOKEN_COPY.namePlaceholder, TOKEN_COPY.create, TOKEN_COPY.revoke]).toEqual(['ci-token', 'Token erstellen', 'Token widerrufen']);
    });

    it('says a refused revocation in the dialog', () => {
        expect(TOKEN_COPY.revokeFailed).toBe('Der Token konnte nicht widerrufen werden.');
    });
});

describe('tokenExpiryLabel', () => {
    it('writes an expiry day the German way', () => {
        expect(tokenExpiryLabel('2027-03-14')).toBe('14.03.2027');
    });

    it('says „nie“ for a token without an expiry', () => {
        expect(tokenExpiryLabel(null)).toBe('nie');
    });
});
