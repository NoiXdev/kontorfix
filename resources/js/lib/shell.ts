import { inject, type InjectionKey } from 'vue';

export type ShellKind = 'console' | 'customer';

// Anyone with console access (organization admin/maintainer, or the global super-admin) gets the
// console shell. Everyone else, and a page with no capabilities at all, gets the customer shell.
export function chooseShell(can: { console: boolean; super: boolean } | undefined): ShellKind {
    return can?.console ? 'console' : 'customer';
}

export const SHELL_KEY: InjectionKey<ShellKind> = Symbol('shell');

export function useShell(): ShellKind {
    return inject(SHELL_KEY, 'customer');
}
