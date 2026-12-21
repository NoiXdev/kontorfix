import { describe, expect, it } from 'vitest';
import { webhookEventOptions } from './webhookForm';
import {
    AUDIT_COPY,
    auditCountLabel,
    auditWebhookOptions,
    deleteIncomingDialog,
    deleteWebhookDialog,
    deliveryAnchor,
    deliveryTone,
    endpointCountLabel,
    filterAudit,
    FORM_COPY,
    INCOMING_COPY,
    INCOMING_FORM_COPY,
    incomingProviderLabel,
    legacyStatus,
    OUTGOING_COPY,
    PAGE_COPY,
    PING_SETTLE_MS,
    pingSettled,
    REDELIVER_DISABLED,
    REDELIVER_FAILED,
    redeliverDialog,
    regenerateDialog,
    REMOVE_SECRET,
    retiredEventsNote,
    REVEAL_COPY,
    secretPlaceholder,
    SIGNATURE_HINT,
    WEBHOOK_TABS,
    webhookCountLabel,
    webhookEventLabel,
    webhookTargetNote,
} from './webhooks';

describe('webhookEventLabel', () => {
    it('names a known event in German', () => {
        expect(webhookEventLabel('sync.failed')).toBe('Sync fehlgeschlagen');
        expect(webhookEventLabel('version.released')).toBe('Version veröffentlicht');
    });

    it('still names the retired version.released for webhooks that store it', () => {
        // Never dispatched, so no longer offered — but a stored row must not show a raw key.
        expect(webhookEventOptions.map((o) => o.value)).toEqual(['package.synced', 'sync.failed']);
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

describe('audit copy', () => {
    it('holds the words of the mockup', () => {
        expect(AUDIT_COPY.heading).toBe('Audit');
        expect(AUDIT_COPY.webhookFilter).toBe('Webhook');
        expect(AUDIT_COPY.statusFilter).toBe('Status');
        expect(AUDIT_COPY.all).toBe('Alle');
        expect(AUDIT_COPY.ok).toBe('Erfolgreich');
        expect(AUDIT_COPY.failed).toBe('Fehlgeschlagen');
        expect(AUDIT_COPY.reset).toBe('Zurücksetzen');
        expect(AUDIT_COPY.emptyIncoming).toBe('Noch keine eingehenden Ereignisse.');
        expect(AUDIT_COPY.emptyOutgoing).toBe('Noch keine ausgehenden Zustellungen.');
        expect(AUDIT_COPY.filteredEmpty).toBe('Keine Treffer für diese Filter.');
        expect(AUDIT_COPY.signatureValid).toBe('Signatur gültig');
        expect(AUDIT_COPY.signatureInvalid).toBe('Signatur ungültig');
        expect(AUDIT_COPY.payload).toBe('Nutzlast');
        expect(AUDIT_COPY.redeliver).toBe('Erneut zustellen');
        expect(AUDIT_COPY.redeliverHint).toBe('Sendet dieselbe Nutzlast noch einmal an die aktuelle URL.');
    });

    it('counts the loaded entries in the headings', () => {
        expect(AUDIT_COPY.incomingHeading(50)).toBe('Eingehend (letzte 50)');
        expect(AUDIT_COPY.outgoingHeading(3)).toBe('Ausgehend (letzte 3)');
    });

    it('words the attempt and the sender', () => {
        expect(AUDIT_COPY.attemptLabel(3)).toBe('Versuch 3');
        expect(AUDIT_COPY.senderIp('203.0.113.47')).toBe('Absender-IP 203.0.113.47');
    });
});

describe('auditWebhookOptions', () => {
    it('lists „Alle“ first, then incoming by name, then outgoing by URL', () => {
        expect(
            auditWebhookOptions(
                [{ id: 'i1', name: 'GitLab lager' }],
                [
                    { id: 'o1', url: 'https://a.example/hooks/••••' },
                    { id: 'o2', url: 'https://b.example/hook' },
                ],
            ),
        ).toEqual([
            { value: 'all', label: 'Alle' },
            { value: 'in:i1', label: 'GitLab lager' },
            { value: 'out:o1', label: 'https://a.example/hooks/••••' },
            { value: 'out:o2', label: 'https://b.example/hook' },
        ]);
    });

    it('is just „Alle“ with no webhooks', () => {
        expect(auditWebhookOptions([], [])).toEqual([{ value: 'all', label: 'Alle' }]);
    });
});

describe('filterAudit', () => {
    const audit = {
        incoming: [
            { id: 'a', incoming_webhook_id: 'i1', signature_valid: true },
            { id: 'b', incoming_webhook_id: 'i1', signature_valid: false },
            { id: 'c', incoming_webhook_id: null, signature_valid: false },
            { id: 'd', incoming_webhook_id: 'i2', signature_valid: true },
        ],
        outgoing: [
            { id: 'x', webhook_id: 'o1', success: true },
            { id: 'y', webhook_id: 'o1', success: false },
            { id: 'z', webhook_id: 'o2', success: false },
        ],
    };
    const ids = (rows: { id: string }[]) => rows.map((r) => r.id);

    it('keeps everything with no filter', () => {
        const r = filterAudit(audit, { webhook: 'all', status: 'all' });
        expect(ids(r.incoming)).toEqual(['a', 'b', 'c', 'd']);
        expect(ids(r.outgoing)).toEqual(['x', 'y', 'z']);
        expect(r.shown).toBe(7);
        expect(r.total).toBe(7);
    });

    it('filters by an incoming webhook and hides the outgoing list', () => {
        const r = filterAudit(audit, { webhook: 'in:i1', status: 'all' });
        expect(ids(r.incoming)).toEqual(['a', 'b']);
        expect(r.outgoing).toEqual([]);
        expect(r.shown).toBe(2);
        expect(r.total).toBe(7);
    });

    it('filters by an outgoing webhook and hides the incoming list', () => {
        const r = filterAudit(audit, { webhook: 'out:o1', status: 'all' });
        expect(r.incoming).toEqual([]);
        expect(ids(r.outgoing)).toEqual(['x', 'y']);
    });

    it('filters by status: signature_valid and success are „ok“', () => {
        const ok = filterAudit(audit, { webhook: 'all', status: 'ok' });
        expect(ids(ok.incoming)).toEqual(['a', 'd']);
        expect(ids(ok.outgoing)).toEqual(['x']);
        const failed = filterAudit(audit, { webhook: 'all', status: 'failed' });
        expect(ids(failed.incoming)).toEqual(['b', 'c']);
        expect(ids(failed.outgoing)).toEqual(['y', 'z']);
    });

    it('combines both filters', () => {
        const r = filterAudit(audit, { webhook: 'out:o1', status: 'failed' });
        expect(r.incoming).toEqual([]);
        expect(ids(r.outgoing)).toEqual(['y']);
        expect(r.shown).toBe(1);
    });

    it('matches nothing for an unknown webhook', () => {
        const r = filterAudit(audit, { webhook: 'in:gone', status: 'all' });
        expect(r.shown).toBe(0);
        expect(r.total).toBe(7);
    });
});

describe('auditCountLabel', () => {
    it('says „x von y“ while filtered', () => {
        expect(auditCountLabel(4, 14, true)).toBe('4 von 14');
    });

    it('counts the entries when not filtered', () => {
        expect(auditCountLabel(14, 14, false)).toBe('14 Einträge');
        expect(auditCountLabel(1, 1, false)).toBe('1 Eintrag');
    });
});

describe('redeliverDialog', () => {
    it('asks with the URL as subject and the event, first time and consequence as description', () => {
        const d = redeliverDialog({ url: 'https://chat.kadenz.example/hooks/••••', event: 'sync.failed', firstAt: '17.12.2026, 08:41' });
        expect(d.title).toBe('Zustellung erneut senden?');
        expect(d.subject).toBe('https://chat.kadenz.example/hooks/••••');
        expect(d.description).toBe(
            'Sync fehlgeschlagen · zuerst am 17.12.2026, 08:41. Die gespeicherte Nutzlast geht noch einmal an die aktuelle URL des Webhooks, mit bis zu drei Versuchen. Das Ergebnis erscheint als neuer Eintrag im Audit.',
        );
        expect(d.confirmLabel).toBe('Erneut zustellen');
        expect(d.cancelLabel).toBe('Abbrechen');
    });

    it('holds the server refusals', () => {
        expect(REDELIVER_DISABLED).toBe('Der Webhook ist ausgeschaltet. Schalten Sie ihn unter „Ausgehend“ ein und versuchen Sie es erneut.');
        expect(REDELIVER_FAILED).toBe('Die Zustellung konnte nicht eingereiht werden.');
    });
});

describe('webhook form copy', () => {
    it('words the target note for a chosen scope and for "Alle Organisationen"', () => {
        expect(webhookTargetNote({ name: 'kontorfix Betrieb', from_scope: true })).toBe(
            'Wird in kontorfix Betrieb angelegt, der oben gewählten Organisation. Er erhält die Ereignisse aller Organisationen dieser Instanz.',
        );
        expect(webhookTargetNote({ name: 'kontorfix Betrieb', from_scope: false })).toBe(
            'Wird in kontorfix Betrieb angelegt, Ihrer eigenen Organisation, weil oben „Alle Organisationen“ gewählt ist. Er erhält die Ereignisse aller Organisationen dieser Instanz.',
        );
    });

    it('says whether a secret is stored', () => {
        expect(secretPlaceholder(true)).toBe('Ein Secret ist gespeichert.');
        expect(secretPlaceholder(false)).toBe('Kein Secret gespeichert.');
    });

    it('words the secret removal (V69)', () => {
        expect(REMOVE_SECRET.label).toBe('Gespeichertes Secret entfernen');
        expect(REMOVE_SECRET.hint).toBe('Zustellungen gehen danach ohne Signatur hinaus.');
    });

    it('joins the signature hint to the mockup sentence', () => {
        expect(`${SIGNATURE_HINT.before}${SIGNATURE_HINT.code}${SIGNATURE_HINT.after}`).toBe(
            'Mit Secret trägt jede Zustellung eine Signatur im Header X-Kontorfix-Signature.',
        );
    });

    it('keeps the mockup titles and labels', () => {
        expect(FORM_COPY.createTitle).toBe('Webhook hinzufügen');
        expect(FORM_COPY.editTitle).toBe('Webhook bearbeiten');
        expect(FORM_COPY.secretCreate).toBe('Secret (optional)');
        expect(FORM_COPY.secretEdit).toBe('Secret (leer lassen = unverändert)');
        expect(INCOMING_FORM_COPY.title).toBe('Eingehenden Endpunkt anlegen');
        expect(INCOMING_FORM_COPY.note).toBe(
            'Nach dem Anlegen werden URL und Secret einmalig angezeigt — tragen Sie beides im Git-Host als Webhook ein.',
        );
    });
});

describe('retiredEventsNote', () => {
    it('says nothing when no stored event was retired', () => {
        expect(retiredEventsNote([])).toBeNull();
    });

    it('names a retired event by its label and says it is dropped on save', () => {
        expect(retiredEventsNote(['version.released'])).toBe(
            'Dieser Webhook abonniert „Version veröffentlicht“. Das Event wird nicht mehr versendet und beim Speichern entfernt. Wählen Sie ein anderes Event.',
        );
    });
});
