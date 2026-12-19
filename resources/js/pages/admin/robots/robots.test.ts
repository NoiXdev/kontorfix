import { describe, expect, it } from 'vitest';
import {
    clearKeyDraft,
    DELETE_ROBOT_FAILED,
    deleteRobotDialog,
    INDEX_COPY,
    keyDraftKey,
    keyExpiryNote,
    KEYS_COPY,
    readKeyDraft,
    REVEAL_COPY,
    REVOKE_KEY_FAILED,
    revokeKeyDialog,
    robotCountLabel,
    writeKeyDraft,
} from './robots';

/** The part of `Storage` the draft helpers use, in memory (vitest runs without a DOM). */
function memoryStorage(): Storage {
    const items = new Map<string, string>();
    return {
        get length() {
            return items.size;
        },
        clear: () => items.clear(),
        getItem: (key: string) => items.get(key) ?? null,
        key: (index: number) => [...items.keys()][index] ?? null,
        removeItem: (key: string) => void items.delete(key),
        setItem: (key: string, value: string) => void items.set(key, value),
    };
}

describe('keyExpiryNote', () => {
    it('says nothing without a ceiling', () => {
        expect(keyExpiryNote(0, '2026-12-18')).toBeNull();
    });

    it('names the ceiling and the day the key runs out', () => {
        expect(keyExpiryNote(90, '2026-12-18')).toBe('Der Key läuft nach 90 Tagen ab, am 18.03.2027. Das ist die Höchstdauer dieser Instanz.');
    });

    it('counts from the server day across a month and year end', () => {
        expect(keyExpiryNote(30, '2026-12-19')).toBe('Der Key läuft nach 30 Tagen ab, am 18.01.2027. Das ist die Höchstdauer dieser Instanz.');
    });

    it('counts calendar days in UTC, so a DST change in the browser zone shifts nothing', () => {
        // 29.03.2026 is the spring-forward day in Europe; local-time arithmetic can land on the
        // previous day near midnight, UTC arithmetic cannot.
        expect(keyExpiryNote(2, '2026-03-28')).toBe('Der Key läuft nach 2 Tagen ab, am 30.03.2026. Das ist die Höchstdauer dieser Instanz.');
    });
});

describe('REVEAL_COPY', () => {
    it('names the owner in the title', () => {
        expect(REVEAL_COPY.title('ci-runner-kadenz')).toBe('Neuer API-Key für ci-runner-kadenz erstellt');
    });

    it('states the expiry and the ceiling', () => {
        expect(REVEAL_COPY.expiryDetail('2027-03-18', 90)).toBe('Läuft am 18.03.2027 ab. Diese Instanz erlaubt Keys höchstens 90 Tage.');
    });

    it('has no expiry line for a key without one', () => {
        expect(REVEAL_COPY.expiryDetail(null, 0)).toBeNull();
    });
});

describe('revokeKeyDialog', () => {
    it('names the key, its robot, its right and its last use', () => {
        expect(revokeKeyDialog({ key: 'deploy-key', robot: 'ci-runner-kadenz', permission: 'write', lastUsed: '18.12.2026, 09:12' })).toEqual({
            title: 'API-Key wirklich widerrufen?',
            subject: 'deploy-key',
            description:
                'ci-runner-kadenz · Schreiben · zuletzt 18.12.2026, 09:12. Er funktioniert danach sofort nicht mehr. Der Key bleibt als „widerrufen“ in der Liste.',
            confirmLabel: 'Widerrufen',
            cancelLabel: 'Abbrechen',
        });
    });

    it('says a key that was never used', () => {
        expect(revokeKeyDialog({ key: 'build-read', robot: 'ci-runner-kadenz', permission: 'read', lastUsed: null }).description).toBe(
            'ci-runner-kadenz · Lesen · nie genutzt. Er funktioniert danach sofort nicht mehr. Der Key bleibt als „widerrufen“ in der Liste.',
        );
    });

    it('has a failure sentence', () => {
        expect(REVOKE_KEY_FAILED).toBe('Der API-Key konnte nicht widerrufen werden.');
    });
});

