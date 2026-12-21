# Syncing private Git repositories (GitHub & co.)

A package in **Git-Mirror** mode gets its versions from the tags of a Git repository.
That is the only mode for Composer and one of the modes for Python
(`PackageSourceMode::allowedFor()`); npm and Docker packages are never Git-sourced. For a
**private** repository the clone needs a token. Kontorfix sends it as an HTTPS
`Authorization` header, bound to the repository's host, at probe and sync time.

## 1. Create a token

### GitHub (recommended: fine-grained PAT)

1. GitHub → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. **Resource owner**: the user/org that owns the repo.
3. **Repository access**: *Only select repositories* → pick the repo(s) you want to sync.
4. **Permissions → Repository permissions → Contents**: **Read-only**.
5. Generate and copy the token (`github_pat_…`). It is shown only once.

A classic PAT with the `repo` scope also works, but grants far more than needed —
prefer the fine-grained token scoped to *Contents: Read-only*.

### GitLab / Bitbucket / other hosts

Any host that accepts HTTP Basic auth with the token as the password works:
- **GitLab**: a project *Deploy token* or a PAT with `read_repository`.
- **Bitbucket**: an *App password* with *Repositories: Read*.

The Basic-auth username follows the provider (`GitProvider::basicUsername()`):
`x-access-token` for GitHub, `oauth2` for GitLab, `x-token-auth` for Bitbucket and `git`
for *Generisch (HTTPS)*. A stored Git token may override it (*Benutzername*); a deploy
token on GitLab, for example, needs its own username there.

## 2. Store the token — as a Git token or inline

