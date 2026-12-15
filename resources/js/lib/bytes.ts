const UNITS = ['B', 'KiB', 'MiB', 'GiB', 'TiB'] as const;

/** A byte count in IEC units, one decimal with a comma above bytes; `—` when there is none. */
export function formatBytes(bytes: number | null | undefined): string {
    if (bytes === null || bytes === undefined) {
        return '—';
    }

    let value = bytes;
    let unit = 0;
    while (value >= 1024 && unit < UNITS.length - 1) {
        value /= 1024;
        unit++;
    }

    return unit === 0 ? `${value} B` : `${value.toFixed(1).replace('.', ',')} ${UNITS[unit]}`;
}
