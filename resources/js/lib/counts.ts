/** `1` → `1 Paket`, `0` → `0 Pakete`, `14` → `14 Pakete`. */
export function packageCount(n: number): string {
    return `${n} ${n === 1 ? 'Paket' : 'Pakete'}`;
}
