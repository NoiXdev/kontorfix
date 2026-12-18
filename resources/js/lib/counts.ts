/** `1` → `1 Paket`, `0` → `0 Pakete`, `14` → `14 Pakete`. */
export function packageCount(n: number): string {
    return `${n} ${n === 1 ? 'Paket' : 'Pakete'}`;
}

/** `1, 'Registry', 'Registries'` → `1 Registry`; `0` and `3` → `0 Registries`, `3 Registries`. */
export function countLabel(n: number, one: string, many: string): string {
    return `${n} ${n === 1 ? one : many}`;
}
