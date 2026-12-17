import { describe, expect, it } from 'vitest';
import {
    deleteIncomingDialog,
    deleteWebhookDialog,
    deliveryAnchor,
    deliveryTone,
    endpointCountLabel,
    INCOMING_COPY,
    incomingProviderLabel,
    legacyStatus,
    OUTGOING_COPY,
    PAGE_COPY,
    PING_SETTLE_MS,
    pingSettled,
    regenerateDialog,
    REVEAL_COPY,
    WEBHOOK_TABS,
    webhookCountLabel,
    webhookEventLabel,
} from './webhooks';

describe('webhookEventLabel', () => {
    it('names a known event in German', () => {
        expect(webhookEventLabel('sync.failed')).toBe('Sync fehlgeschlagen');
        expect(webhookEventLabel('version.released')).toBe('Version veröffentlicht');
    });

    it('names the test ping „Test“', () => {
        expect(webhookEventLabel('ping')).toBe('Test');
    });

    it('keeps an unknown event as it came', () => {
        expect(webhookEventLabel('package.deleted')).toBe('package.deleted');
    });
});

describe('incomingProviderLabel', () => {
    it('names the provider as the form does', () => {
        expect(incomingProviderLabel('github')).toBe('GitHub');
        expect(incomingProviderLabel('bitbucket')).toBe('Bitbucket');
    });

    it('keeps an unknown provider as it came', () => {
        expect(incomingProviderLabel('forgejo')).toBe('forgejo');
    });
});

describe('page copy', () => {
    it('holds the tabs in their order, the first as the fallback', () => {
        expect(WEBHOOK_TABS).toEqual(['eingehend', 'ausgehend', 'audit']);
        expect(PAGE_COPY.tabs).toEqual({ eingehend: 'Eingehend', ausgehend: 'Ausgehend', audit: 'Audit' });
        expect(PAGE_COPY.title).toBe('Webhooks');
    });

    it('holds the reveal words of the mockup', () => {
        expect(REVEAL_COPY.title).toBe('Secret erstellt — nur jetzt sichtbar');
        expect(REVEAL_COPY.note).toBe('Das Secret wird nur einmal angezeigt. Bewahren Sie es sicher auf.');
    });

    it('names the row controls after their row', () => {
        expect(INCOMING_COPY.copyUrlLabel('GitHub – acme/tools')).toBe('URL von GitHub – acme/tools kopieren');
        expect(INCOMING_COPY.regenerateLabel('Gitea intern')).toBe('Secret für Gitea intern neu erzeugen');
        expect(INCOMING_COPY.activeLabel('Gitea intern')).toBe('Gitea intern aktiv');
        expect(INCOMING_COPY.legacyCopyLabel('GitLab')).toBe('GitLab-URL kopieren');
        expect(OUTGOING_COPY.menuLabel('https://a.example/••••')).toBe('Aktionen für https://a.example/••••');
        expect(OUTGOING_COPY.activeLabel('https://a.example/hook')).toBe('https://a.example/hook aktiv');
        expect(OUTGOING_COPY.openDeliveryLabel('Sync fehlgeschlagen', 'vor 2 Stunden')).toBe(
            'Zustellung Sync fehlgeschlagen vor 2 Stunden im Audit öffnen',
        );
        expect(OUTGOING_COPY.openDeliveryLabel('Test', null)).toBe('Zustellung Test im Audit öffnen');
    });
});

describe('legacyStatus', () => {
    it('says whether the global secret is set', () => {
        expect(legacyStatus(true)).toBe('Konfiguriert. Die neuen Endpunkte oben sind der empfohlene Weg.');
        expect(legacyStatus(false)).toBe('Kein globales Secret gesetzt. Die neuen Endpunkte oben sind der empfohlene Weg.');
    });
});