describe('deleteRobotDialog', () => {
    const base = { name: 'ci-runner-kadenz', role: 'member', organization: 'Kadenz GmbH' };

    it('says a robot without live keys has none', () => {
        expect(deleteRobotDialog({ ...base, activeKeys: 0 })).toEqual({
            title: 'Robot wirklich löschen?',
            subject: 'ci-runner-kadenz',
            description: 'Member · Kadenz GmbH. Er hat keine aktiven API-Keys.',
            confirmLabel: 'Löschen',
            cancelLabel: 'Abbrechen',
        });
    });

    it('says its one live key stops working', () => {
        expect(deleteRobotDialog({ ...base, activeKeys: 1 }).description).toBe(
            'Member · Kadenz GmbH. Sein aktiver API-Key funktioniert danach nicht mehr. Abläufe, die ihn nutzen, schlagen fehl.',
        );
    });

    it('counts its live keys', () => {
        expect(deleteRobotDialog({ ...base, activeKeys: 2 }).description).toBe(
            'Member · Kadenz GmbH. Seine 2 aktiven API-Keys funktionieren danach nicht mehr. Abläufe, die sie nutzen, schlagen fehl.',
        );
    });

    it('shows a dash without an organization', () => {
        expect(deleteRobotDialog({ ...base, role: 'admin', organization: null, activeKeys: 0 }).description).toBe(
            'Admin · —. Er hat keine aktiven API-Keys.',
        );
    });

    it('has a failure sentence', () => {
        expect(DELETE_ROBOT_FAILED).toBe('Der Robot konnte nicht gelöscht werden.');
    });
});

describe('key draft', () => {
    it('is stored under the robot', () => {
        expect(keyDraftKey('9d3c')).toBe('kontorfix.robot-key-draft.9d3c');
    });

    it('round-trips the typed name and right', () => {
        const storage = memoryStorage();
        writeKeyDraft(storage, '9d3c', { name: 'deploy-key', permission: 'write' });

        expect(readKeyDraft(storage, '9d3c')).toEqual({ name: 'deploy-key', permission: 'write' });
        expect(readKeyDraft(storage, 'other')).toBeNull();
    });

    it('is gone once cleared', () => {
        const storage = memoryStorage();
        writeKeyDraft(storage, '9d3c', { name: 'deploy-key', permission: 'read' });
        clearKeyDraft(storage, '9d3c');

        expect(readKeyDraft(storage, '9d3c')).toBeNull();
    });

    it('reads bad JSON or a foreign shape as none', () => {
        const storage = memoryStorage();
        storage.setItem(keyDraftKey('9d3c'), '{not json');
        expect(readKeyDraft(storage, '9d3c')).toBeNull();

        storage.setItem(keyDraftKey('9d3c'), JSON.stringify({ name: 'x', permission: 'admin' }));
        expect(readKeyDraft(storage, '9d3c')).toBeNull();

        storage.setItem(keyDraftKey('9d3c'), 'null');
        expect(readKeyDraft(storage, '9d3c')).toBeNull();
    });
});

describe('key draft with blocked storage', () => {
    function throwingStorage(): Storage {
        const fail = () => {
            throw new DOMException('blocked', 'SecurityError');
        };
        return { length: 0, clear: fail, getItem: fail, key: fail, removeItem: fail, setItem: fail };
    }

    it('degrades to no draft instead of throwing', () => {
        const storage = throwingStorage();

        expect(() => writeKeyDraft(storage, '9d3c', { name: 'deploy-key', permission: 'read' })).not.toThrow();
        expect(readKeyDraft(storage, '9d3c')).toBeNull();
        expect(() => clearKeyDraft(storage, '9d3c')).not.toThrow();
    });
});

describe('robotCountLabel', () => {
    it('counts all robots', () => {
        expect(robotCountLabel(3, 3)).toBe('3 Robots');
        expect(robotCountLabel(1, 1)).toBe('1 Robot');
        expect(robotCountLabel(0, 0)).toBe('0 Robots');
    });

    it('says how many match', () => {
        expect(robotCountLabel(1, 3)).toBe('1 von 3');
    });
});

describe('INDEX_COPY and KEYS_COPY', () => {
    it('counts the live keys', () => {
        expect(INDEX_COPY.activeKeys(2)).toBe('2 aktiv');
        expect(INDEX_COPY.activeKeys(0)).toBe('0 aktiv');
    });

    it('names the robot in the row controls', () => {
        expect(INDEX_COPY.keysToggleLabel('release-bot')).toBe('API-Keys von release-bot');
        expect(INDEX_COPY.deleteLabel('release-bot')).toBe('Robot release-bot löschen');
        // Label in name: the visible „Key ausstellen“ comes first, the sr-only suffix names the row.
        expect(INDEX_COPY.issueKey + INDEX_COPY.issueKeyFor('release-bot')).toBe('Key ausstellen für release-bot');
        expect(KEYS_COPY.revokeKeyLabel('deploy-key')).toBe('Key deploy-key widerrufen');
    });

    it('dates a revoke', () => {
        expect(KEYS_COPY.revokedOn('2026-12-02')).toBe('widerrufen am 02.12.2026');
    });
});
