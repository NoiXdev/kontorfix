export type Role = 'member' | 'maintainer' | 'admin';

type Option<V extends string> = { value: V; label: string };

/** The roles in the order the mockups list them. */
export const ROLE_OPTIONS: readonly Option<Role>[] = [
    { value: 'member', label: 'Member' },
    { value: 'maintainer', label: 'Maintainer' },
    { value: 'admin', label: 'Admin' },
];

/** What an API key may do. */
export const API_KEY_PERMISSIONS: readonly Option<'read' | 'write'>[] = [
    { value: 'read', label: 'Lesen' },
    { value: 'write', label: 'Schreiben' },
];

function labelOf(options: readonly Option<string>[], value: string): string {
    return options.find((option) => option.value === value)?.label ?? value;
}

/** The role's label; a value this list does not know is shown as it is. */
export function roleLabel(value: string): string {
    return labelOf(ROLE_OPTIONS, value);
}

/** The permission's label; a value this list does not know is shown as it is. */
export function permissionLabel(value: string): string {
    return labelOf(API_KEY_PERMISSIONS, value);
}