- **Git token (recommended)**: admin console → **Git-Tokens** → *Token hinterlegen*.
  Fields: *Name*, *Organisation* (when you administer more than one), *Provider*
  (GitHub / GitLab / Bitbucket / Generisch (HTTPS)), *Host*, optional *Benutzername*, and
  *Token*. *Host* defaults to the provider's own (`github.com`, `gitlab.com`,
  `bitbucket.org`) and is required for *Generisch*; name a self-hosted GitLab or GitHub
  Enterprise there, with a port if the server uses a non-default one. The token is sent to
  that host only (see section 4).
  A Git token belongs to its organization and can be assigned to any number of that
  organization's packages. The operator can also release one of its own tokens to other
  organizations (*Für alle Organisationen freigeben*, or *Freigegeben für* named
  organizations); they see it read-only and may assign it to their packages. Withdrawing
  the release ends it at the next sync: the package's sync fails with a message saying the
  token is no longer released for the organization.
  *Testen* on a row checks the token against a repository URL you enter (HTTPS only, and
  on the token's host — anything else is refused before the request is sent).
- **Inline token (one-off)**: paste the token into the package form's *Token einfügen*
  field. It is stored on the package, sent with the GitHub username convention
  (`x-access-token`), and bound to the repository host it was entered for.

An assigned Git token always takes precedence over an inline token.

## 3. Add the package

Admin console → **Pakete → Paket hinzufügen**:

1. **Typ**: `composer`, or `python` with **Quelle** *Git-Mirror*.
2. **Repository-URL**: the **HTTPS** clone URL, e.g.
   `https://github.com/acme/private.git`. Tokens only apply to `https://`; for an
   `ssh://` URL the server needs a deploy key instead. Scheme-less forms such as
   `git@github.com:acme/private.git` are refused.
3. Switch on **Privates Repository (Token nötig)**, then pick a Git token under
   **Gespeicherter Token** (the list shows your organization's tokens and those released
   to it), or leave it on *Kein Token / öffentlich* and paste a token into
   **Token einfügen**.
4. Click **Prüfen**. Kontorfix runs `git ls-remote` with the token, lists the version
   tags and reads the manifest (`composer.json` / `pyproject.toml`) from the default
   branch to fill in the name. „Repository erreichbar." confirms access. *Anlegen* stays
   disabled until a probe succeeded.
5. Pick the registries and click **Anlegen**. The package is created and its first sync is
   queued.

To change the URL or the token later, use the package's **Quelle** tab: *Speichern & neu
synchronisieren* stores the change and syncs again. Switching *Privates Repository* off,
or picking a Git token, removes an inline token.

## 4. How it is stored and used

- Tokens are **encrypted at rest** and never returned to the browser or the API. Leaving
  the token field empty on edit keeps the stored one.
- At probe and sync time the token is passed to git as an `Authorization: Basic …` header
  through git's environment config (`GitAuth`), scoped to the repository's
  `scheme://host:port`. It is **not** written into the repository URL, the mirror's
  `.git/config` or the process arguments, and it is scrubbed from error output.
  A token written into the URL itself (`https://user:token@host/…`) is taken out of the
  URL the same way before git runs.
- git does not follow HTTP redirects (`http.followRedirects=false`), with or without a
  token. A repository URL that redirects (for example after a rename) has to be updated to
  the new address.
- To rotate: enter the new token on the Git token (edit, *Token*) or in the package's
  *Quelle* tab, then revoke the old one at the provider.

- A credential is **bound to one host** and its token is never sent anywhere else. For
  GitHub/GitLab/Bitbucket that host defaults to the provider's own; a self-hosted GitLab
  or GitHub Enterprise credential must name its host explicitly. Changing the host
  requires re-entering the token — only someone who already holds the secret may decide
  where it is sent.
- The binding is the whole **authority, port included**. `gitlab.corp` matches
  `https://gitlab.corp/…` and `https://gitlab.corp:443/…` but not `https://gitlab.corp:9999/…`,
  because the `Authorization` header git receives is scoped to `scheme://host:port` and a
  different port on the same machine is a different service. A git server on a non-default
  port is named with it: `gitlab.corp:8443`.

> **Upgrading:** if a package's repository URL carries an explicit non-default port, edit
> the credential to name that port and re-enter the token, or its syncs will refuse with
> *"Dieses Git-Token ist an … gebunden"*.

### Upgrading an instance that predates the host binding

The migration binds every existing credential to its provider's canonical host. It does
**not** derive a host from a package's repository URL: that URL was operator-supplied and
would let a maintainer nominate the host their organization's token gets sent to. Any
credential whose assigned packages point somewhere other than the canonical host — a
self-hosted GitLab or GHE, typically — is therefore left with an empty `host` column and
logged with a `Git credential left without a host binding` warning.

Such a credential is **unusable** until an operator names its host. `allowedHost()` returns
null for an empty column and `permits()` refuses everything, whatever the provider — it used
to fall back to the provider's canonical host, which quietly bound a self-hosted PAT to
`github.com` / `gitlab.com` / `bitbucket.org` and transmitted it there, where it is useless
but disclosed. Nothing entered through the console is affected: the form writes the provider
default into the column when the operator names no host, so an empty column is exactly the
set of rows the migration refused to decide for.

The fix is the same as before: edit the credential, name the real host in the *Host* field
(with a port if the server uses a non-default one, e.g. `gitlab.example:8443`), and re-enter
the token — the retarget guard asks for it because only someone who holds the secret may
decide where it is sent.

## Network policy for the repository host

Every probe and sync passes `GitUrlSafety` first:

- Only the schemes in `KONTORFIX_VCS_ALLOWED_SCHEMES` reach git (default `https,ssh`).
- The host must resolve to public addresses only. A git server on a private network, or
  one this container cannot resolve, is refused with „der Host konnte nicht als
  öffentliche Adresse bestätigt werden". Name it in `KONTORFIX_VCS_ALLOWED_HOSTS` (exact
  host or `*.suffix`, comma-separated) to exempt it from the address check; the scheme
  check still applies.

## Troubleshooting

*Prüfen* reports one of these:

- **„Zugriff verweigert — Repository privat? Für SSH einen Deploy-Key hinterlegen."**:
  no token, a wrong or expired one, or one without *Contents: Read* on that repo.
- **„Repository nicht gefunden."**: wrong URL, or a token that cannot see the repository
  (some hosts answer "not found" instead of "denied").
- **„Repository nicht erreichbar."**: DNS, network or timeout (30 s).
- **„Repository konnte nicht gelesen werden."**: any other git error. The detail is in the
  application log, not in the console.
- **„Dieses Git-Token ist an … gebunden"**: the URL's host (port included) is not the
  Git token's host. Fix the URL, or edit the Git token's *Host* and re-enter the token.
- **„… konnte nicht gelesen werden — ggf. fehlt der Zugriff"** after „Repository
  erreichbar.": the tags were listed but the manifest could not be read. Check the token's
  permissions or type the name yourself.

Later:

- **SSH URL**: tokens are ignored for `ssh://` remotes — use a deploy key on the host.
- **Sync shows "failed"** after previously working: the token likely expired or was
  revoked — rotate it (step above). If a Git token was released by the operator and the
  release was withdrawn, the sync error says so; pick another token in the *Quelle* tab.
- **Changing the repository host with an inline token** is refused („Beim Wechsel des
  Repository-Hosts muss der gespeicherte Token neu gesetzt oder entfernt werden."): enter a
  token for the new host or switch *Privates Repository* off.
