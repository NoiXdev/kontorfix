<?php

namespace App\Enums;

enum WebhookEvent: string
{
    case PackageSynced = 'package.synced';
    case SyncFailed = 'sync.failed';

    /**
     * Retired: nothing ever dispatched it. Versions are created in too many places with
     * different meanings (a git resync's updateOrCreate, several Python dists per version,
     * a re-pushed Docker tag, a mirror's first import of its whole history) for one
     * "released" event to fire cleanly, so it is no longer offered (see selectable()).
     * The case stays so webhook rows that already store it keep reading as before.
     */
    case VersionReleased = 'version.released';

    /**
     * The events a webhook can subscribe to — what the console form offers and the store
     * and update requests accept.
     *
     * @return list<self>
     */
    public static function selectable(): array
    {
        return [self::PackageSynced, self::SyncFailed];
    }

    /**
     * Drops what can no longer be subscribed to from a stored event list, so a form never
     * posts back a value it does not show.
     *
     * @param  array<int, string>  $events
     * @return list<string>
     */
    public static function onlySelectable(array $events): array
    {
        $allowed = array_map(fn (self $e): string => $e->value, self::selectable());

        return array_values(array_filter($events, fn (string $e): bool => in_array($e, $allowed, true)));
    }
}
