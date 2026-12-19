/**
 * RegistrySetup's two pieces of logic that are not markup.
 *
 * Extracted because these are the lines where a mistake reaches the CONSOLE and not only
 * the portal: the console renders this component without either prop, and reading a default
 * wrong there would hide the token form — or the publish ability — from every admin on
 * every registry page.
 */

/**
 * Whether the component may offer minting.
 *
 * `!== false` rather than `?? true`, and the distinction is the whole point: the prop is
 * optional, the console omits it entirely, and an omitted prop arrives as `undefined`. Only
 * an explicit `false` — which is what the portal passes for an account that may not mint —
 * turns the offer off.
 */
export function offersMinting(mayMint?: boolean): boolean {
    return mayMint !== false;
}

/**
 * Whether the component may offer the publish ability.
 *
 * The same optional-prop contract as offersMinting(), for the same reason and with the same
 * default. This form posts to the same route as the one on the portal's tokens tab, and
 * RegistryTokenPolicy::create() refuses Publish to a plain member — so offering it here
 * unconditionally was the shown-and-then-refused shape one file over from the one this task
 * removed, for the larger population: every member on the Einrichtung tab, refused at 403.
 */
export function offersPublishing(mayPublish?: boolean): boolean {
    return mayPublish !== false;
}

/**
 * Which setup steps to render, given the ecosystems the organization MAY serve
 * (`RegistryTypeService::effectiveFor()`, sent as the `types` prop).
 *
 * THERE IS NO FALLBACK HERE, and that absence is the point. The component used to read
 * `types.length ? types : ['composer', 'npm', 'python']`, written while the prop meant "the
 * types of the packages present" — where an empty list was merely a young registry. The
 * prop now means "the types this organization is PERMITTED to serve", and an empty list is
 * a definite answer: nothing. Substituting three ecosystems for it printed Composer,
 * auth.json, npm, pip and twine instructions for a registry whose every endpoint answers
 * 404 through EnsureRegistryTypeEnabled — the same defect as offering a Docker snippet
 * against a switched-off OCI endpoint, which RegistrySetupTest already pins on the server
 * side. An organization with `enabled_registry_types = []` is a state the console accepts
 * and stores, so this is reachable, not theoretical.
 *
 * Generic over the step shape so the step table itself can stay in the component next to
 * the markup that renders it; all this function owns is the selection rule.
 */
export function stepsForEcosystems<T extends { eco: string }>(steps: readonly T[], types: readonly string[]): T[] {
    return steps.filter((step) => types.includes(step.eco));
}

/**
 * What the Einrichtung tab says when the selection above comes back empty: the honest
 * answer, in place of instructions that would not work.
 *
 * One string for both audiences, unlike dockerDomainNote() — that one splits because its
 * operator half names Registry → Domains, a console page a portal account gets 403 from.
 * This sentence names no page at all, so there is nothing for a customer to be sent to in
 * vain and nothing an operator would be told twice.
 */
export function noEcosystemMessage(): string {
    return (
        'Für diese Registry ist derzeit kein Paket-Typ freigeschaltet. Einrichtungs-Schritte finden Sie hier, ' +
        'sobald mindestens ein Typ freigegeben ist — bis dahin beantwortet die Registry jede Client-Anfrage mit 404.'
    );
}

/**
 * The sentence under the token chooser, shown only beside the „Token erstellen“ button it
 * ends by recommending. Moved out of the template unchanged so it is tested.
 */
export function tokenReuseHint(): string {
    return (
        'Aus Sicherheitsgründen wird ein Token nur einmal im Klartext angezeigt. Vorhandene Tokens lassen sich daher nicht ' +
        'erneut einsetzen — erstellen Sie ein neues, um es direkt in die Snippets zu übernehmen.'
    );
}

/**
 * The token chooser's value for „Platzhalter (<token>)“.
 *
 * The chooser is a brix `Select`, whose engine reserves `''` for "nothing chosen" and draws no
 * option for it, so the placeholder needs a value of its own. The component keeps holding `''`
 * for "no token" (`activeToken`), which is what the `<token>` substitution reads; these three
 * functions translate between the two at the chooser's edge and nowhere else.
 */
export const PLACEHOLDER_CHOICE = 'placeholder';

const EXISTING_PREFIX = 'existing:';

/** The chooser's value for the active token: the token itself, or the placeholder's. */
export function tokenChoice(activeToken: string): string {
    return activeToken === '' ? PLACEHOLDER_CHOICE : activeToken;
}

/**
 * The active token a chooser value stands for: '' for the placeholder and for an existing
 * token, whose value the server never sends again (those items are disabled, so this is a
 * guard, not a path a person can take).
 */
export function tokenFromChoice(choice: string): string {
    return choice === PLACEHOLDER_CHOICE || choice.startsWith(EXISTING_PREFIX) ? '' : choice;
}

/** A value for an existing token's item: unique per token, never a usable token. */
export function existingTokenChoice(id: string): string {
    return `${EXISTING_PREFIX}${id}`;
}

/** The copy button's name for one setup step, so each button on the page is told apart. */
export function copyStepLabel(title: string): string {
    return `${title} kopieren`;
}

/**
 * The query key that brings RegistrySetup back with its create form open after the password
 * confirmation (G9-9), as robots' `?key=` does for its dialog. The component strips it once read.
 */
export const CREATE_FLAG = 'create';

/**
 * The return path for a stale opener: the current page with `create=1` set. The page's other
 * query keys stay in order (`?tab=tokens` comes back as that tab) and an existing flag is
 * overwritten in place. Always a same-origin path, so `ConfirmReturn` judges it as any other.
 */
export function withCreateFlag(pathname: string, search: string): string {
    const params = new URLSearchParams(search);
    params.set(CREATE_FLAG, '1');
    return `${pathname}?${params.toString()}`;
}