describe('count labels', () => {
    it('counts endpoints', () => {
        expect(endpointCountLabel(1, 1)).toBe('1 Endpunkt');
        expect(endpointCountLabel(3, 3)).toBe('3 Endpunkte');
        expect(endpointCountLabel(1, 3)).toBe('1 von 3');
    });

    it('counts webhooks', () => {
        expect(webhookCountLabel(1, 1)).toBe('1 Webhook');
        expect(webhookCountLabel(3, 3)).toBe('3 Webhooks');
        expect(webhookCountLabel(2, 3)).toBe('2 von 3');
    });
});

describe('regenerateDialog', () => {
    it('names the endpoint and when it last received', () => {
        expect(regenerateDialog({ name: 'GitHub – acme/tools', providerLabel: 'GitHub', lastReceived: 'vor 12 Minuten' })).toEqual({
            title: 'Neues Secret erzeugen?',
            subject: 'GitHub – acme/tools',
            description:
                'GitHub · zuletzt empfangen vor 12 Minuten. Das alte wird ungültig. Bis das neue Secret im Git-Host eingetragen ist, werden Pushes dieses Endpunkts abgelehnt.',
            confirmLabel: 'Neu erzeugen',
            cancelLabel: 'Abbrechen',
        });
    });

    it('says „noch nie empfangen“ without a receipt', () => {
        expect(regenerateDialog({ name: 'Gitea intern', providerLabel: 'Gitea', lastReceived: null }).description).toBe(
            'Gitea · noch nie empfangen. Das alte wird ungültig. Bis das neue Secret im Git-Host eingetragen ist, werden Pushes dieses Endpunkts abgelehnt.',
        );
    });
});

describe('deleteIncomingDialog', () => {
    it('names the endpoint and its provider', () => {
        expect(deleteIncomingDialog({ name: 'Gitea intern', providerLabel: 'Gitea' })).toEqual({
            title: 'Eingehenden Webhook wirklich löschen?',
            subject: 'Gitea intern',
            description: 'Gitea. Pushes an diesen Endpunkt werden danach abgelehnt.',
            confirmLabel: 'Löschen',
            cancelLabel: 'Abbrechen',
        });
    });
});

describe('deleteWebhookDialog', () => {
    it('names the redacted URL and its events', () => {
        expect(deleteWebhookDialog({ url: 'https://ci.acme.example/kontorfix/••••', events: ['package.synced', 'version.released'] })).toEqual({
            title: 'Webhook wirklich löschen?',
            subject: 'https://ci.acme.example/kontorfix/••••',
            description:
                'Paket synchronisiert, Version veröffentlicht. Das Ziel erhält danach keine Ereignisse mehr. Seine Zustellungen verschwinden auch aus dem Audit.',
            confirmLabel: 'Löschen',
            cancelLabel: 'Abbrechen',
        });
    });
});

describe('pingSettled', () => {
    const known = ['d1'];

    it('is false without a ping', () => {
        expect(pingSettled(known, [{ id: 'd2', event: 'sync.failed' }])).toBe(false);
    });

    it('is false for a ping that was there at the click', () => {
        expect(pingSettled(known, [{ id: 'd1', event: 'ping' }])).toBe(false);
    });

    it('is true for a new ping', () => {
        expect(
            pingSettled(known, [
                { id: 'd1', event: 'ping' },
                { id: 'd3', event: 'ping' },
            ]),
        ).toBe(true);
    });

    it('waits five seconds before its one reload', () => {
        expect(PING_SETTLE_MS).toBe(5000);
    });
});

describe('deliveryAnchor', () => {
    it('is the audit entry id', () => {
        expect(deliveryAnchor('9d2f')).toBe('zustellung-9d2f');
    });
});

describe('deliveryTone', () => {
    it('follows the server flag, then the code', () => {
        expect(deliveryTone({ success: true, status_code: 200 })).toBe('success');
        expect(deliveryTone({ success: false, status_code: 500 })).toBe('danger');
        expect(deliveryTone({ success: false, status_code: null })).toBe('neutral');
    });
});
