# Adopt brix 1.4.0

Status: approved by the owner in chat, 2026-12-20.

## Why

brix 1.4.0 ships every kontorfix ask from groups 9 and 10 that was filed (CopyField `wrap`, StatusDot
`bare`/`decorative`, Button `warning`, DatePicker limit wording, Tabs scroll-into-view). kontorfix
carries workarounds for the first three and a ruled-out mockup detail for the fourth. This change
moves to 1.4.0 and replaces the workarounds with the real props.

## Goals

- U1. `@noix-dev/brix-core`, `@noix-dev/brix-tokens` and `@noix-dev/brix-vue` at `^1.4.0`, together.
- U2. The kontorfix theme passes the 1.4.0 contract. 1.4.0 enforces two new pairs the theme misses
  (month navigator chevron, recipient-field invalid chip; kontorfix uses neither). Owner decision:
  move the tokens minimally rather than exempt the pairs:
  - light `--primary` `#9c542b` → `#97512a`, and `--sidebar-primary` with it (it mirrors `--primary`);
  - dark `--destructive` `#d4635b` → `#d8736b`, and dark `--progress-low` with it (it mirrors it).
  The brand-value pins in `kontorfixTheme.test.ts` and the theme's header comment follow.
- U3. TwoFactor setup key: `<CopyField wrap>`. The six `[&_[data-slot=…]]` utilities and the W1
  comment go.
- U4. Status dots: every hand-built dot (`span aria-hidden … rounded-full bg-*`) becomes
  `<StatusDot decorative :tone>`; every zero-width-space `state` workaround goes.
  - Dashboard: failed-packages header dot (danger/success), failed row dot (danger), recent row dot
    by sync status: synced `success`, syncing `info`, pending `neutral` (owner: brix's hollow ring),
    failed `danger`, unknown `neutral`.
  - Admin status page: check row dot, `success` / `danger`.
  - Upstreams index „Aktiv“ column: decorative dot plus the plain word (Ja/Nein), `success`/`neutral`.
  - Sweeper running notice: decorative `warning` dot plus the title text.
  - The webhooks „delivering“ StatusDot is a real labelled dot and stays.
  - brix's default dot size (7px) replaces the hand-built 8px; no `size` override.
- U5. Risky-changes dialog confirm („Trotzdem speichern“): `variant="warning"`.
- U6. Walk-verified, no code: DatePicker names the broken limit for an API key expiry past the
  ceiling; the settings and portal tab bars scroll the active tab into view at phone width.

## Non-goals

- SaveBar focus on a 0-height root and SettingsRow `for` on group controls: not in 1.4.0. They become
  brix issues after this change.
- No other 1.4.0 features (DescriptionList wrap, move buttons, tree nav): kontorfix has no site.

## Anti-goals

- A dot that changes the accessible name of the row, heading or link it sits in.
- A theme made green by exempting enforced pairs.
