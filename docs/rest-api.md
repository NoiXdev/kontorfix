# REST API & automation

Kontorfix ships a versioned, JSON REST API under `/api/v1` for automating everything
the operator GUI can do: managing packages, registries (groups), domains, upstreams,
registry tokens, webhooks, organizations, users and robots.

## OpenAPI schema

The API is documented with an OpenAPI 3 schema, generated from the code by
[Scramble](https://scramble.dedoc.co):

| Resource | URL | Notes |
| --- | --- | --- |
| Interactive docs | `GET /docs/api` | Browsable reference (rendered in the browser). |
| Raw OpenAPI JSON | `GET /docs/api.json` | Feed this to a client generator or Postman/Insomnia. |

Access to the docs routes is restricted to **super-admins** (the `viewApiDocs` gate: an
admin of the operator organization, or a user with the super-admin flag). In `local` the
docs are open for convenience.

Generate a typed client straight from the schema, e.g.:

```bash
# OpenAPI Generator (any language)
openapi-generator-cli generate \
  -i https://registry.example.com/docs/api.json \
  -g python \
  -o ./kontorfix-client
```

## Authentication

All `/api/v1` endpoints are **stateless** and authenticated with a personal **API key**
sent as a Bearer token:

```
Authorization: Bearer kfxapi_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

- API keys are issued to a user (typically a **robot** account — see the Robots admin
  page) and belong to that user's organization and role. The key inherits exactly the
  permissions of its owner, so the same operator/role gates as the GUI apply.
- Keys carry a **permission**: `read` keys may only call safe methods (`GET`/`HEAD`);
  `write` keys may also `POST`/`PUT`/`DELETE`. A write attempt with a read key returns
  `403`.
- Keys are shown **once** at creation. Store them securely; a lost key is regenerated,
  not recovered.

> Do not confuse API keys (`kfxapi_…`, for this management API) with **registry tokens**
> (`kfx_…`), which authenticate Composer/npm clients against the package registry
> itself. The API can create and revoke registry tokens, but you authenticate to the API
> with an API key.

### Issuing a key

- **In the GUI:** *Verwaltung → Robots* → create a robot → *Key ausstellen*.
- **Via the API** (super-admin only), for any user:
  `POST /api/v1/users/{user}/api-keys`.
- **For yourself:** `POST /api/v1/me/api-keys`.

`expires_at` (API keys and registry tokens) accepts `YYYY-MM-DD` (valid until the end of that day,
server time zone, earliest tomorrow) or a full ISO 8601 timestamp (taken as given, must be in the
future).

## Rate limits

Two tiers protect the API:

- **Per IP:** 240 requests/minute across the unauthenticated surface (before key lookup).
- **Per key:** 120 requests/minute. Exceeding it returns `429` with a `Retry-After`
  header.

## Conventions

- Send `Accept: application/json`. Validation errors come back as `422` with an
  `errors` object keyed by field — identical to the GUI's form validation.
- Bodies are JSON (`Content-Type: application/json`).
- IDs are UUIDs.

## Endpoint overview

Everything below is under `https://<host>/api/v1`.

Who may call an endpoint follows the three route groups in `routes/api.php`. Independently
of the tier, every `POST`/`PUT`/`DELETE` needs a `write` key (see Authentication).

- **Any key** (`api.auth` only): reads, plus managing your own API keys. Each controller scopes the result to the
  organizations the key's owner belongs to (home organization plus memberships); a
  super-admin sees everything.
- **Organization admin or maintainer** (`operator` middleware, `User::canAdministerConsole()`):
  writes. The key's owner must be admin or maintainer of at least one organization, and the
  controllers additionally check that they administer the *target* organization, so a write
  never crosses an organization boundary. A super-admin passes too.
- **Super-admin** (`super` middleware, `User::isSuperAdmin()`): instance-wide
  administration. A super-admin is a user with the super-admin flag, or an admin whose home
  organization is the operator organization. A maintainer, or an admin of any other
  organization, gets `403`.

| Area | Endpoint | Access |
| --- | --- | --- |
| Identity | `GET me` | Any key |
| | `GET/POST me/api-keys`, `DELETE me/api-keys/{apiKey}` | Any key (own keys only) |
| Packages | `GET packages`, `GET packages/{package}` | Any key |
| | `POST packages`, `POST packages/{package}/resync`, `PUT packages/{package}/abandonment`, `DELETE packages/{package}` | Org admin/maintainer |
| Registries | `GET groups`, `GET groups/{group}` | Any key |
| | `POST groups`, `PUT groups/{group}`, `DELETE groups/{group}` | Org admin/maintainer |
| Domains | `GET groups/{group}/domains` | Any key |
| | `POST groups/{group}/domains` (add a domain) | Super-admin |
| | `DELETE groups/{group}/domains/{domain}` | Org admin/maintainer |
| Upstreams | `GET groups/{group}/upstreams` | Any key |
| | `POST groups/{group}/upstreams`, `DELETE groups/{group}/upstreams/{upstream}` | Org admin/maintainer |
| Package assignment | `GET groups/{group}/packages` | Any key |
| | `PUT groups/{group}/packages` | Org admin/maintainer |
| Registry tokens | `GET/POST registry-tokens`, `DELETE registry-tokens/{registryToken}` | Org admin/maintainer |
| Status | `GET status/packages` (sync status of your own organizations' packages) | Any key |
| | `GET status` (instance health) | Super-admin |
| Webhooks | `GET/POST webhooks`, `DELETE webhooks/{webhook}` | Super-admin |
| Organizations | `GET/POST organizations`, `GET/DELETE organizations/{organization}` | Super-admin |
| Users & robots | `GET/POST users`, `PUT/DELETE users/{user}`, `POST users/{user}/api-keys` | Super-admin |

Adding a domain is super-admin only because a hostname is unique across the whole
instance; removing one stays with the organization that owns the registry.

## Automation examples

Set your key once:

```bash
export KFX="https://registry.example.com/api/v1"
export KEY="kfxapi_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
auth=(-H "Authorization: Bearer $KEY" -H "Accept: application/json")
```

**List packages**

```bash
curl -s "${auth[@]}" "$KFX/packages"
```

**Add a package and trigger its first sync** (write key)

```bash
curl -s "${auth[@]}" -H "Content-Type: application/json" \
  -X POST "$KFX/packages" \
  -d '{"type":"composer","name":"acme/tools","repository_url":"https://github.com/acme/tools.git"}'
```

Both `https://` and `ssh://` repository URLs are accepted; SSH remotes require a deploy
key configured on the server.

**`source_mode`** (optional, create only)

How the package is filled: `publish` — versions arrive by `npm publish` / `twine upload` —
or `git` — versions are mirrored from a repository's tags. Which values a type accepts is
fixed, and a `git` package must also carry a `repository_url`:

| `type` | Accepted | Applied when omitted |
| --- | --- | --- |
| `composer` | `git` | `git` |
| `npm` | `publish` | `publish` |
| `python` | `publish`, `git` | `publish` |

Omitting the field is the normal case — the example above does — and gets the type's
default. Sending a value the type does not accept is a `422` on `source_mode`. Two of
those are recent and may break an existing client:

- `npm` with `source_mode: "git"` was accepted before and is now refused outright: what
  `npm publish` uploads is a built artifact, not the repository tree, so the mirror
  produced an installable package with the wrong contents. Existing npm mirrors were
  migrated to `publish`; see `docs/git-mirror-python.md`.
- `composer` with an explicit `source_mode: "publish"` used to be coerced to `git` in
  silence and is now refused. Drop the field.

There is no way to change the mode afterwards — the API exposes no update route for a
package, and the field is create-only.

**Re-sync a package after a push** (e.g. from CI)

```bash
curl -s "${auth[@]}" -X POST "$KFX/packages/$PACKAGE_ID/resync"
```

**Mark or unmark a package as abandoned**

```bash
curl -s "${auth[@]}" -H "Content-Type: application/json" \
  -X PUT "$KFX/packages/$PACKAGE_ID/abandonment" \
  -d '{"abandoned":true,"replacement_package":"symfony/mailer","abandonment_reason":"Nicht mehr gepflegt."}'
```

- `abandoned` (required, boolean) drives the switch. `replacement_package` (optional —
  a valid name for the package's own ecosystem) and `abandonment_reason` (optional, up
  to 1000 characters) are only stored when `abandoned` is `true`; setting it to `false`
  clears both, even if the request body still sends stale values for them.
- Re-marking an already-abandoned package keeps its original `abandoned_at` timestamp
  rather than resetting it.
- The response is the updated `PackageResource`, which carries three fields not shown
  above: `abandoned_at` (ISO 8601, `null` when live), `replacement_package` and
  `abandonment_reason`.
- The notice this produces reaches package managers directly: Composer's `abandoned`
  key on every version, npm's `deprecated` field, and a PEP 792 `project-status` of
  `deprecated` for the Simple API — not just the admin UI and portal.

**Create a registry (group) and assign packages**

```bash
group=$(curl -s "${auth[@]}" -H "Content-Type: application/json" \
  -X POST "$KFX/groups" \
  -d '{"name":"Internal","slug":"internal","public":false}')
gid=$(echo "$group" | jq -r '.id // .data.id')

curl -s "${auth[@]}" -H "Content-Type: application/json" \
  -X PUT "$KFX/groups/$gid/packages" \
  -d "{\"package_ids\":[\"$PACKAGE_ID\"]}"
```

> **Behaviour change: `PUT groups/{group}` now moves the registry URL.**
> A registry is addressed at `/r/<organization-slug>/<registry-slug>`, and `PUT
> groups/{group}` applies a `slug` field in the request body. Earlier versions accepted the
> field and ignored it, so a script that does a `GET` and `PUT`s the whole body back —
> fetch, change one field, save — used to leave the address alone. It no longer does: a
> stale `slug` replayed from a cached `GET` relocates the registry. The request succeeds
> and nothing warns; what breaks is the `composer.json`, `.npmrc` or `pip.conf` still
> pointing at the old address.
>
> Send only the fields you mean to change (`slug` is optional — omit it and the address
> stays put), or re-`GET` immediately before the `PUT`. The old address is **not** kept as
> an alias, and a registry reached through a custom domain keeps that domain unchanged.

**Issue a registry (pull) token for a Composer client**

```bash
curl -s "${auth[@]}" -H "Content-Type: application/json" \
  -X POST "$KFX/registry-tokens" \
  -d "{\"name\":\"ci\",\"group_id\":\"$gid\",\"ability\":\"read\"}"
```

**Check instance health for monitoring** (super-admin key)

```bash
curl -s "${auth[@]}" "$KFX/status"
```

**Check which of your packages failed to sync** (any key, scoped to your organizations)

```bash
curl -s "${auth[@]}" "$KFX/status/packages"
```

## Triggering syncs from your git host

Beyond the API, pushes can trigger a package re-sync automatically via **incoming
webhooks**. Create one per git host/repository under *Webhooks → Eingehend*; each gets
its own URL and secret to configure as a webhook on GitHub, GitLab, Gitea or Bitbucket.
Deliveries (including failures, with payloads) are visible under *Webhooks → Audit* for
debugging.

The secret goes into the git host's own *Secret* field — never into the URL. Each
provider is verified through the header it sends when a secret is configured:

| Provider | Verified against |
| --- | --- |
| GitHub | `X-Hub-Signature-256: sha256=<hmac>` over the request body |
| Bitbucket | `X-Hub-Signature: sha256=<hmac>` over the request body |
| Gitea | `X-Gitea-Signature: <hmac>` over the request body |
| GitLab | `X-Gitlab-Token: <secret>` |

A secret in a query string would be recorded verbatim by every proxy, CDN and APM on
the path and would replay indefinitely, so `?token=` is not accepted for any provider.
