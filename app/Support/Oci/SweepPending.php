<?php

namespace App\Support\Oci;

use App\Jobs\SweepOciStorage;
use Illuminate\Bus\UniqueLock;
use Illuminate\Support\Facades\Cache;

/**
 * Whether a storage sweep is queued or running right now.
 *
 * The source is the unique lock itself: ShouldBeUnique holds it from dispatch until the job
 * finishes, so no second flag (a column, a cache key) can disagree with it. The probe takes
 * the lock for an instant and gives it back at once; if it cannot be taken, a sweep holds it.
 */
final class SweepPending
{
    public function __invoke(): bool
    {
        $lock = Cache::lock(UniqueLock::getKey(new SweepOciStorage), 1);

        if ($lock->get()) {
            $lock->release();

            return false;
        }

        return true;
    }
}
