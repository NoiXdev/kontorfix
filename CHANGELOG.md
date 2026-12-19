## [Unreleased]


### Bug Fixes

* **tokens:** Tokens and API keys: a date-only expiry now lasts until the end of that day (server time zone) and must be tomorrow or later; the API returns such values as `…T23:59:59+00:00`.
* **mail:** „TLS“ now requires STARTTLS and fails if the server does not offer it. „Keine“ is renamed „Automatisch (STARTTLS, wenn angeboten)“; its behaviour is unchanged.

## [0.15.1](https://github.com/NoiXdev/kontorfix/compare/v0.15.0...v) (2026-10-21)


### Bug Fixes

* **docker:** refuse to build an image with PHP below 8.4.27 ([2681845](https://github.com/NoiXdev/kontorfix/commit/2681845baa992fa82ffbd5ccb8abb842050c1228))

## [0.15.0](https://github.com/NoiXdev/kontorfix/compare/v0.14.0...v0.15.0) (2026-09-17)


### Features

* **scanner:** health checks, the scanner service and operator documentation ([953b202](https://github.com/NoiXdev/kontorfix/commit/953b202f99b30a789e8bc33066ee21cc34222ebf))
* **scanner:** per-registry blocking threshold with a preview before saving ([8bdc2b5](https://github.com/NoiXdev/kontorfix/commit/8bdc2b53f3138aaf4d242f543150c59be3b3b627))
* **scanner:** refuse artifacts whose findings outlived the grace period ([5a8a577](https://github.com/NoiXdev/kontorfix/commit/5a8a5771a0acec70bdd3099c224b79be1dc33b11))
* **scanner:** run scans and persist verdicts without resetting first_seen_at ([96fcf83](https://github.com/NoiXdev/kontorfix/commit/96fcf83e858fd19a9be67840f601a2fc4daac63b))
* **scanner:** scan on push, nightly and on demand ([b3212fd](https://github.com/NoiXdev/kontorfix/commit/b3212fd3a05a0ee920585f51686a1580fa7a94c6))
* **scanner:** schema for OCI vulnerability reports and findings ([e3fc778](https://github.com/NoiXdev/kontorfix/commit/e3fc7787bfdeafdaef35bed906a898abb446cdf9))
* **scanner:** show findings on the image pages and in the customer portal ([e52d76e](https://github.com/NoiXdev/kontorfix/commit/e52d76ed9eb2ece1b30b58e078054f3152118c95))
* **scanner:** speak the Harbor pluggable scanner adapter API ([47f0118](https://github.com/NoiXdev/kontorfix/commit/47f0118092e6509b4798c43e20904bac202af0d6))


### Bug Fixes

* **scanner:** clean up placeholder verdicts, cap the unique lock, and reach the pending state ([784a396](https://github.com/NoiXdev/kontorfix/commit/784a396e1ffd77091d0ecd4b4efbe3ef96a205c6))
* **scanner:** correct the blocking hint, surface save errors, throttle the preview ([c1ba4d9](https://github.com/NoiXdev/kontorfix/commit/c1ba4d9f6911dfc9c13fec181fc4e7f439778324))
* **scanner:** decode scanner responses strictly and refuse every redirect hop ([35dacf2](https://github.com/NoiXdev/kontorfix/commit/35dacf2517e77db5ae54cfeceba87371ab7e7e4a))
* **scanner:** derive severity_rank on save instead of trusting the caller ([a366ac5](https://github.com/NoiXdev/kontorfix/commit/a366ac50db50133973561c41df98b2d94ec4eb38))
* **scanner:** keep the nightly rescan rotating and off the shared queue ([0717bf7](https://github.com/NoiXdev/kontorfix/commit/0717bf7812f3a325c6b82266698e461fe6a9f7d8))
* **scanner:** move the scanner off Redis DB 1, which the cache store owns ([357430b](https://github.com/NoiXdev/kontorfix/commit/357430b5b8420440667206189efe236ad78deea5))
* **scanner:** pin the grace boundary with frozen time and one shared predicate ([54c973c](https://github.com/NoiXdev/kontorfix/commit/54c973c1243e19f146c6263cb16c5a0c65a029bc))
* **scanner:** pin the scanner image, bound the health check's own timeout ([e2a4139](https://github.com/NoiXdev/kontorfix/commit/e2a4139031804ba8f0d16c2b43be3cb4d00571a3))
* **scanner:** refuse a top-level JSON list as an undecodable scanner body ([bc21ef3](https://github.com/NoiXdev/kontorfix/commit/bc21ef3c8de8407407683681886ce63c26a4fa4c))
* **scanner:** send the adapter the media type the manifest actually records ([03dee2a](https://github.com/NoiXdev/kontorfix/commit/03dee2a54c8f13f1ead34382adb4ad11feeb0f99))
* **scanner:** stop a cleared grace field from silently becoming zero ([9bbf614](https://github.com/NoiXdev/kontorfix/commit/9bbf614f6185781c709ea1a4dc10f81ffb1750ff))
* **scanner:** stop the portal card from leaking operator internals and mis-timed blocking ([ff15986](https://github.com/NoiXdev/kontorfix/commit/ff1598659ec349c90a341e2780164ce6c585db82))
* **scanner:** survive a queue outage on push and refuse a disabled scanner on demand ([fb25099](https://github.com/NoiXdev/kontorfix/commit/fb25099a9206baf3d9e8112e94256a32f57964dc))
* **scanner:** use GREATEST, not COALESCE, for the rescan sort key ([0f8ba42](https://github.com/NoiXdev/kontorfix/commit/0f8ba421bdfa9b6bf03b7355ae0cd8de5e6fec9b))


### Performance Improvements

* **scanner:** bound the blocking preview and scope it to assigned packages ([0940398](https://github.com/NoiXdev/kontorfix/commit/094039821db080331c14c3e8289086cfcd374df1))
* **scanner:** key the scan cards by manifest and cap the findings they carry ([a29c795](https://github.com/NoiXdev/kontorfix/commit/a29c795768791c8691bd997198b84e8d2deb6356))

## [0.14.0](https://github.com/NoiXdev/kontorfix/compare/v0.13.0...v0.14.0) (2026-09-15)


### Features

* **api:** revoke an API key instead of deleting it ([65315cd](https://github.com/NoiXdev/kontorfix/commit/65315cdf9d241c31ac5ba0ca1edf1083bab70a1d))
* **auth:** record a rejected registry token or API key ([01a3e0d](https://github.com/NoiXdev/kontorfix/commit/01a3e0d3edf546b23b86ca9faa0f2dc007082cf6))
* **auth:** warn the account holder when their second factor is under attack ([ca7cbbb](https://github.com/NoiXdev/kontorfix/commit/ca7cbbbdae0399c8352723ad92f94f50dfe10260))
* **licence:** add the org licence write surface ([565ca7f](https://github.com/NoiXdev/kontorfix/commit/565ca7f85b993bcddab88962295176dfc0c50404))
* **licence:** add the organization_package licence table ([abb27a2](https://github.com/NoiXdev/kontorfix/commit/abb27a2aab23ce906938d4a97fa7652c17fecd79))
* **licence:** make the org licence the ceiling on a registry assignment ([6c68c1e](https://github.com/NoiXdev/kontorfix/commit/6c68c1ea6fba28c2d7a1e6d36d6f3a576bc25fc1))
* **licence:** manage org licences from the customer page ([d9b005b](https://github.com/NoiXdev/kontorfix/commit/d9b005bd1d173ad2ad62942d4b891fbba5e56f09))
* **licence:** manage org licences from the package page ([ccca6a8](https://github.com/NoiXdev/kontorfix/commit/ccca6a8386982108b6f024fe0c7ca23bc7290e35))
* **licence:** offer org-licensed packages at /o/ and withdraw lapsed ones ([c9e6740](https://github.com/NoiXdev/kontorfix/commit/c9e67401d489f6b6eb0c9dd42d109030889410ba))
* **licence:** read an org licence and intersect two version windows ([99e4e75](https://github.com/NoiXdev/kontorfix/commit/99e4e754916ffec9e10c75b9a4792691e3cb0867))
* **licence:** refuse a registry assignment outside the org licence ([332047b](https://github.com/NoiXdev/kontorfix/commit/332047b8f41cab78e52bb5da2441829e4aadff67))
* **licence:** serve the licence window at the org endpoint ([9d4857a](https://github.com/NoiXdev/kontorfix/commit/9d4857aa7f6a007acc24b1c761cb21be9fe4ca3b))
* **licence:** show what a licence narrowing will do before it is saved ([080f794](https://github.com/NoiXdev/kontorfix/commit/080f794157125967cda3b2973a7709d22740724c))
* **licence:** write org licences through the single assignment writer ([cbb7821](https://github.com/NoiXdev/kontorfix/commit/cbb7821b8b25677aa5f9afcef781a6a245a4d34e))
* **oidc:** rotate a client secret without unlinking every SSO identity ([2c7d332](https://github.com/NoiXdev/kontorfix/commit/2c7d3326f22fc4a79f12ca7585d16a8bf87fcc94))
* **portal:** list packages an org licence alone makes reachable ([8b5a772](https://github.com/NoiXdev/kontorfix/commit/8b5a7728d8aba36dd5fd48b14be48e50ee529454))


### Bug Fixes

* **licence:** agree on Y-m-d for available_until across both licence payloads ([0007cdb](https://github.com/NoiXdev/kontorfix/commit/0007cdb140f94c18c4ef595351664dab5d9a3f9b))
* **licence:** apply the licence ceiling to the second attach path too ([f4d3acb](https://github.com/NoiXdev/kontorfix/commit/f4d3acbfb6a44695b54c6266509cff78668e5619))
* **licence:** compute the effective window server-side, not with a second comparator ([c072af9](https://github.com/NoiXdev/kontorfix/commit/c072af9dc63da6ad5cd918078e49382af92d8e66))
* **licence:** fail closed on single-sided unparseable bounds and guard Docker in compareBounds ([c14bc2b](https://github.com/NoiXdev/kontorfix/commit/c14bc2bc462ff7b7ca32c1d822296428464e46c1))
* **licence:** match the customer pages licensable-packages prop casing ([92b88e3](https://github.com/NoiXdev/kontorfix/commit/92b88e3aa9231e2e5e3c873959d4a6983a3c5023))
* **licence:** read organization_package by primary key, not through a join ([c1e33a3](https://github.com/NoiXdev/kontorfix/commit/c1e33a3e453b3c14d872695a7a1558f685ae7371))
* **licence:** refuse un-sharing a package that still carries an org licence ([8601aed](https://github.com/NoiXdev/kontorfix/commit/8601aed0ff1fce1abf52bf014cbbbfac2f543e0e))
* **licence:** stop merging partial assignment edits against the licence-narrowed bounds ([ebebc0d](https://github.com/NoiXdev/kontorfix/commit/ebebc0dafb224bc73028c331f389634b3f660e4d))
* **licence:** treat a touching intersection as empty, not as a window ([f4ffe77](https://github.com/NoiXdev/kontorfix/commit/f4ffe77605e7cebd860e418169afea488c961b98))
* **security:** encrypt packages.repository_url at rest ([c324aec](https://github.com/NoiXdev/kontorfix/commit/c324aec8b38f54ea621224d0fa34b3dcedfebae3))
* **security:** harden three shipped defaults the audit left as backlog ([ceff146](https://github.com/NoiXdev/kontorfix/commit/ceff14666bb6d21794f68506661cbabb3c304ae5))
* **tests:** move Licence unit tests to Feature to get RefreshDatabase ([aa8ad0c](https://github.com/NoiXdev/kontorfix/commit/aa8ad0cc508c5f68a89c3609eb6b4b50716c8c23))

## [0.13.0](https://github.com/NoiXdev/kontorfix/compare/v0.12.0...v0.13.0) (2026-09-14)


### Features

* **activity:** fold repeated activity-log entries into an expandable burst row ([dbfe477](https://github.com/NoiXdev/kontorfix/commit/dbfe4775f395b85ab22aba7786fdcae6f66314e2))


### Bug Fixes

* **activity:** collapse burst counts by subject and stop folding non-contiguous matches ([7c77c05](https://github.com/NoiXdev/kontorfix/commit/7c77c05490a180b8ef7ba32190436b52cd793167))
* **auth:** bound and record guessing at the second factor ([0e4a0c8](https://github.com/NoiXdev/kontorfix/commit/0e4a0c8c0eb5a958354172bfe2227b8e594abd6d))
* **docs:** serve the API browser's renderer from this origin instead of a CDN ([f90d76d](https://github.com/NoiXdev/kontorfix/commit/f90d76d7104235e3f513c3dd93dbbfcd591d2d9e))
* **health:** surface a trusted-proxy set that is wider than the proxy ([d1943d0](https://github.com/NoiXdev/kontorfix/commit/d1943d09d66f783a1e9e916ea0dbc1dea3fc4d6d))
* **licence:** degrade the dedupe gracefully on a cache-store outage ([d0bd201](https://github.com/NoiXdev/kontorfix/commit/d0bd201ea2e4f092a6db5decee6cfcbcc27b6361))
* **licence:** make VersionEntitlement::boundsFor() fail closed on a missing assignment ([d1eb26e](https://github.com/NoiXdev/kontorfix/commit/d1eb26eaeb017fe8ab365502502130f2c88d3559))
* **licence:** parse PEP 440 local versions and implicit post shorthand ([384d851](https://github.com/NoiXdev/kontorfix/commit/384d8518ed7451f924b5c664b28d0f7310e97469))
* **licence:** surface the swallowed cache throwable instead of discarding it ([5a0b8bc](https://github.com/NoiXdev/kontorfix/commit/5a0b8bc4c5b6c1f7989a7c0f76fa31a9e3eddcfa))
* **licence:** time-box the unparseable-version/bound log dedupe ([b10fc01](https://github.com/NoiXdev/kontorfix/commit/b10fc01764b534c418be774cb4291341562526b3))
* **mirror:** redact dist-url credentials before they reach sync_error ([ba8f771](https://github.com/NoiXdev/kontorfix/commit/ba8f77121af1479bebb1b8ff5c7825e46e4dc60e))
* **oidc:** confine email-based account linking to the provider's organization ([3975ad8](https://github.com/NoiXdev/kontorfix/commit/3975ad858055c455c30b227f3314b9b14b091933))
* **oidc:** require TLS for every provider endpoint ([67cdde9](https://github.com/NoiXdev/kontorfix/commit/67cdde961ea7d944a307d1cebf8a9199a2da46a2))
* **registry:** keep publishing a shared-package registry the operator's decision ([a770f93](https://github.com/NoiXdev/kontorfix/commit/a770f93e01b0112b976436de32157ff86d8ca206))
* **registry:** stop /o/ confirming which companies are customers ([0bdbd83](https://github.com/NoiXdev/kontorfix/commit/0bdbd83d9bdc750ff940fa613b7f5745a94dc2ef))
* **release:** point the deployment at the Docker Hub image, not Harbor ([dbaf8c9](https://github.com/NoiXdev/kontorfix/commit/dbaf8c9ff1fc330a2a5a155cbee691353c92118d))
* **upstream:** cap the metadata an upstream may answer with ([f3ad963](https://github.com/NoiXdev/kontorfix/commit/f3ad963a309277619fa3e5b4dc91888ebda9039b))
* **upstream:** connect to the address the SSRF check validated ([1f62353](https://github.com/NoiXdev/kontorfix/commit/1f62353a18b17ec89ffb2c1e9f0cf5d825ef15b2))
* **vcs:** keep an in-url git credential off argv and out of the mirror remote ([c168086](https://github.com/NoiXdev/kontorfix/commit/c1680866e5c5f08c969a449bcacd300740efcff4))

## [0.12.0](https://github.com/NoiXdev/kontorfix/compare/v0.11.0...v0.12.0) (2026-09-11)


### Features

* **licence:** a PEP 440 version comparator for python bounds ([2ae43d2](https://github.com/NoiXdev/kontorfix/commit/2ae43d25522c78f024c5e1fc3e3070fa2b61aa49))
* **licence:** composer serves only licensed versions ([d85e27d](https://github.com/NoiXdev/kontorfix/commit/d85e27df32347bdafd51c34931bd3fcd58e014a5))
* **licence:** confirm before revoking a shared assignment, warn on bounds that exclude everything ([2dbd5f6](https://github.com/NoiXdev/kontorfix/commit/2dbd5f603dceaa8812491f5543bd3a06a6296fff))
* **licence:** manage a package's customer releases from the package page ([fa92b84](https://github.com/NoiXdev/kontorfix/commit/fa92b84d25972d1d8a04e2e3643436f833cfbf47))
* **licence:** npm serves only licensed versions, tags repointed ([1df6f4b](https://github.com/NoiXdev/kontorfix/commit/1df6f4bce03ea8e2db44e5e4c17072de26946de6))
* **licence:** one service decides which versions a licence admits ([6a55b0c](https://github.com/NoiXdev/kontorfix/commit/6a55b0c443822d22c9283a2223959b6378c068e0))
* **licence:** one writer for assignment period and bounds ([5cf8655](https://github.com/NoiXdev/kontorfix/commit/5cf8655d3b872d83b64fbe4668eba0a32250713b))
* **licence:** the pypi index respects licence bounds ([b4c9d7d](https://github.com/NoiXdev/kontorfix/commit/b4c9d7da0f62ae07586b4d754acc00afe46e934b))
* **licence:** version bounds on a package assignment ([c3526a5](https://github.com/NoiXdev/kontorfix/commit/c3526a51b7c18e03505d219041f827c2937225ab))
* **portal:** show when newer versions are outside the licence ([fe34293](https://github.com/NoiXdev/kontorfix/commit/fe342931ee4f5eec46e528eefedd30a5124cc73d))


### Bug Fixes

* **licence:** normalize semver bounds and refuse an empty version window ([6c30ce2](https://github.com/NoiXdev/kontorfix/commit/6c30ce2453ae5893a7c3f49d2cc5b48b3dab408c))
* **licence:** one query for windowsForOrganization, fail closed on bad bounds, refuse Docker ([0aec7f5](https://github.com/NoiXdev/kontorfix/commit/0aec7f5f9c4832803c720a40fd6b3ef6e8b42988))
* **licence:** serve npm versions and dist-tags as objects when a licence admits none ([66db52d](https://github.com/NoiXdev/kontorfix/commit/66db52d896262f0c5d363d18fa481014f8a4bdb3))
* **licence:** stop polling sync status for a viewer who cannot resync ([b08e8bd](https://github.com/NoiXdev/kontorfix/commit/b08e8bd16e10df57cb4e2493fab651c3510d8d92))
* **licence:** stop the 403/404 assignment-existence oracle ([ae8a048](https://github.com/NoiXdev/kontorfix/commit/ae8a048241ade3a38ee41b1d0bb5d3f4fc0c2d60))
* **licence:** trim the Freigaben page for a receiving customer, gate row edits by scope ([a561269](https://github.com/NoiXdev/kontorfix/commit/a561269acea2f0507a1e7dc8d1ddedde0c42eece))
* **licence:** validate effective bounds and pull all assignment guards into the writer ([b182e03](https://github.com/NoiXdev/kontorfix/commit/b182e035415e8c97f1d3339eab097fb4790d848c))
* **licence:** withhold per-version download and size figures from a receiving customer ([e044d76](https://github.com/NoiXdev/kontorfix/commit/e044d76528a5c2f3d9d99d24ee1dfbe6e3562e54))
* **licence:** withhold the source reference from a receiving customer ([bc430dc](https://github.com/NoiXdev/kontorfix/commit/bc430dc759f9eff997fc91947b47a4fb812ba2f8))

## [0.11.0](https://github.com/NoiXdev/kontorfix/compare/v0.10.0...v0.11.0) (2026-09-11)


### Features

* **portal:** organization-wide setup tab with org-scoped tokens ([feabd4b](https://github.com/NoiXdev/kontorfix/commit/feabd4b58b23303e48667583cc68662e2deb3870))
* **registry:** mount the read-only org-level endpoint prefix ([79bb006](https://github.com/NoiXdev/kontorfix/commit/79bb00666d449f5cdac74719bbb93baa2b6c8ecf))
* **registry:** org-level access checks and the org-wide package union ([fc2383f](https://github.com/NoiXdev/kontorfix/commit/fc2383fe0f3adc64ab817dee793395598a7cbb80))
* **registry:** organization-wide setup snippets ([7599db0](https://github.com/NoiXdev/kontorfix/commit/7599db01f664ba2e11e2db7fa7a515430dbe3939))
* **registry:** serve composer metadata and dists organization-wide ([6a48c83](https://github.com/NoiXdev/kontorfix/commit/6a48c83ffb0c04d4b5798cdf58e0fabd58a874f5))
* **registry:** serve npm packuments and tarballs organization-wide ([d8c5411](https://github.com/NoiXdev/kontorfix/commit/d8c5411678025d67793de6b04c103fa80eae14f8))
* **registry:** serve the pypi simple index organization-wide ([5b2e4e0](https://github.com/NoiXdev/kontorfix/commit/5b2e4e0a655e9615ee2c74e7fe7416afd7ac7dd9))


### Bug Fixes

* **admin:** close the scope oracle in UpdateUpstreamRequest and remove dead helper ([f71abea](https://github.com/NoiXdev/kontorfix/commit/f71abeaa57b8788b8f23bd17414a0dbf814e790e))
* **admin:** finish the scope sweep on domains, upstreams and tokens ([e80497a](https://github.com/NoiXdev/kontorfix/commit/e80497a85030eb59a5564be321aad9f4c396a6a4))
* **admin:** make registry, mirror-source and git-credential guards respect the active scope ([d10a62d](https://github.com/NoiXdev/kontorfix/commit/d10a62d42733c266d4322bdfc141d9df6583b076))
* **admin:** make webhooks, recipients, user/robot lists and the portal link honour org scope ([4258838](https://github.com/NoiXdev/kontorfix/commit/4258838037aadcec6c8a9a3a81fe1280bb27bd14))
* **portal:** give the Einrichtung tab a revoke control for org-wide tokens ([33b8c81](https://github.com/NoiXdev/kontorfix/commit/33b8c8152e0f00223b74fd038a72f3aae2dcad8a))
* **registry:** apply own-beats-shared ordering to the org package pool ([600f26f](https://github.com/NoiXdev/kontorfix/commit/600f26f51a58e1f9ed62dea898f8110c8a4f8de0))
* **registry:** drop unenforced version-constraint filter, gate /o/ by registry type ([3d94b7b](https://github.com/NoiXdev/kontorfix/commit/3d94b7b6bcd1dbeae46f76a3d27addd1dc263767))
* **registry:** exclude proxy-download routes from the /o/ org mount ([5d4acc2](https://github.com/NoiXdev/kontorfix/commit/5d4acc2dc7fbd4b2af83befb83e332a766991456))
* **registry:** give each /o/ route its own name, close the write-route fail-open gap ([31a5835](https://github.com/NoiXdev/kontorfix/commit/31a5835f4efb87c2a7ac21261760fbed529f3cfb))
* **registry:** per-registry docker host in the org snippet set, single-source the /o/ path ([89ebb8a](https://github.com/NoiXdev/kontorfix/commit/89ebb8afd0e0314ea6a85f25b8794c3745cc7668))
* **registry:** use Sie-form in the org write-refusal message ([bc095c9](https://github.com/NoiXdev/kontorfix/commit/bc095c9831ae666b5c2e096071b6403b13127e91))

## [0.10.0](https://github.com/NoiXdev/kontorfix/compare/v0.9.0...v0.10.0) (2026-09-09)


### Features

* **admin:** warn when a registry's organization has no customer portal ([34a8227](https://github.com/NoiXdev/kontorfix/commit/34a82276f4681f013291f201dce23e0012a5c1d2))
* **api-docs:** add German summaries and groups for the API browser ([dc43fc9](https://github.com/NoiXdev/kontorfix/commit/dc43fc9b20b2bde7182e6906d8f7e941504099a7))
* **mirror:** continuous mirror sync — job, scheduler and publish exclusion ([a105b06](https://github.com/NoiXdev/kontorfix/commit/a105b0663be8dcbc59798613e5ac76c093dea4ae))
* **mirror:** create and maintain mirror packages from the admin ([6ed22a0](https://github.com/NoiXdev/kontorfix/commit/6ed22a04fa7dccfd752340690eff9c4232aeea26))
* **mirror:** import composer packages from a mirror source, dists included ([4a405a6](https://github.com/NoiXdev/kontorfix/commit/4a405a64a1154c0dd4611522727a75e7bae2129a))
* **mirror:** import npm packages from a mirror source, integrity-checked ([a6d5dd7](https://github.com/NoiXdev/kontorfix/commit/a6d5dd7cf3b8dd1dfa03c8ec2929864791c8a4d9))
* **mirror:** import python distributions via the PEP 691 simple API ([7b9b53d](https://github.com/NoiXdev/kontorfix/commit/7b9b53d17409f515190299060ded7b237b9a1010))
* **mirror:** let an operator retarget a mirror package's source ([01fb3fa](https://github.com/NoiXdev/kontorfix/commit/01fb3fa45c92ec133879612f0740503e0422683b))
* **mirror:** manage org-level mirror sources in the admin ([dd5f8c8](https://github.com/NoiXdev/kontorfix/commit/dd5f8c8db242b7340b57d7c74c7765bb1651d9ba))
* **mirror:** schema for org-level mirror sources and the mirror source mode ([ee14445](https://github.com/NoiXdev/kontorfix/commit/ee1444543464cc67c11e48045aa59d2334b3c99e))
* **oci:** a keep_untagged rule — untagged images survive N days by rule ([1e09fa0](https://github.com/NoiXdev/kontorfix/commit/1e09fa0b3b441cec5d59a39c8c9ee3bf3f93a270))
* **oci:** add the Docker registry's interface (setup, empty state, tags) ([2fda534](https://github.com/NoiXdev/kontorfix/commit/2fda534b65cfa1823f0674b4139bc3a1464f61d7))
* **oci:** add the retention policy schema and the columns the sweeper reads ([6b1504b](https://github.com/NoiXdev/kontorfix/commit/6b1504b9f3a1b525b5aab8e9fd23a472258294c5))
* **oci:** address a registry by path namespace on the instance host ([5895a43](https://github.com/NoiXdev/kontorfix/commit/5895a4350508b18856ae930a78393451c3ff16fa))
* **oci:** administer retention policies, with an editor, dry run and guarded apply ([f8d6d56](https://github.com/NoiXdev/kontorfix/commit/f8d6d562b8a59090ddfa228d2e03b82999c8e9d9))
* **oci:** evaluate retention rules with OR, and a shield that vetoes rather than selects ([194188a](https://github.com/NoiXdev/kontorfix/commit/194188a0d9e4fcf017f09db0b238aec135b2a3aa))
* **oci:** exercise docker push/pull against a real docker client in E2E ([b48ed75](https://github.com/NoiXdev/kontorfix/commit/b48ed757756f57f7b7671cbb568f80557fb2d110))
* **oci:** honour keep_untagged windows in the sweep, as timestamps ([bbd234e](https://github.com/NoiXdev/kontorfix/commit/bbd234e3745fbd3e2ad25a32541d0ad8819ee1d7))
* **oci:** let an operator opt into push-time repository creation ([6c293b7](https://github.com/NoiXdev/kontorfix/commit/6c293b76a99ee114230b8d57238af7e121e6df8c))
* **oci:** let an owning org admin assign retention and write inline rules ([4c48452](https://github.com/NoiXdev/kontorfix/commit/4c48452700c8a225c6774d5f8043d3227f72d6c0))
* **oci:** live retention preview in the policy form and inline editor ([1998f3d](https://github.com/NoiXdev/kontorfix/commit/1998f3d36a769609139cc601b051fcf1c8ca7a63))
* **oci:** mark push-created repositories so the sweeper can reclaim the empty ones ([cd4e0bf](https://github.com/NoiXdev/kontorfix/commit/cd4e0bf3c19b7db15e54adfc45bf06e0d06c864f))
* **oci:** resolve and apply retention policies, with an audit trail ([5880506](https://github.com/NoiXdev/kontorfix/commit/5880506e5394df5bf7200bace4b5a51738cfd79d))
* **oci:** resolve retention through four tiers, inline rules first ([4aeb20a](https://github.com/NoiXdev/kontorfix/commit/4aeb20a9aac7db40dc2bd0ed448151ffa486dd2d))
* **oci:** schema for inline retention rules, global policies and shared git credentials ([3af64dc](https://github.com/NoiXdev/kontorfix/commit/3af64dc13e243780d3b4295827bb115b3f4ff273))
* **oci:** share git credentials across organizations, checked at sync time ([a35c605](https://github.com/NoiXdev/kontorfix/commit/a35c605f6c655079e5050a159f2cc5d6202d65b9))
* **oci:** show and assign a repository's retention policy on the package page ([6dd0d13](https://github.com/NoiXdev/kontorfix/commit/6dd0d136cf24d6f4f9776564da0fee556df84db1))
* **oci:** sweep unreachable storage, expired uploads and empty push-created repositories ([b36e272](https://github.com/NoiXdev/kontorfix/commit/b36e272b2587b1b54bbfdcb32a840205578f4ad1))
* **oci:** the storage sweeper view ([0e37f00](https://github.com/NoiXdev/kontorfix/commit/0e37f001427b2058fbe20a48320abe0c7a764091))
* **portal:** offer setup for every type a registry may serve ([33e89b1](https://github.com/NoiXdev/kontorfix/commit/33e89b12565158383eb808fc36d5d97f5882e884))
* **portal:** show a repository's retention policy and the next run's removals ([12aefd6](https://github.com/NoiXdev/kontorfix/commit/12aefd6839aedff07da3cffb3466832e720a84b6))
* **portal:** show how to connect before the package list ([13aa57d](https://github.com/NoiXdev/kontorfix/commit/13aa57dac7f5e9ff96ce512932df40968fe85898))
* **registry:** accept oci blob uploads, chunked and monolithic ([5e6dbfa](https://github.com/NoiXdev/kontorfix/commit/5e6dbfa59a9ccc5962fe9943758206801a4a3b32))
* **registry:** add docker as a fourth package type ([3b7d6db](https://github.com/NoiXdev/kontorfix/commit/3b7d6dbe62d10d711028dec398f65c0b4ff00b80))
* **registry:** add OCI manifests and tags ([0dcb80e](https://github.com/NoiXdev/kontorfix/commit/0dcb80e366bc98968525e974a1e636ce64dc0917))
* **registry:** add the oci blob, manifest, tag and upload tables ([7911e96](https://github.com/NoiXdev/kontorfix/commit/7911e9669bc3a3e5afd503f7dd525af08a03b9c1))
* **registry:** open the /v2/ endpoint with a basic-auth challenge ([f67b75b](https://github.com/NoiXdev/kontorfix/commit/f67b75b84d8c3396a6e0103b3b193136d7bd27c3))
* **registry:** serve oci blob bytes on GET, local stream and s3 redirect ([81b474e](https://github.com/NoiXdev/kontorfix/commit/81b474ee0930b2517d983d6c759d557b6ed14cda))
* **sidebar:** nest E-Mail and Storage under System as a submenu ([b5f4c25](https://github.com/NoiXdev/kontorfix/commit/b5f4c258f67c11ff52b4f6a7bf90a4479e2ddd95))


### Bug Fixes

* **admin:** measure Docker repository size from referenced blobs, not manifest documents ([fc2a53c](https://github.com/NoiXdev/kontorfix/commit/fc2a53c8ab796c0dd9d62707de5474a6f549fc4c))
* **admin:** stop hardcoding composer/npm/python lists across the package admin UI ([23759d5](https://github.com/NoiXdev/kontorfix/commit/23759d532ca9ccbc0e8a38ed61a8aa4da88863a2))
* **api-docs:** render fully German operation descriptions ([acc535b](https://github.com/NoiXdev/kontorfix/commit/acc535bea6128c7d7efbb9a71dd9235871fce777))
* correct stale docblocks, a migration placeholder and a test/name mismatch ([1f65e8e](https://github.com/NoiXdev/kontorfix/commit/1f65e8efa761fefa6a222d9a2e70d6ed3dd6fa8c))
* **e2e:** give the worker a real healthcheck instead of disabling it ([0c24b99](https://github.com/NoiXdev/kontorfix/commit/0c24b9980b9e3b75587e71a02d09e5fb79186571))
* **e2e:** make clean-store pulls independent of the daemon's image store ([9b5a733](https://github.com/NoiXdev/kontorfix/commit/9b5a733f3f3ca993f38bfd842539bafe6f3d28fc))
* **http:** stop exempting the bare /v2 from the post-size guard ([4ae0ace](https://github.com/NoiXdev/kontorfix/commit/4ae0aceb470490b63d410d35f661d13ff3732c1b))
* **i18n:** render every relative timestamp in German ([aaaf454](https://github.com/NoiXdev/kontorfix/commit/aaaf454e088dd4e10c19c03678fe87119c9d281f))
* **mirror:** close the final-review gaps in the mirror-packages feature ([c08e605](https://github.com/NoiXdev/kontorfix/commit/c08e605ad5a800ac9869aab74d177a1bfcd0fd6e))
* **mirror:** make import() iterate the same parsed entries the probe reports ([5d75d08](https://github.com/NoiXdev/kontorfix/commit/5d75d0876a6820e75d2b01cc1ed3c1f4c20aeeea))
* **mirror:** never splice UpstreamException's English text into a German sync_error ([0377326](https://github.com/NoiXdev/kontorfix/commit/037732650edbcad635d97c9844d1f94e188ed66a))
* **mirror:** refuse a MirrorSource type change while packages use it ([31edd0c](https://github.com/NoiXdev/kontorfix/commit/31edd0cdf700665d7f84aa811fc303c16fbb8ddf))
* **mirror:** stage npm tarballs behind integrity verification, not just shasum ([6437e3f](https://github.com/NoiXdev/kontorfix/commit/6437e3faec8ef75992f77436ac125497dab25837))
* **mirror:** sweep orphaned .part/.integrity-check staging on import ([9de52cb](https://github.com/NoiXdev/kontorfix/commit/9de52cb33f99c19ff08b89646e0cb292b78110e4))
* **mirror:** use replaceHeaders() so PythonMirrorImport's Accept truly overrides ([6e97e04](https://github.com/NoiXdev/kontorfix/commit/6e97e04f3bdc69e18ed837fa4d92377f4f2121a3))
* **oci:** 403 on a non-global policy pick, and reset inline rules after clear ([7125e96](https://github.com/NoiXdev/kontorfix/commit/7125e96f599803786b0ab8ef2826ec1ee7caa979))
* **oci:** bound the manifest request body at 4 MiB ([ab8c660](https://github.com/NoiXdev/kontorfix/commit/ab8c660453068bfdd5ade1c7510c81d9ff544380))
* **oci:** challenge anonymous version pings on the path host ([146fecd](https://github.com/NoiXdev/kontorfix/commit/146fecd1278e7cf5afdaa58641ed5592f6d0264e))
* **oci:** close the version check's public-domain credential gap and pin path mode ([71c7314](https://github.com/NoiXdev/kontorfix/commit/71c7314201039f68e994d050789d06485c781eed))
* **oci:** confine a corrupt inline rule set to its own package ([e67766f](https://github.com/NoiXdev/kontorfix/commit/e67766feff2d4671ac95daf2a1a5a2bd9558ce1c))
* **oci:** constrain the upload-id route and allow anonymous public version checks ([0f6d56d](https://github.com/NoiXdev/kontorfix/commit/0f6d56d0aeb25417aad7e12d79762e3e183b8ac0))
* **oci:** correct php.ini and Caddyfile body-size limits to close the anonymous DoS ([80e96d7](https://github.com/NoiXdev/kontorfix/commit/80e96d7500029b3f60655a70a3228a3f7a54abef))
* **oci:** drop the dead chunked-body matcher, bound it with memory_limit instead ([438c336](https://github.com/NoiXdev/kontorfix/commit/438c336bd8dc845f93fcbcab04931e31c95723be))
* **oci:** exempt the OCI protocol from Laravel's own post-size guard ([bb727fa](https://github.com/NoiXdev/kontorfix/commit/bb727fa61d5f814d41cc9074133c7a8d207c39c0))
* **oci:** gate the blob read on what the caller may do, not on a flag ([3607607](https://github.com/NoiXdev/kontorfix/commit/3607607e00cffa1258ae794469355fe9fd89599b))
* **oci:** keep inline-rule input on screen when the server refuses it ([5964c88](https://github.com/NoiXdev/kontorfix/commit/5964c88de73ba2246156c3bb867b28baa4478154))
* **oci:** make push-time repository creation survive a real first push ([d4c7c54](https://github.com/NoiXdev/kontorfix/commit/d4c7c5487d59c60ecf239cadbde5ad966c53d877))
* **oci:** make the blob-gate rationale true and the leak assertion non-vacuous ([b97b375](https://github.com/NoiXdev/kontorfix/commit/b97b375bd750dca52c3430da84cc7c9a0e9d0180))
* **oci:** memoize platform lookup per manifest and cover it with tests ([9132b7d](https://github.com/NoiXdev/kontorfix/commit/9132b7d40d4bf0902f0d2c6fbb071f8b646c6879))
* **oci:** name the repository in tags/list the way the caller addressed it ([e3de344](https://github.com/NoiXdev/kontorfix/commit/e3de344ffa535bc51974f49774f8c5376a617ac8))
* **oci:** never delete a tag re-pushed between retention's evaluation and its delete ([2b970af](https://github.com/NoiXdev/kontorfix/commit/2b970af463f4671c9372d568624a10e6d0a1a7f2))
* **oci:** one usable-in-scope query for git credentials, not three ([8a31869](https://github.com/NoiXdev/kontorfix/commit/8a318690ba256bd250a1a6d5390ec1058ff896f9))
* **oci:** record when a tag was last pushed, distinct from when it was re-pointed ([58ce254](https://github.com/NoiXdev/kontorfix/commit/58ce254c38718504506d79738f59700c5014ca03))
* **oci:** refuse a repository name the packages table cannot store ([0c5f97f](https://github.com/NoiXdev/kontorfix/commit/0c5f97f6c47c613bb275b46ff23311701410fed4))
* **oci:** reset loading when the retention preview is cancelled mid-flight ([2cf2e61](https://github.com/NoiXdev/kontorfix/commit/2cf2e6142130b6c8dfb0e480ff43830c63012098))
* **oci:** scope the blob push shortcut to the package's own organization ([de25618](https://github.com/NoiXdev/kontorfix/commit/de25618f942ee7405959fde49ba5a578967561ce))
* **oci:** scope the request-body limit to Caddy, not global php.ini ([0bab8ab](https://github.com/NoiXdev/kontorfix/commit/0bab8ab72fcf91bd9ac6e9875e0816a8a16df9cf))
* **oci:** scope writes and shared-repository blob reads to their real tenant boundary ([7a18d2d](https://github.com/NoiXdev/kontorfix/commit/7a18d2d5da4385ed9240695d0706971b3d085d76))
* **oci:** stop the request-body caps from breaking bodyless POSTs and app uploads ([d198236](https://github.com/NoiXdev/kontorfix/commit/d198236a2b8f0aba5725397a100d25b8221a93df))
* **oci:** throttle the inline retention preview, and cover its 409 ([f22d085](https://github.com/NoiXdev/kontorfix/commit/f22d0850250152359f43701126d5d78926840b9f))
* **oci:** usableByAny([]) matches nothing, not every global credential ([0e4a7f2](https://github.com/NoiXdev/kontorfix/commit/0e4a7f2a48f8d5d1b217c02c396d2686a601bf0d))
* **portal:** attribute the entry band's copy to the organization ([a87659a](https://github.com/NoiXdev/kontorfix/commit/a87659ae64eddadb35313f11b52414738ff385a7))
* **portal:** build every install command from the registry that serves it ([57a846a](https://github.com/NoiXdev/kontorfix/commit/57a846abd26f48e18796f628c179146b49056585))
* **portal:** close the review findings on the one install-command source ([462f900](https://github.com/NoiXdev/kontorfix/commit/462f900fd3f45467c71e6bffa50414c9780cca5c))
* **portal:** order the pull command and the tag table by one clause ([59c385c](https://github.com/NoiXdev/kontorfix/commit/59c385c002bfa2ef6547436b968aa43ad8869f46))
* **portal:** tell the truth when an organization may serve nothing ([1f63ec3](https://github.com/NoiXdev/kontorfix/commit/1f63ec31585440dfc46152b74f3f381bd2660417))
* **registry:** close blob-download review gaps: HEAD leak, late readStream, buffer flush ([3d38032](https://github.com/NoiXdev/kontorfix/commit/3d38032a18ec5ce6141476031cc7f54c49c0740b))
* **registry:** include docker in the default global registry-type ceiling ([fe838bc](https://github.com/NoiXdev/kontorfix/commit/fe838bc7627c56c304589344ec76f2d5908faf5a))
* **registry:** make the part-ordering and mount-comparison tests able to fail ([c098a93](https://github.com/NoiXdev/kontorfix/commit/c098a93f96ec1d877a324e75205fc0d193139d90))
* **registry:** stop quadratic I/O on chunked blob uploads and close review gaps ([26daab7](https://github.com/NoiXdev/kontorfix/commit/26daab7c1aaabefc85760f6842793553915b2b23))
* **registry:** validate manifest digest pushes and close review gaps ([d11e8bb](https://github.com/NoiXdev/kontorfix/commit/d11e8bb97d99c64f44cb59b8c87136e00f300118))
* **sidebar:** keep a submenu's children reachable in the icon rail ([35efd0b](https://github.com/NoiXdev/kontorfix/commit/35efd0b404fb71dd87ec666c8c77756b7b3a195e))

## [0.9.0](https://github.com/NoiXdev/kontorfix/compare/v0.8.0...v0.9.0) (2026-09-07)


### Features

* **admin:** assign a shared package to any registry, refusing name collisions ([51a376c](https://github.com/NoiXdev/kontorfix/commit/51a376c67e26bfaf6ee93d99009b5b4d4a2f0db0))
* **admin:** choose who may share packages, and date a shared assignment ([9e8d63b](https://github.com/NoiXdev/kontorfix/commit/9e8d63ba46b1c0f0c1a949c2b675a185ecd09848))
* **admin:** let an authorized operator share a package ([8cd7322](https://github.com/NoiXdev/kontorfix/commit/8cd732241f6ab7aa0ad7dba6372da2775e303f94))
* **admin:** let an operator change a registry slug ([e26c2c0](https://github.com/NoiXdev/kontorfix/commit/e26c2c0637b4335dd9afb8657db7ff73339875fb))
* **admin:** let an operator change an organization slug ([c12e8ed](https://github.com/NoiXdev/kontorfix/commit/c12e8ed3f72b8bd07a596b6e39b8e56548416b77))
* **admin:** let only the owner's administrators assign or withdraw a shared package ([0cc514f](https://github.com/NoiXdev/kontorfix/commit/0cc514fe732a228a63ee0390e59f1f6cc9f1d83f))
* **admin:** name the portal address in the slug change confirmation ([c5f2e06](https://github.com/NoiXdev/kontorfix/commit/c5f2e06e8401f9ae76f18ae263b4da46c7b0d3e1))
* **packages:** add the shared flag and the setting that governs it ([8cd64c0](https://github.com/NoiXdev/kontorfix/commit/8cd64c0dd57fa965ac44f585c41f4cdd584dde76))
* **portal:** address the portal by organization and let the operator switch it off ([172713c](https://github.com/NoiXdev/kontorfix/commit/172713cb91c450bb2ba7dfffb3028a8d7cd88bf6))
* **portal:** carry each registry own availability date on its entry ([86dd26f](https://github.com/NoiXdev/kontorfix/commit/86dd26f2aafdc9dfa4408e6c73316e6bccf37822))
* **portal:** compose the customer package list from what the registries serve ([3880fd5](https://github.com/NoiXdev/kontorfix/commit/3880fd52a47ca86b29de343e423134df8f0ff0ec))
* **portal:** give the registries area a way in ([dd5fcdf](https://github.com/NoiXdev/kontorfix/commit/dd5fcdf1347cf1bb7e9ff2d9dde3f3b99680b6d9))
* **portal:** make the package list the customer landing page ([85be34f](https://github.com/NoiXdev/kontorfix/commit/85be34f087774fd18347d536b81f657a6cf27558))
* **portal:** say whose portal an operator is looking at ([b9b48fd](https://github.com/NoiXdev/kontorfix/commit/b9b48fd19c5052d8fe095047a28e2532f2d24be1))
* **portal:** scope the registry pages to the addressed organization ([e0c03ba](https://github.com/NoiXdev/kontorfix/commit/e0c03baa0b4814c5ca390831a24ee585eb49cc7b))
* **registry:** count an assigned shared package as hosted locally ([376a35c](https://github.com/NoiXdev/kontorfix/commit/376a35caa6dac82764bfa1456667a91710f678ab))
* **registry:** redirect pre-org-scoped registry urls to the canonical form ([e64e294](https://github.com/NoiXdev/kontorfix/commit/e64e294e28e1c58aece182a6d7b32c22a8e93475))
* **registry:** resolve a shared package assigned to the registry ([30035ac](https://github.com/NoiXdev/kontorfix/commit/30035aca95e013be44ec19c5b4a73287ecd02ec9))
* **registry:** scope the registry slug to its organization ([5be25aa](https://github.com/NoiXdev/kontorfix/commit/5be25aa4fe8c26344f16a76d38905d877e1ced8f))


### Bug Fixes

* **admin:** ask the ownership question the resolver asks, over the name and not the row ([e38d239](https://github.com/NoiXdev/kontorfix/commit/e38d23932e693f3d3cb234c928515a18c8e742af))
* **admin:** honour available_until in the shared-package guard, and fix its copy ([09906f3](https://github.com/NoiXdev/kontorfix/commit/09906f3a37c2db2939b813774d3322bf034839fd))
* **admin:** let a share be withdrawn immediately, and stop the note misattributing an outage ([afdb3d7](https://github.com/NoiXdev/kontorfix/commit/afdb3d72a985bc67fdc82ddf0ae62d0bdb37853d))
* **admin:** name the one legacy address that survives an organization rename ([e12ccf9](https://github.com/NoiXdev/kontorfix/commit/e12ccf94cb6a1c240c722632264e1093db821489))
* **admin:** pin the pivot no-op the permitted re-submission rests on ([9a2196a](https://github.com/NoiXdev/kontorfix/commit/9a2196ad35dafaecbfb3c651379c3ce6c7c882e3))
* **admin:** show the /r/ path pattern, not bare slugs, in the org slug dialog ([7e100df](https://github.com/NoiXdev/kontorfix/commit/7e100dff7db9f438dbb47fb1430d7284e4c25be4))
* **admin:** sort and search the registry list on the column it actually shows ([7f5eeeb](https://github.com/NoiXdev/kontorfix/commit/7f5eeebebcca842ce86b2febed11117c1a69fb08))
* **admin:** state the ownership rule existentially in the comments and the German too ([2625859](https://github.com/NoiXdev/kontorfix/commit/2625859d91463de7666beb71592e61b69db7af1a))
* **admin:** state the shared-package rule over the resulting set, and close the mirror ([a19ce6c](https://github.com/NoiXdev/kontorfix/commit/a19ce6c7dba387b25a7b292f2ab1caf4e0ea82c4))
* **admin:** stop a partial organization update from disabling a customer portal ([3e5037f](https://github.com/NoiXdev/kontorfix/commit/3e5037f3b541dba7e98d656338057a35a2c74fa0))
* **admin:** stop claiming the old /r/ addresses survive an organization rename ([d22bd36](https://github.com/NoiXdev/kontorfix/commit/d22bd3688e6f8fa398df699f7446ce85eaf6f92a))
* **admin:** stop telling an operator to detach a name that detaching will not release ([4746c8d](https://github.com/NoiXdev/kontorfix/commit/4746c8db9e7b2c7b14d2feeda3817bd7716c6bd8))
* **api:** mark a lapsed registry assignment instead of returning it unmarked ([349e766](https://github.com/NoiXdev/kontorfix/commit/349e7662ea97c1c6764ce85d3f942dcab40ff6c5))
* **docker:** keep bin/ and phpunit.e2e.xml out of the production image ([9571d22](https://github.com/NoiXdev/kontorfix/commit/9571d22140b685e90094b46ca06a503bf78c0aef))
* **e2e:** escape pip token safely, reject a second bad bin/e2e argument ([2e1e617](https://github.com/NoiXdev/kontorfix/commit/2e1e6174ce5195b8929da4643d91c1b25153ce93))
* **e2e:** keep the composer install offline and assert the installed version ([138096f](https://github.com/NoiXdev/kontorfix/commit/138096f906b60c80cff6b8665b3d8b50ccc1cb02))
* **e2e:** make the composer install test distinguish a dist install from a git fallback ([289b6d7](https://github.com/NoiXdev/kontorfix/commit/289b6d730eed613a2a6689b266442a7084d397bb))
* **e2e:** raise the twine pin instead of freezing the fixture's setuptools ([d756b14](https://github.com/NoiXdev/kontorfix/commit/d756b14cbca46d3043f60421747b0fe65f8b6271))
* **e2e:** register the npm package the seeder never created ([4899a61](https://github.com/NoiXdev/kontorfix/commit/4899a619f08a39d91d6196eef26fbef2aeb476a5))
* **e2e:** reuse the shared npm auth-key derivation and tighten the PyPI version check ([f6e6f21](https://github.com/NoiXdev/kontorfix/commit/f6e6f217a004a226d38e595fd2cb8804ca3410ef))
* **e2e:** route the missing-context guard through fail() in bin/e2e ([fabf28c](https://github.com/NoiXdev/kontorfix/commit/fabf28c25d961058d619a94fad2a3cf4cabff7eb))
* **e2e:** seed the python package and cover both publish-based rows ([6f66594](https://github.com/NoiXdev/kontorfix/commit/6f665943880dd6177aae3e16402ec3d7092373ea))
* **e2e:** tighten the refusal assertion and centralize the npm auth key ([340b1cc](https://github.com/NoiXdev/kontorfix/commit/340b1cc3abb85d99e174aa346b1aaefecfe0eca7))
* **e2e:** use the read token for the pip install test, not the leftover publish one ([463e2c1](https://github.com/NoiXdev/kontorfix/commit/463e2c1fd24deafc76e578f88599eded5bf56aaf))
* **i18n:** unify German address form to formal Sie across user-facing text ([703cb78](https://github.com/NoiXdev/kontorfix/commit/703cb7814b33733e8d26aa8f7bb48119fbd7a084))
* **packages:** close a same-table slug race and correct guard docs ([c7837d2](https://github.com/NoiXdev/kontorfix/commit/c7837d2abadd8216a224e58eeeec28d39c55377a))
* **packages:** close the organization/registry slug claim race ([521a2ff](https://github.com/NoiXdev/kontorfix/commit/521a2ff1ae2505944786f56aff3cf70e6a233563))
* **packages:** compare python names PEP 503-normalised when refusing a shared collision ([7691aa6](https://github.com/NoiXdev/kontorfix/commit/7691aa659f130d87c501264847799ff74b37092b))
* **packages:** derive the repository-url scheme guard from config ([52be28e](https://github.com/NoiXdev/kontorfix/commit/52be28e0a3c1fe8150e62efdd1f5c9fd59bdbc69))
* **packages:** govern share-packages by operator-org maintainer, not admin ([e1cbca8](https://github.com/NoiXdev/kontorfix/commit/e1cbca880b7a3adf242dd1910ebbddc708230fd3))
* **packages:** re-seed the sync status on resync and say when polling gives up ([1e069d8](https://github.com/NoiXdev/kontorfix/commit/1e069d87088c2323800276d84b74ac766e99d845))
* **packages:** reconcile the sync status instead of waiting for a broadcast ([166ae97](https://github.com/NoiXdev/kontorfix/commit/166ae97a7b3b26cec7bea00ccd8504e759eaf3e4))
* **packages:** require SlugClaimGuard::claimRegistrySlug's organizationId ([07cc85d](https://github.com/NoiXdev/kontorfix/commit/07cc85db0a9d4acf18ea751c3277c17edf87948e))
* **portal:** ask the portal switch before the policy, so one surface has one answer ([82c4f23](https://github.com/NoiXdev/kontorfix/commit/82c4f23eda46971892f269350ca48a983c1c95cd))
* **portal:** bind the registry pages to the address and to what the registry serves ([df7f6fb](https://github.com/NoiXdev/kontorfix/commit/df7f6fbf1b6d30b1671f7ad380e4809abd4a429b))
* **portal:** bind token revocation to the addressed organization ([7b06717](https://github.com/NoiXdev/kontorfix/commit/7b06717e95d0b59c163d3c57d418a4fd89c0b7e1))
* **portal:** correct the number and the claim in the portal package copy ([430216a](https://github.com/NoiXdev/kontorfix/commit/430216ace9376569168d9d60f32db5134f7be471))
* **portal:** drop the package pivot so a wrong date cannot be read off it ([ad71dfa](https://github.com/NoiXdev/kontorfix/commit/ad71dfaaa20bd743b6899cb83e2af2e8cf6855d2))
* **portal:** gate the setup tab's publish offer and drop the last inline membership check ([c1ebbd9](https://github.com/NoiXdev/kontorfix/commit/c1ebbd9f301a3921588a15c658bd12261af8eb35))
* **portal:** give an account with no home organization a page instead of a 500 ([12aec2d](https://github.com/NoiXdev/kontorfix/commit/12aec2d3c23653ad65ee96cb20dd639e30d88385))
* **portal:** keep a registry hidden from the portal out of the package list ([4f75c07](https://github.com/NoiXdev/kontorfix/commit/4f75c07d2f5bdc046bd60434616465ee419d0138))
* **portal:** link a lapsed registry from the landing page too ([2e587c0](https://github.com/NoiXdev/kontorfix/commit/2e587c0fdbc54024908bcd7e8ec31e2a99c22a95))
* **portal:** mint tokens for the organization the portal addresses ([cf0a95f](https://github.com/NoiXdev/kontorfix/commit/cf0a95f6fc3d071819d5e05bd6e4c35530410b0e))
* **portal:** refuse a hidden registry in the controller, not only in the policy ([bae7eb7](https://github.com/NoiXdev/kontorfix/commit/bae7eb79973e2f62407630b614b8cd3f2b5d3b53))
* **portal:** refuse a hidden registry when minting, in the controller not the policy ([984ec35](https://github.com/NoiXdev/kontorfix/commit/984ec354d1cf2f267ee6ab8505a11e8070424f74))
* **portal:** require membership for the publish offer, not only administers() ([88391df](https://github.com/NoiXdev/kontorfix/commit/88391df30eeb561af51cd95e217f1b6cd4c2b768))
* **portal:** say which registries the lapsed note is about ([1a7ed69](https://github.com/NoiXdev/kontorfix/commit/1a7ed691b28e550117e0de4c089c73cb1004ead6))
* **portal:** scope the publish offer to the addressed organization ([15f8f83](https://github.com/NoiXdev/kontorfix/commit/15f8f837fe3dad9988653a66214945d57d5f4c75))
* **portal:** state the consequence for a package only some registries still serve ([2a85a45](https://github.com/NoiXdev/kontorfix/commit/2a85a4529d402a1f9d570e80464c3c4427074a80))
* **portal:** stop the portal reporting a lapsed assignment as live ([342d920](https://github.com/NoiXdev/kontorfix/commit/342d920353167f862e923634ec06cfb752548270))
* **registry:** answer HEAD on a legacy url like GET, not like a write ([823202f](https://github.com/NoiXdev/kontorfix/commit/823202fa9b93dbdd262cbc8dc10715deaee80ba6))
* **registry:** choose the resolvable package, not the first-sorted one ([a1aa768](https://github.com/NoiXdev/kontorfix/commit/a1aa7688467cd3c67f428b1679fcd034fa7b2fd3))
* **registry:** correct stale legacy-slug comments and test creation order ([11ca326](https://github.com/NoiXdev/kontorfix/commit/11ca32663b1a4dd4fb82d8e14168727baa0d6011))
* **registry:** freeze the pre-upgrade legacy address in groups.legacy_slug ([879ef49](https://github.com/NoiXdev/kontorfix/commit/879ef495fce3d714600432805f2ed34aaa0bf144))
* **registry:** keep suppressing the fallthrough for a lapsed shared assignment ([96b35de](https://github.com/NoiXdev/kontorfix/commit/96b35ded966f5b1e5a857d8dfef8e27c67d69983))
* **registry:** keep the legacy redirect correct under a subdirectory deployment ([d6fded6](https://github.com/NoiXdev/kontorfix/commit/d6fded67987be955d2bf2bc7d3873add4287f1c1))
* **registry:** refuse an ambiguous legacy slug and catch pip's per-project url ([2e2dd4f](https://github.com/NoiXdev/kontorfix/commit/2e2dd4f6f76c4cb770f94e48a626d101614edb14))
* **registry:** seek the registry by organization, and keep the slug namespaces apart ([6066e53](https://github.com/NoiXdev/kontorfix/commit/6066e539862d88e96bd3c7c612484411a655f44c))
* **seeder:** make the E2E composer package actually git-sourced ([d3ded89](https://github.com/NoiXdev/kontorfix/commit/d3ded8933118db3202a255f073c6ce5efe5977e2))
* **seeder:** refuse every environment but local/testing, and prove the guard fully ([de02248](https://github.com/NoiXdev/kontorfix/commit/de022484b95d373c805b31855140e45e60f93534))
* **setup:** keep the wizard from deriving an organization slug a registry already holds ([b80ae4a](https://github.com/NoiXdev/kontorfix/commit/b80ae4a4f2ea5c10e3bf7ac91e1d1f4e518ec4cc))
* **tests:** close three review minors on the PHPStan/Pest-plugin work ([5e42bfe](https://github.com/NoiXdev/kontorfix/commit/5e42bfe59a3a4f0acb48b5c5629e0f5d6fc7838d))
* **tests:** resolve genuine PHPStan level 6 findings under tests/ ([1225632](https://github.com/NoiXdev/kontorfix/commit/122563203734c83f498bcbcddeef0a4165452a7e))
* **ui:** address the reader as "Sie" on the portal's token surfaces ([bf1c9ee](https://github.com/NoiXdev/kontorfix/commit/bf1c9ee016deb67cd114786cc87c38df9864a078))
* **ui:** make the success toast dismissable and self-dismissing ([4053d9e](https://github.com/NoiXdev/kontorfix/commit/4053d9ed7ab1fe28dbb320f6f0e65a875751a0a4))
* **ui:** stop linking a package the operator is not allowed to open ([6e1a057](https://github.com/NoiXdev/kontorfix/commit/6e1a057c717340654fec8de860b2e0e0e35feb95))


### Performance Improvements

* **admin:** skip the organization list for a caller who administers every one ([15df89e](https://github.com/NoiXdev/kontorfix/commit/15df89e002310256b77b19a56ee18234abd31bd0))

## [0.8.0](https://github.com/NoiXdev/kontorfix/compare/v0.7.3...v0.8.0) (2026-09-02)


### Features

* **admin:** own a created package where its registries are owned ([da329f4](https://github.com/NoiXdev/kontorfix/commit/da329f4076823524a2f0851f075b7032d9b2d57e))
* **packages:** give a package an owning organization ([7213730](https://github.com/NoiXdev/kontorfix/commit/72137306c2b74d4918fe99d512794a9524ee5911))
* **packages:** scope the package name to its organization ([f6ddc25](https://github.com/NoiXdev/kontorfix/commit/f6ddc25c24bfa654181d0f8751dfd663c44cb61d))
* **registry:** resolve a package within the addressed organization ([aebffb7](https://github.com/NoiXdev/kontorfix/commit/aebffb72a0a2cf1b55d82007e7a06d9dcda3ccd9))
* **registry:** scope the dependency-confusion guard to the organization ([a56b2da](https://github.com/NoiXdev/kontorfix/commit/a56b2daac005b0dcbba1838728e393baa69685f1))


### Bug Fixes

* **admin:** refuse deleting an organization that still owns packages ([2191334](https://github.com/NoiXdev/kontorfix/commit/21913345b12e8e9ccfc1095c067f6c72fd8e99d9))
* **api:** refuse deleting an organization that still owns packages ([17da89d](https://github.com/NoiXdev/kontorfix/commit/17da89dad63ed8f410805363816bd8c67f9c64a7))
* **migrations:** report the org-less registry before the ownerless package ([8205adc](https://github.com/NoiXdev/kontorfix/commit/8205adc2205fc75e56592bd128cb61480b581c42))
* **policies:** stop GroupPolicy::view from crashing on a null organization_id ([6ec70c5](https://github.com/NoiXdev/kontorfix/commit/6ec70c5eb83148fa2814a6b10314770178aec116))
* **registry:** keep the organization null-guard truthful in RegistryAccessService ([b8e9053](https://github.com/NoiXdev/kontorfix/commit/b8e9053d905e0345ab9c80340c4744de64ca1aa4))
* **registry:** refuse cross-organization package assignments at migration time ([5ed6f4f](https://github.com/NoiXdev/kontorfix/commit/5ed6f4fea501fb8a49dcddb8c3e0cfae6b8ccc21))
* **registry:** scope the registry access service to the addressed organization ([db677fc](https://github.com/NoiXdev/kontorfix/commit/db677fc46bb5a6fb6969c3a9c1207ecb12484003))
* **tests:** pair factory packages with their registry's organization ([35a1965](https://github.com/NoiXdev/kontorfix/commit/35a196569f101363b82555a373ab5361692867ab))

## [0.7.3](https://github.com/NoiXdev/kontorfix/compare/v0.7.2...v0.7.3) (2026-09-02)


### Bug Fixes

* **admin:** send a submitted create form somewhere that shows the result ([c5a7047](https://github.com/NoiXdev/kontorfix/commit/c5a70472a8d29ac170ae923317ad185c7fd6c883))
* **probe:** authenticate the manifest read and stop hiding when it fails ([e779888](https://github.com/NoiXdev/kontorfix/commit/e77988826335c8070c20ee0b06d0863fb223d02e))

## [0.7.2](https://github.com/NoiXdev/kontorfix/compare/v0.7.1...v0.7.2) (2026-09-02)


### Bug Fixes

* **admin:** allow toggling trusts_email_claim on existing OIDC providers ([a6d5e03](https://github.com/NoiXdev/kontorfix/commit/a6d5e039715c22ca46315aec5a4b1df3336e4374))
* **admin:** keep upstream credentials out of the session and say so in the form ([522941a](https://github.com/NoiXdev/kontorfix/commit/522941addfd6653416b6d12c618fc176f92db64f))
* **admin:** redact upstream mirror credentials from the console ([d850492](https://github.com/NoiXdev/kontorfix/commit/d850492552ce79f0014be9081cd691c16649a621))
* **admin:** surface the real reason a package probe failed ([5cc230f](https://github.com/NoiXdev/kontorfix/commit/5cc230f6ac3968704ef80ac7710f795cee439913))
* **auth:** gate OIDC email-claim auto-linking behind per-provider trust ([11e99dd](https://github.com/NoiXdev/kontorfix/commit/11e99dd9be6616f7cdfdd9bcfcfcbdd26515bb37))
* **logging:** rotate by default, keep the suite out of the dev log, cap Docker logs ([94d8634](https://github.com/NoiXdev/kontorfix/commit/94d8634d524c0ab1e4ba38724a54f7f8dc130d5c))

## [0.7.1](https://github.com/NoiXdev/kontorfix/compare/v0.7.0...v0.7.1) (2026-08-27)


### Features

* **admin:** resync a package from its detail page ([84624cf](https://github.com/NoiXdev/kontorfix/commit/84624cf2b772fc0d379ddf44140667af9c9a6247))
* **vcs:** self-heal a foreign-owned git mirror by displacing it instead of failing forever ([4dfda2a](https://github.com/NoiXdev/kontorfix/commit/4dfda2ac3187de929e936fd2ab37d65e9a45e373))


### Bug Fixes

* **0.7.1:** address whole-branch review findings across resync, mirrors, and host trust ([483c3d4](https://github.com/NoiXdev/kontorfix/commit/483c3d42958a5d5de7440a7272d48f7690faab6a))
* **http:** let the health endpoint answer under any host ([59a9bf0](https://github.com/NoiXdev/kontorfix/commit/59a9bf0296357e82b9840c79260230e99db34727))
* **vcs:** abort a contended mirror sync instead of racing it, and stop shaving the lock TTL ([711489b](https://github.com/NoiXdev/kontorfix/commit/711489b19fb56137e6ce1f891d4bced60bbba060))
* **vcs:** close round-six's two Important findings and three cheap Minors ([a5a6fa1](https://github.com/NoiXdev/kontorfix/commit/a5a6fa1e8138a008c3e58be83a595827687b61a7))
* **vcs:** pin mirror check to its path and never delete on uncertainty ([e847067](https://github.com/NoiXdev/kontorfix/commit/e8470678c1790a5024bc982b12e6e12cb8a9d576))
* **vcs:** re-clone an unusable mirror and name a foreign owner ([0f0d49c](https://github.com/NoiXdev/kontorfix/commit/0f0d49c8ff3e036670e1a139a57c40dade8ed736))
* **vcs:** size the mirror lock timings against the work they guard ([8fc8b69](https://github.com/NoiXdev/kontorfix/commit/8fc8b69750b51976dca8a565d5955301974d10a4))
* **vcs:** split the mirror lock budget by caller and close the kill paths ([bd73166](https://github.com/NoiXdev/kontorfix/commit/bd73166b9512bbc021bc6cf7ccc5e3a56bcf30c3))

## [0.7.0](https://github.com/NoiXdev/kontorfix/compare/v0.6.0...v0.7.0) (2026-08-20)


### Features

* **activity:** add a detail dialog showing changed fields and the raw payload ([665f375](https://github.com/NoiXdev/kontorfix/commit/665f37529d9c4ca4baeb7602b8097320e0caa91d))
* **activity:** add a JSON viewer that renders values as escaped text ([c37f120](https://github.com/NoiXdev/kontorfix/commit/c37f1203edcde454c01f37b607c484d721bc2e3d))
* **activity:** add a validated page size and a newest/oldest direction toggle ([e1347ac](https://github.com/NoiXdev/kontorfix/commit/e1347ac0eac79dab9a343c1de326bc600dd8c29c))
* **activity:** group log entries by day as tested logic ([40f27eb](https://github.com/NoiXdev/kontorfix/commit/40f27ebb035114d38f7e478e352fa50135fa6859))
* **activity:** replace the activity list with a timeline grouped by day ([bdbae7c](https://github.com/NoiXdev/kontorfix/commit/bdbae7c30ae6eaa4582f04deae6f0b23e47e7b4d))
* **admin:** choose a notification cadence per organization ([7a72038](https://github.com/NoiXdev/kontorfix/commit/7a720385f145ab715f769234e1b3dd7c3ad0160c))
* **admin:** let an operator retire a package from its detail page ([c748e6c](https://github.com/NoiXdev/kontorfix/commit/c748e6c75f4c083a0c3a9b9873982763d0a520e4))
* **admin:** manage notification recipients and their subscriptions ([244a407](https://github.com/NoiXdev/kontorfix/commit/244a4070206c42c0af4cee8630eaa11303c4f42b))
* **admin:** move both webhook creation forms onto their own pages ([abfa77d](https://github.com/NoiXdev/kontorfix/commit/abfa77d79bf3eb066dd97a4d2e5882624de483b5))
* **admin:** move the provider, token and package forms onto their own pages ([34bc5c5](https://github.com/NoiXdev/kontorfix/commit/34bc5c57ed29ad00d6c5c0e4722b0978a25a7ddf))
* **admin:** move the user create and edit forms onto their own pages ([c2fb3ee](https://github.com/NoiXdev/kontorfix/commit/c2fb3ee0b2522050523e5f2f08810aa50cb5432a))
* **admin:** move upstream and git-credential forms onto their own pages ([35fa3cd](https://github.com/NoiXdev/kontorfix/commit/35fa3cd5443639373032cb284fe1bd5dc4c86202))
* **api:** expose and set package abandonment over the v1 API ([4b06e59](https://github.com/NoiXdev/kontorfix/commit/4b06e594df16dc8263537c231886a5adadb7a5f4))
* **auth:** implement MustVerifyEmail so the verification gate actually gates ([4c69eb0](https://github.com/NoiXdev/kontorfix/commit/4c69eb0c159b51296b067037d32deda0c3b318c5))
* **composer:** mark abandoned packages in the metadata document ([24b50a0](https://github.com/NoiXdev/kontorfix/commit/24b50a084446bedb7d17436ce152d911cbe34d6a))
* **docs:** let an operator decline the third-party API browser ([d3614ec](https://github.com/NoiXdev/kontorfix/commit/d3614ec52e7a6d017c7c7b8132e61efafd7d9921))
* **listings:** add a sortable, filterable DataTable and use it for users ([9c8ded5](https://github.com/NoiXdev/kontorfix/commit/9c8ded5bff61d637879727f0d6f739c4c841b2f4))
* **listings:** sort and filter credentials, robots, tokens and upstreams ([53d7b49](https://github.com/NoiXdev/kontorfix/commit/53d7b49ddd87a3c357c5be5222497493bbe4c710))
* **listings:** sort and filter domains, organizations, groups and providers ([e8ef126](https://github.com/NoiXdev/kontorfix/commit/e8ef1260d0cbfd949ab47edbfa4c3282aca2fcd5))
* **listings:** sort and filter webhooks, the portal registry and token settings ([1fbba72](https://github.com/NoiXdev/kontorfix/commit/1fbba72a30654650488f6a332bd8aa9fdbc97232))
* **listings:** sort packages and activity server-side behind a column whitelist ([03e1a6c](https://github.com/NoiXdev/kontorfix/commit/03e1a6c21eef18a70c23e8b763bfc56791a85e9e))
* **notifications:** add recipients, recorded events and a per-organization cadence ([3b41d53](https://github.com/NoiXdev/kontorfix/commit/3b41d5353e894c353ff843108817a900d8dbee06))
* **notifications:** add the event taxonomy and the digest folding rule ([a059fcc](https://github.com/NoiXdev/kontorfix/commit/a059fcc8039d4d70065e2b3aa8ca8a4843c2d455))
* **notifications:** record sync and webhook failures for the digest ([18d3748](https://github.com/NoiXdev/kontorfix/commit/18d374844da0aafa9a74940cc23044f614ae2862))
* **notifications:** send a folded failure digest per recipient ([9cb42a3](https://github.com/NoiXdev/kontorfix/commit/9cb42a309e4afe351c2c2cb73065698a3d0cc42f))
* **npm:** deprecate every version of an abandoned package ([b3a55fc](https://github.com/NoiXdev/kontorfix/commit/b3a55fcbe4f1fd3d7bf8a93ae532c75275ef6632))
* **packages:** add a column for the rendered project readme ([1162696](https://github.com/NoiXdev/kontorfix/commit/11626961e2efd8add353303756094775ed1d09de))
* **packages:** add the value object that words an abandonment ([b6429df](https://github.com/NoiXdev/kontorfix/commit/b6429dfe7e069212296869672fd723b5cd2e9e24))
* **packages:** convert existing npm git-mirror packages to publish ([6f0ca7b](https://github.com/NoiXdev/kontorfix/commit/6f0ca7bd5d7b6cdfedcf804e8a7e50f19cdc6e6a))
* **packages:** make the enum decide which source modes a type may use ([c32a4e9](https://github.com/NoiXdev/kontorfix/commit/c32a4e9b303c4d0139d5b6cab8461f5e890e7e64))
* **packages:** order package versions semantically for both detail pages ([62b71b2](https://github.com/NoiXdev/kontorfix/commit/62b71b207c3a5810ee8dda5a54434e8d516eda98))
* **packages:** reject the git-mirror mode for npm on both create paths ([e951562](https://github.com/NoiXdev/kontorfix/commit/e951562e8d25e363d7c0a2401cfdc607ad2bf488))
* **packages:** store an abandonment with its replacement and reason ([8ab60c7](https://github.com/NoiXdev/kontorfix/commit/8ab60c7f691ed2b0d47bc2b860733c49f2cee03f))
* **pypi:** publish a PEP 792 project status for abandoned packages ([c8bdeda](https://github.com/NoiXdev/kontorfix/commit/c8bdeda022bedcd2eca6c65c9cc0befd5fbb3e55))
* **pypi:** serve the Simple API at version 1.1 ([1c0490c](https://github.com/NoiXdev/kontorfix/commit/1c0490cbdeba1103bfc7d6558805836fc64c1ccf))
* **setup:** scope the npm snippet and show both registry addresses ([527c2e1](https://github.com/NoiXdev/kontorfix/commit/527c2e1bee6c95674b60fc026b8fd1ce32c20cd9))
* **sidebar:** keep nav sections collapsed unless they hold the current page ([7eb93d9](https://github.com/NoiXdev/kontorfix/commit/7eb93d91edb610445f297f97d1e81528af0d2450))
* **sync:** store the project readme without ever failing a sync over it ([93e6dda](https://github.com/NoiXdev/kontorfix/commit/93e6ddab8349902641c06ccccbfb9283fff395d4))
* **types:** enforce Ziggy route names and params at compile time ([92ab2d2](https://github.com/NoiXdev/kontorfix/commit/92ab2d2678f3ac33017c1cf6826db6c8f969752e))
* **ui:** offer only the source modes a package type actually allows ([1b9e678](https://github.com/NoiXdev/kontorfix/commit/1b9e678d242f9f889800306196433ab1534d6e22))
* **ui:** replace boolean checkboxes with the Switch component ([6c2f896](https://github.com/NoiXdev/kontorfix/commit/6c2f89632ffdba093ec49f8ecceb332967488866))
* **ui:** replace the collapsing version list with a version selector ([7cdea9a](https://github.com/NoiXdev/kontorfix/commit/7cdea9a2349b5f4a65fb334326e6ea7b6d4aba42))
* **ui:** show the project readme on both package detail pages ([4331e3c](https://github.com/NoiXdev/kontorfix/commit/4331e3c5fc311743079aac0feced6acf94e25b1f))
* **vcs:** locate a project readme in the bare mirror ([112b416](https://github.com/NoiXdev/kontorfix/commit/112b416542808a68af888d48ed46a3166ac6090c))
* **vcs:** render a repository readme to sanitized html ([d4bb958](https://github.com/NoiXdev/kontorfix/commit/d4bb9581f8dc5ebc9941a3ad5b73e3c2b4b72508))
* **webhooks:** announce a delivery failure once, after the last attempt ([ba0d555](https://github.com/NoiXdev/kontorfix/commit/ba0d5556bec3bbf20ffc532a8150e8100bbc3aa2))


### Bug Fixes

* **2fa:** gate two-factor enrollment behind password confirmation ([5db67a5](https://github.com/NoiXdev/kontorfix/commit/5db67a54c634e29729a74757483bb6559c36cc42))
* **admin:** bind the package group checkboxes to the checked event, not modelValue ([7cdccfd](https://github.com/NoiXdev/kontorfix/commit/7cdccfd169c7e65da1dd46e724a5db8171f8017d))
* **admin:** give the repository probe a budget, a record and one non-distinguishing error ([d0e7076](https://github.com/NoiXdev/kontorfix/commit/d0e70767c510dc6cc1b150f190c19bbe70158839))
* **admin:** keep three query-string ids away from the Postgres uuid comparison ([d03b9b0](https://github.com/NoiXdev/kontorfix/commit/d03b9b0d6880bba6ca0a717e1e140aa343d69d4a))
* **admin:** pass the user form via provide/inject instead of a prop ([bc90a99](https://github.com/NoiXdev/kontorfix/commit/bc90a992cd5e490080c6c467ce4fed57e0beeeda))
* **api-keys:** bound a successor key by the key that minted it ([f56096f](https://github.com/NoiXdev/kontorfix/commit/f56096fa879801d3c773d990c986a91be8e3d91b))
* **api:** clamp per_page on the five /api/v1 collections at both ends ([d8c6236](https://github.com/NoiXdev/kontorfix/commit/d8c6236e1f384ef42432d8b29d94d59be87356a2))
* **api:** close the orphan-claim hole the web half already closed ([dddc4f8](https://github.com/NoiXdev/kontorfix/commit/dddc4f833f13407661ad1b44d86078a84f426dfa))
* **api:** end the self-renewing chain a never-expiring API key could mint ([a4aa8da](https://github.com/NoiXdev/kontorfix/commit/a4aa8da12178bb310f1ad2e1b995a76686405dfe))
* **api:** replace the wildcard CORS default with the instance's own origin ([f732189](https://github.com/NoiXdev/kontorfix/commit/f732189466306b56f4df97f2f340216c28f6f5d0))
* **api:** stop a leaked super-admin key from moving an account's reset channel ([02245c3](https://github.com/NoiXdev/kontorfix/commit/02245c3db8c7611aa340ac340d500e142d94c0ec))
* **auth,admin:** restore the password label's for and the header breadcrumbs ([ffcd9ea](https://github.com/NoiXdev/kontorfix/commit/ffcd9ea26160424959bddae3471bd07a40dd3309))
* **auth:** add an account-scoped counter to the login throttle ([65be613](https://github.com/NoiXdev/kontorfix/commit/65be613f364c95c41ee5ae14ecd26badac283a88))
* **auth:** bound account-targeted password guessing without a lockout button ([a0f1af7](https://github.com/NoiXdev/kontorfix/commit/a0f1af778d76ab5ff5412dc4a14b9bfd9d88940e))
* **auth:** derive the login timing dummy from the active hasher ([206a04e](https://github.com/NoiXdev/kontorfix/commit/206a04eabd8663a0f3c9817356e0810bd708b963))
* **auth:** evict other sessions on password change and reset ([55e8eb1](https://github.com/NoiXdev/kontorfix/commit/55e8eb1401903ddeb2047f575bdf325028efa791))
* **auth:** give the password-confirmation account bucket the power to refuse ([795e26f](https://github.com/NoiXdev/kontorfix/commit/795e26f5c1aafe928b44bd8b872d2073b095829f))
* **auth:** give the reset-completion endpoint its own throttle bucket ([54b0720](https://github.com/NoiXdev/kontorfix/commit/54b07206bb1d4a12cb8b8816bfd83ae168ff4314))
* **auth:** make one email address mean one account, whatever its case ([1c8a936](https://github.com/NoiXdev/kontorfix/commit/1c8a9362031740bab5d7150f4bb2759dd0364668))
* **auth:** make the login delay pool pace guesses instead of switching off ([866b635](https://github.com/NoiXdev/kontorfix/commit/866b635ec395fe08915a64c53c1ba62bb6bccdd4))
* **auth:** make the password-confirmation gate satisfiable without a password ([1be1209](https://github.com/NoiXdev/kontorfix/commit/1be1209b0b3614cc111a734b8a0d34b744801f8f))
* **auth:** meter every password comparison, not just the confirm screen ([bd07cb4](https://github.com/NoiXdev/kontorfix/commit/bd07cb4b66abda622f9f4d248f5ebdbdeb882a7f))
* **auth:** narrow the password-confirmation window from three hours to fifteen minutes ([a46063a](https://github.com/NoiXdev/kontorfix/commit/a46063ad25cacece1d15d5f9228757f5bf2b052b))
* **auth:** rate limit POST /register ([9f63a23](https://github.com/NoiXdev/kontorfix/commit/9f63a233159b1c54c7857d3180deeca716727b75))
* **auth:** rate limit the password-reset endpoints ([1a9c5c3](https://github.com/NoiXdev/kontorfix/commit/1a9c5c36be00d9187f6234cccfbb309c4d8ef2df))
* **auth:** stop reset-password from confirming whether an address exists ([d7ddf78](https://github.com/NoiXdev/kontorfix/commit/d7ddf7854ae0a20e6dda63c4a38df7f7c65d28bf))
* **auth:** stop the account login counter from refusing a correct password ([bebca80](https://github.com/NoiXdev/kontorfix/commit/bebca808b95be63d1d90c71eb981c400edef3483))
* **auth:** throttle, log and correctly scope the password-confirmation gate ([95f7b53](https://github.com/NoiXdev/kontorfix/commit/95f7b5346178bfdf6ec6cda5dc8e224ccb9f03cf))
* **auth:** write a record for failed and throttled authentication ([77532ea](https://github.com/NoiXdev/kontorfix/commit/77532ea685a3af2effcd823dd52a966641863f46))
* **broadcast:** compare UUID keys as strings on the private user channel ([df69480](https://github.com/NoiXdev/kontorfix/commit/df69480833bc20f3dedd4ff0c7ac692d739a82ab))
* **broadcast:** do not subscribe to the operator channel without the right to ([bb88eca](https://github.com/NoiXdev/kontorfix/commit/bb88eca432651e5b44083b88f14861f5a714f8a0))
* **broadcasting:** stop the reverb guard from crash-looping the shipped compose ([e834c65](https://github.com/NoiXdev/kontorfix/commit/e834c650dfcbea929bd0123e2aace8107fdc5bef))
* **broadcast:** refuse a websocket server running on the published app secret ([e20cfdd](https://github.com/NoiXdev/kontorfix/commit/e20cfdd16c253485c6e51fcf1e504f50bd989c45))
* **broadcast:** restrict the operator channel to super-admins ([8cd4191](https://github.com/NoiXdev/kontorfix/commit/8cd4191364b390c1c0597696bfd65cbca35f52ae))
* **ci:** widen the runtime-props gate to every component, not just ui/ ([2514b78](https://github.com/NoiXdev/kontorfix/commit/2514b785a079c64fa083a9388a1e9ece2dffa3fd))
* **composer:** strip an abandoned key the tag manifest tried to plant ([b30eede](https://github.com/NoiXdev/kontorfix/commit/b30eede34e33d4625d772f8e4fea84e2a4d00d3f))
* **config:** stop a scheme-less APP_URL from switching off every host control at once ([fd36eb3](https://github.com/NoiXdev/kontorfix/commit/fd36eb3ecff23fa5ba53a8358856b593ce2e76d7))
* **credentials:** gate every credential-minting route, not just settings ([161627b](https://github.com/NoiXdev/kontorfix/commit/161627b6801c6d80e5d543718685ba477b9fe8bc))
* **credentials:** gate registry tokens and API keys behind password confirmation ([d55b18f](https://github.com/NoiXdev/kontorfix/commit/d55b18fd1681dc1a114c2341a4eef49e9d7585f8))
* **deps:** declare the php floor the lockfile actually requires ([fb14a48](https://github.com/NoiXdev/kontorfix/commit/fb14a486ee1e3482fe0982c03a0ef0e051e6e29e))
* **docker:** give the scheduler the artifacts volume it prunes ([45bfa0c](https://github.com/NoiXdev/kontorfix/commit/45bfa0ce0b254439852cd92e2f2a8b87106c6899))
* **docker:** ignore the Vitest config and its test files ([a51e8e2](https://github.com/NoiXdev/kontorfix/commit/a51e8e22b18206bcff542f016dcb4688ae2d4b51))
* **docker:** make the build context an explicit decision instead of a stale list ([a70de56](https://github.com/NoiXdev/kontorfix/commit/a70de56c67ad5ba7254f3b37d3f4df40841eec23))
* **docker:** run the container as www-data instead of root ([49278a9](https://github.com/NoiXdev/kontorfix/commit/49278a93c2b2fe0a985dfee671f8001e15f71905))
* **docker:** stop publishing the app and reverb ports and document the hardening env ([42d7483](https://github.com/NoiXdev/kontorfix/commit/42d7483ea70042033a6ff84d1af0dc0d70b4e08d))
* **docs:** keep the api-browser switch from leaking out of its own test ([b0e0cf0](https://github.com/NoiXdev/kontorfix/commit/b0e0cf0559eb2ff7e2cbaa415a5f769f36aad7e8))
* **domains:** reserve registry hostname attachment for the instance operator ([c90fa97](https://github.com/NoiXdev/kontorfix/commit/c90fa976173f5a579d229dcc2a9e3c6711bb1b34))
* **forms:** correct v-model target types across admin forms ([c0b0e99](https://github.com/NoiXdev/kontorfix/commit/c0b0e9979df52c52eecd11e7eebd6a91e30dc839))
* **frontend:** drop stale tailwind.config.js references ([ed4447e](https://github.com/NoiXdev/kontorfix/commit/ed4447eee4d882c705300cf2053bbb919070e0f9))
* **frontend:** keep tailwind-merge in dependencies, where cn() needs it ([9c3c642](https://github.com/NoiXdev/kontorfix/commit/9c3c642313ed498214446787e908bbbcd447bac1))
* **frontend:** use Tailwind 4 syntax for custom properties in arbitrary values ([000c334](https://github.com/NoiXdev/kontorfix/commit/000c334c9f4d942818c85b8e96bb5b91359d12fc))
* **groups:** match the Kunde/Org filter on organization_id, not name ([463a95d](https://github.com/NoiXdev/kontorfix/commit/463a95d2f08a30d4b28edc9f689f1facf9a210e5))
* **groups:** reject cross-tenant package ids on every attach path ([5e729cd](https://github.com/NoiXdev/kontorfix/commit/5e729cd6a117ace1124315cc4f5c19c7d4ba9d3f))
* **headers:** apply security headers to the stateless routes and add an enforcing CSP ([cbecef6](https://github.com/NoiXdev/kontorfix/commit/cbecef6763b52e7a533aecbd7ec914ff8ca439bf))
* **headers:** keep the documented enforcing CSP from blanking two operator pages ([747d9cb](https://github.com/NoiXdev/kontorfix/commit/747d9cbe555e59f708c7d018633c9e162dce9df9))
* **headers:** name the websocket origin in the CSP instead of allowing every host ([cd5dea1](https://github.com/NoiXdev/kontorfix/commit/cd5dea1245b7b2993fd34c9e1ffb3313434bafb5))
* **health:** serve /up ourselves instead of Laravel's CDN-loading health page ([774df3a](https://github.com/NoiXdev/kontorfix/commit/774df3aee1bed43bf72849fdfa4fdc5c5f1071e5))
* **http:** decide the generated-URL root per request instead of pinning it at boot ([e7bb1e2](https://github.com/NoiXdev/kontorfix/commit/e7bb1e2833d4d9b115b62e1ec9825cd020e4cd6d))
* **http:** stop the Host header from choosing where a reset link points ([ab88a70](https://github.com/NoiXdev/kontorfix/commit/ab88a70538dbcc1ef6259c11f99d0e27e25a7583))
* **inertia:** redact this application's own secrets from devtools recordings ([d1949ba](https://github.com/NoiXdev/kontorfix/commit/d1949ba206729ddb30e8bd8bf3499c038b639649))
* **kontorfix:** align GroupSheet's local Pkg type with PackagePicker's ([3a550a0](https://github.com/NoiXdev/kontorfix/commit/3a550a0ab1f95f84c62786b5ae06577f62ef8876))
* **listings:** fix DataTable's prop mutation and loosen the row-type constraint ([49d470d](https://github.com/NoiXdev/kontorfix/commit/49d470d1f6bf450f87174f8cd1e26ed2b73497c6))
* **listings:** restore empty-state markup and honour sortAs: number ([2f99488](https://github.com/NoiXdev/kontorfix/commit/2f99488f111c55479d589e12decb99f069b72592))
* **mail:** keep the configured default when a setting has no mailer ([2984458](https://github.com/NoiXdev/kontorfix/commit/2984458faf43e1b9fec565718583ddb912574836))
* **notifications:** close the whole-branch review findings on the failure digest ([db503f5](https://github.com/NoiXdev/kontorfix/commit/db503f59886c78c2b02d5c0c1e499a663f798b56))
* **notifications:** deliver failure digests per recipient, not per event ([996cb8e](https://github.com/NoiXdev/kontorfix/commit/996cb8ecd96f8dc48f7acc71a7c451d71d1f8cc7))
* **notifications:** isolate the delivery insert and close review minors ([474014b](https://github.com/NoiXdev/kontorfix/commit/474014b0c0dff72ef715326c16347eeb70e0a5a9))
* **oidc:** block auto-link for accounts privileged from any source ([bc43aa8](https://github.com/NoiXdev/kontorfix/commit/bc43aa820a2a0e5bc9869128555dbbf00f87cde5))
* **oidc:** match an asserted address case-insensitively ([ac704c7](https://github.com/NoiXdev/kontorfix/commit/ac704c7c7c3e4c204ef82d9b2dbf92da7862c1a1))
* **packages:** answer a disallowed source mode in German ([5ac9761](https://github.com/NoiXdev/kontorfix/commit/5ac97614e938b92a66fa0349b81e6684c9f46532))
* **packages:** authorize git_credential_id on every create path ([a2c7d92](https://github.com/NoiXdev/kontorfix/commit/a2c7d92e3a54d1debd74c36822f21b3a07d9b3ff))
* **packages:** bind the inline repository token to a port, not just to a hostname ([ff2daad](https://github.com/NoiXdev/kontorfix/commit/ff2daad21ab15e04829645e6bf5bc7e3aea3d5a3))
* **packages:** cover portal version ordering and correct a comment ([b9bec48](https://github.com/NoiXdev/kontorfix/commit/b9bec48a1be075c0d528e2e29748c2788e4eac7b))
* **packages:** create a quick-added package into its registry, not into limbo ([eca8723](https://github.com/NoiXdev/kontorfix/commit/eca87237a462562ab6269fc979399de75f1f3c38))
* **packages:** fix sync error messages and gate resync dispatch by source ([f05a99a](https://github.com/NoiXdev/kontorfix/commit/f05a99ad0251836de515e8491d11d1366aa535bf))
* **packages:** keep a git-sourced package's repository url required on update ([f2ec731](https://github.com/NoiXdev/kontorfix/commit/f2ec73186311c30d14a492d3259c8b86151e5111))
* **packages:** make the remove-the-repository-url remedy possible ([c6cefb4](https://github.com/NoiXdev/kontorfix/commit/c6cefb4935e7753e84c4a355ab6bb56189bf1a87))
* **packages:** refuse creating a package into no registry at all ([05043f2](https://github.com/NoiXdev/kontorfix/commit/05043f2edf45b507693e58b2f8965c891c7f4622))
* **packages:** state npm publish-only as a decision, not a universal fact ([269cc41](https://github.com/NoiXdev/kontorfix/commit/269cc4142fe10c21d1fa5209264f54b290603cf1))
* **packages:** stop a registry-less package being claimable by any tenant ([da0adba](https://github.com/NoiXdev/kontorfix/commit/da0adbae113d5440bda95e7ff86ad38aa70300b4))
* **packages:** stop recommending an impossible remedy and stop reporting a declined resync as success ([83b6eaf](https://github.com/NoiXdev/kontorfix/commit/83b6eaf87454e3779aa2cb64e0ca874fffae964f))
* **packages:** stop repository_url reaching the operator tier and the audit log unredacted ([3000326](https://github.com/NoiXdev/kontorfix/commit/30003268f24f576fe0fdb06cc999eca454265c64))
* **packages:** stop the package detail page listing foreign registries ([2532da4](https://github.com/NoiXdev/kontorfix/commit/2532da4e2f21be632fe681d21eeee931cb4dde30))
* **packages:** unbreak composer creation and apply source_mode on the api path ([c138a37](https://github.com/NoiXdev/kontorfix/commit/c138a37113404d6453863921189d2ad79d0ea0ca))
* **packages:** withhold a git PAT in repository_url from member tier ([2d8d95a](https://github.com/NoiXdev/kontorfix/commit/2d8d95a467ff9b67b3c063d1477d17475a8cdf5e))
* **portal:** stop pre-filtering the registry package list server-side ([509e5c7](https://github.com/NoiXdev/kontorfix/commit/509e5c7b29f3368036280f52f599f9742ba55980))
* **profile:** never clear the email verification without delivering a challenge ([9543e46](https://github.com/NoiXdev/kontorfix/commit/9543e4642f9f0329feee84af58747979619ff91b))
* **registry:** apply the artifact size cap to the bytes as they arrive ([238a829](https://github.com/NoiXdev/kontorfix/commit/238a829857840ceb86264c798e1f6e91b6d80246))
* **registry:** close the malformed-id 500 that the UUID pin left open ([23d2a24](https://github.com/NoiXdev/kontorfix/commit/23d2a241b355ecd3953505cf6c61db5044b6ca4a))
* **registry:** invalidate personal tokens on deprovisioning and allow an expiry ([8a79a30](https://github.com/NoiXdev/kontorfix/commit/8a79a30ac375763319818e98833235ec8898a480))
* **registry:** keep a proxy artifact key inside the upstream it belongs to ([4c4f736](https://github.com/NoiXdev/kontorfix/commit/4c4f73656f53a8e8aea40d57f6d31d11aa63a1bf))
* **registry:** refuse a relative path component in a proxied package name ([90a485f](https://github.com/NoiXdev/kontorfix/commit/90a485fde1cf8a1ecfe337f318e1c22ce01d3661))
* **registry:** refuse a relative path component in a pypi project name too ([8683e87](https://github.com/NoiXdev/kontorfix/commit/8683e8718c1133d3d370c1f28a26cd3c60b74dc6))
* **registry:** revoke instead of delete, and only on real deprovisioning ([d51bd60](https://github.com/NoiXdev/kontorfix/commit/d51bd60738fd76dbe4777328ac791018c8368aa1))
* **registry:** stop the pypi fallthrough disclosing the mirror credential ([eebb242](https://github.com/NoiXdev/kontorfix/commit/eebb242d51b8a8f89d718c9e407aa53ce948261c))
* **settings:** give passwordless accounts a way to disable 2FA and delete themselves ([45451b9](https://github.com/NoiXdev/kontorfix/commit/45451b97e090fa651e8ea77a046bfa255e28bf95))
* **settings:** re-prove the password before moving the account's recovery address ([a07a914](https://github.com/NoiXdev/kontorfix/commit/a07a9144b8d68b91cbc7e5241d38c55533b82eec))
* **setup:** fail closed when the first-run token is missing or unreadable ([be62f1b](https://github.com/NoiXdev/kontorfix/commit/be62f1bd8a3239743fb114c46d292c8be1c79b4b))
* **setup:** read the first-run token from the body, not from the query bag ([6c6028a](https://github.com/NoiXdev/kontorfix/commit/6c6028a0f3afbd41750bf6883a2eb59c5e20cc7e))
* **setup:** take the first-run token out of the URL and into a POST body ([b70d8b9](https://github.com/NoiXdev/kontorfix/commit/b70d8b94120e4b7144024e1ac36c4a7331145732))
* **ssrf:** close the four IPv4 ranges filter_var leaves open ([14edfed](https://github.com/NoiXdev/kontorfix/commit/14edfed2df0bb628459caa33b42efddc9bae7fd2))
* **ssrf:** fail closed when the outbound address policy cannot resolve a host ([a87e960](https://github.com/NoiXdev/kontorfix/commit/a87e9607801cf9a5e21bce18656e43e09dcc2a2b))
* **support:** split DigestLine into its own PSR-4-mapped file ([676e52c](https://github.com/NoiXdev/kontorfix/commit/676e52cce7ece40e1ad89036308db6ecfbd18929))
* **sync:** clear readme_html when the repository no longer has a readme ([8d76752](https://github.com/NoiXdev/kontorfix/commit/8d767520d5e76a065ea1b65544a68b521495bb3a))
* **sync:** refuse a package the job should never git-sync ([c9118f9](https://github.com/NoiXdev/kontorfix/commit/c9118f9273ae2469b5be7478a7e355be9c8be70f))
* **tests:** give each checkout its own database and temp directory ([27da83c](https://github.com/NoiXdev/kontorfix/commit/27da83c4f69377dcacfca195c2e60d440313fb2a))
* **tests:** match `**` at any depth in the .dockerignore matcher ([ff9d8bf](https://github.com/NoiXdev/kontorfix/commit/ff9d8bfd697160e7afb34a567a7ebab10fbc2dc3))
* **tests:** pin the activity whitelist test to sort key and row order, not echoed params ([dc4e06c](https://github.com/NoiXdev/kontorfix/commit/dc4e06c7cbaa0db1468646d99080010223e20d29))
* **tokens:** restrict publish registry tokens to org admins/maintainers ([0b2fb4d](https://github.com/NoiXdev/kontorfix/commit/0b2fb4d8558ef3a51307b54d7444830f6dbe4ad0))
* **tokens:** scope shared-token revocation to the owning organization ([6a050bc](https://github.com/NoiXdev/kontorfix/commit/6a050bc27bce7a9460fd25f1958b713bbf4290db))
* **ui:** render the intended element instead of falling back to a div ([47f2047](https://github.com/NoiXdev/kontorfix/commit/47f2047386d91c933ea03747490e816230fda9f1))
* **ui:** restore the runtime props that a named props interface silently dropped ([b953585](https://github.com/NoiXdev/kontorfix/commit/b9535857b5cf00a84b350c78a09139468534e5da))
* **ui:** stop naming a nonexistent tab and deduplicate readme rendering ([0d41345](https://github.com/NoiXdev/kontorfix/commit/0d41345b19085281a7b3a3ee7cea5b8e7332ebfd))
* **upstream:** bound the proxied artifact cache with a budget and a prune ([de22c71](https://github.com/NoiXdev/kontorfix/commit/de22c719a488895759ea4644849c812134b483b3))
* **upstream:** bound the work an uncacheable proxy artifact costs, not just the disk ([a8aedbc](https://github.com/NoiXdev/kontorfix/commit/a8aedbc6a90dc1e5582c409d0e7a10aff85945ca))
* **upstream:** never commit a truncated transfer to the artifact cache ([b7e58b4](https://github.com/NoiXdev/kontorfix/commit/b7e58b43bbcca1e90c26ca50141111344b92206a))
* **upstream:** never send the mirror bearer token over cleartext http ([a18e7a5](https://github.com/NoiXdev/kontorfix/commit/a18e7a5581ebc2ea8e432079037d6bf1277f4dda))
* **upstreams:** authorize the retarget guard before it reads the stored token ([9f48c8f](https://github.com/NoiXdev/kontorfix/commit/9f48c8f43531e80384b3904069c568a97e3e68c3))
* **upstreams:** refuse to retarget an upstream that keeps its mirror token ([955925d](https://github.com/NoiXdev/kontorfix/commit/955925d6da9f125ad3368396f151ef328dddc0e2))
* **upstreams:** withhold a mirror credential in upstreams.url from member tier ([90f66ee](https://github.com/NoiXdev/kontorfix/commit/90f66ee3a16b941c78ec2696d02c803a1ec6839f))
* **vcs:** apply a transport and address policy to every outbound git call ([5f8ffb5](https://github.com/NoiXdev/kontorfix/commit/5f8ffb5f2c491080c526736cc265c7c037eeb428))
* **vcs:** bind a git credential to the whole authority, port included ([33cb0c1](https://github.com/NoiXdev/kontorfix/commit/33cb0c1beb5a67ef9a429a55ba102af8ab991cea))
* **vcs:** bind stored git tokens to the host they were issued for ([9cd53d7](https://github.com/NoiXdev/kontorfix/commit/9cd53d7268a2e36535c00ab3b32a352c5e4a33c2))
* **vcs:** distinguish readme parse failures and harden stored links ([2ce31b5](https://github.com/NoiXdev/kontorfix/commit/2ce31b5593354de2af80d4e143bea9d2f6632121))
* **vcs:** enforce the readme size cap before the blob is read ([9dc5c44](https://github.com/NoiXdev/kontorfix/commit/9dc5c4411ad58faa3597d92dff34b62f219e9962))
* **vcs:** filter tree entries by type and respect fence length in readme locator ([8d29b96](https://github.com/NoiXdev/kontorfix/commit/8d29b9675523906519aa5040fc906d9a6a891a0d))
* **vcs:** make the backfill's refusal to bind a git credential mean refusal ([cc95cad](https://github.com/NoiXdev/kontorfix/commit/cc95cad3c0d8a379f3a78063a6c8223412e5f8ad))
* **vcs:** refuse git redirects on the tokenless path as well ([4729502](https://github.com/NoiXdev/kontorfix/commit/472950250c218c14f2379eae03ab553025139955))
* **vcs:** skip symlinked readmes instead of showing their target path ([940e697](https://github.com/NoiXdev/kontorfix/commit/940e697830ff75e363f21424fa399b42d0953542))
* **vcs:** stop the capped-read abort signal escaping into unrelated code ([33783c0](https://github.com/NoiXdev/kontorfix/commit/33783c0ba2c83e566415b7f8698e5339d3fa1115))
* **vcs:** stop the host backfill from blessing an operator-chosen host ([bd56b53](https://github.com/NoiXdev/kontorfix/commit/bd56b532886fd7af56ca025f745bdff0e2417fee))
* **vcs:** strip images from rendered readmes and unwrap dead links ([f01fbfd](https://github.com/NoiXdev/kontorfix/commit/f01fbfd16668615d857d4ff0c95779e1bda5cca1))
* **vcs:** write the truncation notice in the syntax that will render it ([95ee4af](https://github.com/NoiXdev/kontorfix/commit/95ee4af7e6380c2f49fccaa7026ece4c1bff975b))
* **webhooks:** 404 a malformed incoming-webhook id instead of raising a 500 ([3b81b54](https://github.com/NoiXdev/kontorfix/commit/3b81b54fd34576bbb06a14ae3fc94798b5499e8a))
* **webhooks:** partition the incoming-webhook audit ring per hook ([e611848](https://github.com/NoiXdev/kontorfix/commit/e611848c02740cc6ab3fce55de5f75a086d13987))
* **webhooks:** prune the incoming audit as two rings so a flood cannot erase it ([956d7b6](https://github.com/NoiXdev/kontorfix/commit/956d7b6bb43e7771e6e7fe9177f191feb2582d70))
* **webhooks:** verify bitbucket by body signature instead of a URL bearer ([7973ebc](https://github.com/NoiXdev/kontorfix/commit/7973ebc1307858829086679d2b102d6c8fa3bc74))

## [0.6.0](https://github.com/NoiXdev/kontorfix/compare/v0.5.0...v0.6.0) (2026-08-07)


### Features

* **models:** mark encrypted/hashed secret columns as ([0958a2b](https://github.com/NoiXdev/kontorfix/commit/0958a2b9b018d836fe82c4b14546086f9f8f9e22))


### Bug Fixes

* **probe:** discover the package name from pyproject.toml ([c51014b](https://github.com/NoiXdev/kontorfix/commit/c51014b0e70bc6d32eeb973c5d4b525da344ef53))
* **probe:** stop the ls-remote HEAD filter from hiding ([27a90fa](https://github.com/NoiXdev/kontorfix/commit/27a90fa1c0e4627ec59d18480646fac768f01eaa))

## [0.5.0](https://github.com/NoiXdev/kontorfix/compare/v0.4.0...v0.5.0) (2026-08-07)


### Features

* **packages,upstreams:** editable git source on packages + ([48acde5](https://github.com/NoiXdev/kontorfix/commit/48acde5a69723b4d7d2030b917df2ac24257fcc8))
* **registry:** git-mirror source mode for npm & Python + ([4964692](https://github.com/NoiXdev/kontorfix/commit/496469255ec2bd87338d8f3885af1f1c5222aaf4))
* **vcs:** managed git credentials (multi-provider) + ([e69cf99](https://github.com/NoiXdev/kontorfix/commit/e69cf9948c2489014050f0d2b7ef407d583d2632))
* **vcs:** private git repo sync via access token + ([79db0f9](https://github.com/NoiXdev/kontorfix/commit/79db0f9c7802e439775bc80e42807406c90a3df8))


### Bug Fixes

* **ui:** clearer create-dialog hints for publish-based vs ([ec2d9b4](https://github.com/NoiXdev/kontorfix/commit/ec2d9b4ba0f583c63e27125072c87d555501808c))
* **ui:** enforce probe-first on submit, not just the ([22ded02](https://github.com/NoiXdev/kontorfix/commit/22ded02c27e1ed5b6144960d96b02c82af333934))

## [0.4.0](https://github.com/NoiXdev/kontorfix/compare/v0.3.0...v0.4.0) (2026-08-06)


### Features

* **api:** per-rights scoping for the whole v1 API + status ([c8b884b](https://github.com/NoiXdev/kontorfix/commit/c8b884b1301e7cabc18213be2066cff7c04a4df4))
* **dashboard:** failed-packages widget + coverage lift ([6c1f047](https://github.com/NoiXdev/kontorfix/commit/6c1f047deef0e23d993248b4cebfb58e21257051))
* **pypi:** pip/twine setup instructions in portal, package ([5022de1](https://github.com/NoiXdev/kontorfix/commit/5022de10fc932bb49eace181c9406e77b2d0a0b7))
* **registry:** add pypi-registry ([07dd382](https://github.com/NoiXdev/kontorfix/commit/07dd382fee01943713e28367f1a10634d2e72b15))
* **registry:** enable/disable registry types (global ceiling ([145351f](https://github.com/NoiXdev/kontorfix/commit/145351f638de4137c8281520bc03b3e48cda998d))
* **sidebar:** collapsible navigation sections ([2f5ebc0](https://github.com/NoiXdev/kontorfix/commit/2f5ebc0792e66e1528d04aa17fa05c6ae7ed036b))


### Bug Fixes

* **api:** restrict the v1 management API to super-admins ([64942e3](https://github.com/NoiXdev/kontorfix/commit/64942e30d3263a95e9ba8691b2b0653c63bd99f2))
* **ui:** keep tall dialogs inside the viewport with an ([c3f2ba5](https://github.com/NoiXdev/kontorfix/commit/c3f2ba54f895b165ed01ab5d47b18f528e9331e9))

## [0.3.0](https://github.com/NoiXdev/kontorfix/compare/v0.2.0...v0.3.0) (2026-08-05)


### Features

* **admin:** multi-org users, user edit, registry UX, robots ([c37f86e](https://github.com/NoiXdev/kontorfix/commit/c37f86e83106d2abbcdb01abeacf78801adea457))
* **admin:** system settings hub, toggleable registration, token-gated setup ([5c634f1](https://github.com/NoiXdev/kontorfix/commit/5c634f1f5a76854cdc35c2a305ff78ce65a1e03b))
* **audit,docs:** activity log across the app + REST API ([281a4c2](https://github.com/NoiXdev/kontorfix/commit/281a4c28fd0e2c39576df31dd0a23f1cbcc1302f))
* **packages:** preview a repository before creating a ([512f7cd](https://github.com/NoiXdev/kontorfix/commit/512f7cdfb5205d94dabe7418e5feecb6860fc892))
* **roles:** org-detail membership roles + global/org-scoped ([eff9210](https://github.com/NoiXdev/kontorfix/commit/eff921077fe23b82c81d190e3b7681ba8abebd8c))
* **roles:** per-organization roles + global super-admin + ([05e9ab8](https://github.com/NoiXdev/kontorfix/commit/05e9ab83d0e7094767a9017a69ecf41840a77966))
* **stats:** per-package & per-registry download/storage ([d85c984](https://github.com/NoiXdev/kontorfix/commit/d85c9844bbfba9df8f5a8cdfe526fadbdebc31c2))
* **ui:** search trigger, activity tabs, API browser ([3f417a5](https://github.com/NoiXdev/kontorfix/commit/3f417a57ea62e218199094b50699b6db9021051e))
* **ui:** searchable, keyboard-navigable select replacing ([2a5fefd](https://github.com/NoiXdev/kontorfix/commit/2a5fefd08f7b52c4b05e13e6db4e538afb1ffd47))
* **webhooks:** manageable incoming endpoints with ([b8b18f5](https://github.com/NoiXdev/kontorfix/commit/b8b18f5ac999885584d853cae257a4d62963a4d8))

## [0.2.0](https://github.com/NoiXdev/kontorfix/compare/v0.1.1...v0.2.0) (2026-08-05)


### Features

* setup-wizard + mail + postal ([d1891bb](https://github.com/NoiXdev/kontorfix/commit/d1891bbd090839e9e0b8bfb3296d74e383332ca6))

## [0.1.1](https://github.com/NoiXdev/kontorfix/compare/v0.1.0...v0.1.1) (2026-08-05)


### Features

* fix blank page ([02a3bd9](https://github.com/NoiXdev/kontorfix/commit/02a3bd9e6babc8d53a80e74dee10e6aa354884f0))

## [0.1.0](https://github.com/NoiXdev/kontorfix/compare/322ff8bcf31e28c1278e3140a5c066527d436651...v0.1.0) (2026-07-28)


### Features

* accept bearer tokens for npm clients in registry auth ([d9fa682](https://github.com/NoiXdev/kontorfix/commit/d9fa68243308a19632f75f8bd3aebab8f11d539f))
* account settings page for personal access tokens ([4dfa473](https://github.com/NoiXdev/kontorfix/commit/4dfa473b4ab4cb9562dbc605e7d89cd061d50c2a))
* add api key model with hashed issuance ([533f72b](https://github.com/NoiXdev/kontorfix/commit/533f72bfd322c54043218bd01eb1116a664676d5))
* add domain model factory ([7cd3b29](https://github.com/NoiXdev/kontorfix/commit/7cd3b29f62f040f7b9e5f357e4ced7aade186812))
* add optional owner (user_id) to registry tokens ([640bbc2](https://github.com/NoiXdev/kontorfix/commit/640bbc26e006b67ba29e38bb0d22f38ac6eb9f12))
* add robot account type to users ([7bc8831](https://github.com/NoiXdev/kontorfix/commit/7bc88315ff42a3f52bc48f959ddfdb4bba2f373f))
* add shadcn-vue tabs component ([4543c8c](https://github.com/NoiXdev/kontorfix/commit/4543c8c4779dbebdbdc39dcb2ddbd33708b1c846))
* admin gui for oidc providers with discovery ([5444fad](https://github.com/NoiXdev/kontorfix/commit/5444fade6fc80bd932dd4a5820ab708ae2bc0c32))
* admin gui for storage backend with connection test ([6147ad3](https://github.com/NoiXdev/kontorfix/commit/6147ad3a96859f637124574274ae8cb913cc2c9f))
* admin package detail page with versions, dependencies and groups ([438fd4a](https://github.com/NoiXdev/kontorfix/commit/438fd4adef8ec032261528f84482503c0b3410f4))
* admin package management with inline group assignment ([fe3493b](https://github.com/NoiXdev/kontorfix/commit/fe3493bda5768e8a4c0dd0e6672d18698bb9663f))
* admin registry detail page (packages, domains, upstreams, tokens, setup) ([02035ae](https://github.com/NoiXdev/kontorfix/commit/02035ae7fddefd8dffbdd3c3c2c03526c278c4cf))
* admin robot account management ([f919454](https://github.com/NoiXdev/kontorfix/commit/f9194546c0c2d8696f1087223744bf12292ce3c7))
* admin status page with operational health checks ([a71f15b](https://github.com/NoiXdev/kontorfix/commit/a71f15b56629067a89054c43e77db61a8989ac7c))
* assign a registry to a customer organization on creation ([b5bdd13](https://github.com/NoiXdev/kontorfix/commit/b5bdd13d245e3af06d19364b2e3211c12bcd89bb))
* auto-generated openapi docs at /docs/api behind operator gate ([28ed620](https://github.com/NoiXdev/kontorfix/commit/28ed6200bf36142ab4f68e26e86d154986b676e3))
* bearer api key auth, versioned api routing and me endpoint ([ce8bf5a](https://github.com/NoiXdev/kontorfix/commit/ce8bf5a025f81d58992daca624322ac9e5c78ca2))
* block robot accounts from interactive login ([59d677d](https://github.com/NoiXdev/kontorfix/commit/59d677da4783408162f5ce1479bcb5ae40bdf0aa))
* brand the invitation email with the kontorfix palette ([0b27c61](https://github.com/NoiXdev/kontorfix/commit/0b27c61047741c91d71541834f5a944f04a31840))
* broadcast package sync events on a private operator channel ([4c5787e](https://github.com/NoiXdev/kontorfix/commit/4c5787e56b5a57c3229d88fda096785c7b4cd9dc))
* browser webauthn ceremony helpers ([81feae1](https://github.com/NoiXdev/kontorfix/commit/81feae1199445fc418c27135e9d300adf6837112))
* central registry access service with acl matrix tests ([f83924e](https://github.com/NoiXdev/kontorfix/commit/f83924ee5c06842c0fded7b7992fc67dc0e47fb6)), closes [#28](https://github.com/NoiXdev/kontorfix/issues/28) [#84](https://github.com/NoiXdev/kontorfix/issues/84)
* composer packages.json and p2 metadata endpoints with acl ([d1abb9d](https://github.com/NoiXdev/kontorfix/commit/d1abb9d02717c0d06dd7ebf1f6206192c44fed57))
* composer upstream proxy with dist-url rewriting and strict mode ([139a2f7](https://github.com/NoiXdev/kontorfix/commit/139a2f756faf73955c17b53434e356febdeb73f5))
* composer v2 metadata builder with minified output ([c2b7118](https://github.com/NoiXdev/kontorfix/commit/c2b71185504666f22031b818f214a5681e4088d1))
* core schema for packages, versions, groups, domains and registry tokens ([bf98767](https://github.com/NoiXdev/kontorfix/commit/bf9876754cd81a58f229acd90552d7b8a1eab688))
* customer organization management and vendor detail page ([974fbaf](https://github.com/NoiXdev/kontorfix/commit/974fbaf7821ba9153dd5e4dbcc952272adb0f6ce))
* customer portal registry overview and detail with setup snippets ([4a1e472](https://github.com/NoiXdev/kontorfix/commit/4a1e472ca4d21b064ff62b81c9ff7d29ea7d901f))
* customer self-service token management scoped to own org ([fc315f0](https://github.com/NoiXdev/kontorfix/commit/fc315f0d03e9986d3b75f6dbcfcb58389ab817cf))
* db-backed configurable artifacts storage (local/s3) ([385d225](https://github.com/NoiXdev/kontorfix/commit/385d225c9d737d0782e46edecaaf4a60d3a0e925))
* derive npm tarball name server-side; e2e flow + real publish/install smoke test ([2899d28](https://github.com/NoiXdev/kontorfix/commit/2899d2888da33aa3e4de2455bc4297c123702493))
* domain management gui per group ([da4fa44](https://github.com/NoiXdev/kontorfix/commit/da4fa4476bb01406d63554eb08ac58a6f14a8036))
* edit registry name and visibility (slug stays immutable) ([3c3009d](https://github.com/NoiXdev/kontorfix/commit/3c3009dab7ffeaea8a64318af8d8f2d0cbe8d4f0))
* git repository service for mirror, tags, file-at-ref and zip archive ([d375290](https://github.com/NoiXdev/kontorfix/commit/d37529096cfda8f84d676a6ddcb9883d7789d25a))
* global command palette (cmd+k) package search ([532132f](https://github.com/NoiXdev/kontorfix/commit/532132f72c7c5e3ea911ad6f223ef1140f5d1dba))
* global search across packages, registries and customers ([be0d24a](https://github.com/NoiXdev/kontorfix/commit/be0d24adc70a2a02af79720af3f96fa47c01a8c6))
* group and token policies enforcing org boundary ([f122f79](https://github.com/NoiXdev/kontorfix/commit/f122f7927c1298383f9b2175d7e9aa156893a011))
* group management with fluid package assignment sheet ([9c1f464](https://github.com/NoiXdev/kontorfix/commit/9c1f464f4b4315719d8f186db61221d504139d6b))
* group the sidebar navigation into labeled sections ([adb9cef](https://github.com/NoiXdev/kontorfix/commit/adb9cefd1e42fcd60562f8fdc2680de95e68cc4a))
* health service for status page (db, cache, queue, storage, upstreams) ([e6b1574](https://github.com/NoiXdev/kontorfix/commit/e6b1574f2812aa57fe3019d1168a0c0fc67a0fd8))
* hourly re-sync of vcs packages via the scheduler ([86c6089](https://github.com/NoiXdev/kontorfix/commit/86c60890bf2bf0fa4ddee0e2a623b4a7544e6791))
* incoming webhooks trigger package resync on push ([8b9bcb3](https://github.com/NoiXdev/kontorfix/commit/8b9bcb3e22d1497c117e16b4beff7df994d7e1c2))
* inline package creation in PackagePicker ([684e7ab](https://github.com/NoiXdev/kontorfix/commit/684e7ab1a0369f920b10f55794fcfed91d98f413))
* invite users by email with a set-password link ([b9b1676](https://github.com/NoiXdev/kontorfix/commit/b9b1676935f739f9f9a1a108b0d6ee9e6c7fd7df))
* kontorfix landing page and brand logo, drop starter-kit welcome ([dbd39f4](https://github.com/NoiXdev/kontorfix/commit/dbd39f4911a9356d9523149c655668298e132b7d))
* lazy dist build and authenticated zip streaming ([7318399](https://github.com/NoiXdev/kontorfix/commit/7318399ebb56d92e45c564bc95230401539bcb87))
* live sync-status updates via laravel echo ([b39ac3b](https://github.com/NoiXdev/kontorfix/commit/b39ac3bc5971d784237068234918bf98c3fa13b1))
* manage domains and upstreams inline on the registry detail page ([f457f7f](https://github.com/NoiXdev/kontorfix/commit/f457f7ffc96d98902bbf8f6c51dcaa8046e378ba))
* npm packument and tarball endpoints with shared acl ([40521ed](https://github.com/NoiXdev/kontorfix/commit/40521ed1608ccceeeeafee54daf58aadec0c4eda))
* npm packument builder with dist-tags and tarball urls ([a98a499](https://github.com/NoiXdev/kontorfix/commit/a98a49997af6d1fcd770c24fc6a4ef196d460a8f))
* npm publish with tarball storage, integrity and version-conflict handling ([b2acb2f](https://github.com/NoiXdev/kontorfix/commit/b2acb2fe790f123c8acd503c6b02a9fe9334c5c6))
* npm schema — dist-tags, nullable source ref, tarball dist fields ([7a112db](https://github.com/NoiXdev/kontorfix/commit/7a112db5f38c0feee58923259d3d06083260aebf))
* npm upstream proxy with tarball-url rewriting and strict mode ([3bb762e](https://github.com/NoiXdev/kontorfix/commit/3bb762ebcf2c3a0d3d7f766da61855ce9af0ed83))
* oidc authorization url builder with pkce ([7ac8437](https://github.com/NoiXdev/kontorfix/commit/7ac8437d137c573b6a04d8f9ec36f7ff240686d4))
* oidc code exchange and id_token jwks verification ([67c0449](https://github.com/NoiXdev/kontorfix/commit/67c0449f6f1ca12e78906aaaa508cc635472eeed))
* oidc discovery with ssrf-guarded endpoint resolution ([ff3b5a9](https://github.com/NoiXdev/kontorfix/commit/ff3b5a90207d3afdf803920f4967d89989a42e2d))
* oidc login flow with identity linking and safe provisioning ([b3a8819](https://github.com/NoiXdev/kontorfix/commit/b3a881914a919a22f2bd53fda0eb6c160263fa77))
* oidc provider and identity schema and models ([6f7bd84](https://github.com/NoiXdev/kontorfix/commit/6f7bd8402dbdb32cfb3a651f88047770ad08c845))
* operational dashboard with real stats, surface oidc/storage/status in nav ([8c7ce5e](https://github.com/NoiXdev/kontorfix/commit/8c7ce5e1697a4ff0cf108df795a2ae744690eb13))
* organizations rest api ([3cde2ae](https://github.com/NoiXdev/kontorfix/commit/3cde2ae2d198e3b9d8ca95c4788c3f43d5aa900f))
* outgoing webhooks with hmac signing, retry and delivery log ([216b61c](https://github.com/NoiXdev/kontorfix/commit/216b61c0de02cd5459a778153e7e7ea10c420a46))
* package dependency extraction from version metadata ([a4412a9](https://github.com/NoiXdev/kontorfix/commit/a4412a9ba38ab57dd9d7d465cb6784813be965e3))
* packages rest api ([e7ef559](https://github.com/NoiXdev/kontorfix/commit/e7ef559ca49f14ce6297c9f3136d9a9696070451))
* passkey login is full strong auth, may replace the totp step ([c91ea94](https://github.com/NoiXdev/kontorfix/commit/c91ea94a5ab90f9e60d6028712135cfdb72d3d99))
* passkey management settings page with owner-scoped deletion ([10d1b26](https://github.com/NoiXdev/kontorfix/commit/10d1b263b69619555746933f2415c42268d489e3))
* passkey settings ui and passwordless login button ([4902ba2](https://github.com/NoiXdev/kontorfix/commit/4902ba2e3552727da154780b9a3c38e2bf578f4e))
* personal access token management in account settings ([f18196c](https://github.com/NoiXdev/kontorfix/commit/f18196c110aad54ae5320cf477fe5b5123f2adf9))
* personal api keys settings page ([9bd96a6](https://github.com/NoiXdev/kontorfix/commit/9bd96a66e383939bee5c6853d3bae0a41e4355a4))
* proxy artifact download with cache-on-first-hit ([6a864eb](https://github.com/NoiXdev/kontorfix/commit/6a864eb44cee93bfd8298438db041e6de7e4ded6))
* read-only package detail in the customer portal ([9665032](https://github.com/NoiXdev/kontorfix/commit/9665032a07798044a2f5857add583387c2c73a54))
* registries rest api ([c78f2d4](https://github.com/NoiXdev/kontorfix/commit/c78f2d47f6358c8063e02baf6d9b53b6ec46efa2))
* registry sub-resource rest api (domains, upstreams, package assignment) ([04da9ca](https://github.com/NoiXdev/kontorfix/commit/04da9ca571c9597e38be21ec417275d38b0f1a93))
* registry token management with one-time plaintext display ([8b6e21d](https://github.com/NoiXdev/kontorfix/commit/8b6e21df4db5e006373605a7d2f2560cb940ab41))
* registry tokens rest api ([5c8815b](https://github.com/NoiXdev/kontorfix/commit/5c8815be36e9384a89556fc9b668559587054a4c))
* registry tokens with hashed storage and basic-auth middleware ([3832375](https://github.com/NoiXdev/kontorfix/commit/3832375f60ee3e76b1e4e89136979ecad41902a5))
* registry url resolver for portal (domain or slug path) ([4e864b6](https://github.com/NoiXdev/kontorfix/commit/4e864b6815001d4919e65848967b18fd376187ba))
* reject robot web sessions defense-in-depth (covers passkey login) ([3e7dcfd](https://github.com/NoiXdev/kontorfix/commit/3e7dcfd2bb5d5edd638f2bceade873198e013171))
* resolve registry groups by custom domain and serve at the domain root ([87c7cdd](https://github.com/NoiXdev/kontorfix/commit/87c7cdda4e42045c0834c0b47ca6a02f654eae4f))
* restrict horizon dashboard to operator admins ([15f6f7d](https://github.com/NoiXdev/kontorfix/commit/15f6f7d0a26629d9407e94b705a27d5a663304d5))
* reusable registry setup widget with create-and-insert token ([b2a60d7](https://github.com/NoiXdev/kontorfix/commit/b2a60d7f671bf58d9250efcd71469af6af14e5cf))
* revalidated redirect following for proxy artifacts + e2e proxy flow tests ([a2e0c48](https://github.com/NoiXdev/kontorfix/commit/a2e0c48ee1b9d42ef53024562e65f8a12301fe6a))
* reverb container and operations docs ([f6e9f0c](https://github.com/NoiXdev/kontorfix/commit/f6e9f0ca6eeb1c1ee2bf3641dd93317d6b02f697))
* role-based navigation, redirect members to portal ([8d8d4b4](https://github.com/NoiXdev/kontorfix/commit/8d8d4b4342d7a08b4f5ef49bebefddcffd26a466))
* run horizon in the worker container and link the dashboard ([cedcdd0](https://github.com/NoiXdev/kontorfix/commit/cedcdd00a48b045d87d6492dd2e53b3dad46b611))
* scaffold laravel vue starter kit with ddev, pint, larastan, pest ([322ff8b](https://github.com/NoiXdev/kontorfix/commit/322ff8bcf31e28c1278e3140a5c066527d436651))
* schedule cleanup of failed jobs, delivery logs and horizon snapshots ([7c80025](https://github.com/NoiXdev/kontorfix/commit/7c80025a4d4db995019418ad16093346ee7cd87f))
* search and filter the customer portal package list ([d01f073](https://github.com/NoiXdev/kontorfix/commit/d01f0733b4ba4ad19430dedef6ce1944d1458216))
* security headers middleware and configurable trusted proxies ([812448c](https://github.com/NoiXdev/kontorfix/commit/812448c44cf11964183af9e4cc4e58aa74203c92))
* self-service api key management endpoints ([4c01f66](https://github.com/NoiXdev/kontorfix/commit/4c01f6660970a85b288d5730556b8ae28f44fc77))
* server-side filters for the package list ([7178ea4](https://github.com/NoiXdev/kontorfix/commit/7178ea45880c445b0c868eada1eee5feafb399eb))
* setup snippet builder for composer/npm client config ([d7b1ee0](https://github.com/NoiXdev/kontorfix/commit/d7b1ee08181a0034d27b8159f42ff47e6f5a5689))
* sso login buttons and oidc operator documentation ([c6a7644](https://github.com/NoiXdev/kontorfix/commit/c6a764490ae4669d5f44adaa0f06fa10081029d7))
* sync job importing tagged versions from vcs ([8b7f64b](https://github.com/NoiXdev/kontorfix/commit/8b7f64b67c2eef11e95dce25c60da44dea52c063))
* tabs and create-and-insert setup in the customer portal registry ([04d9d55](https://github.com/NoiXdev/kontorfix/commit/04d9d55db43ec28c2f0a56ead46241d33e021378))
* tabs and inline token management on the registry detail page ([d29389f](https://github.com/NoiXdev/kontorfix/commit/d29389f6b20855fa43f2a27b2e364b78148ee6fe))
* tabs on the package detail page ([5206dd3](https://github.com/NoiXdev/kontorfix/commit/5206dd3405b4b68766c55cbab7ef63c97cc5b407))
* two-factor authenticator service (totp verify, qr, recovery codes) ([1cece3c](https://github.com/NoiXdev/kontorfix/commit/1cece3c0b07eba7ddc4c783ea0d1916537f33112))
* two-factor columns and helpers on user model ([11d03d4](https://github.com/NoiXdev/kontorfix/commit/11d03d46707a9a4a982e05f7356bc6c6591861e7))
* two-factor enrollment, confirmation and disable in settings ([1bb08b6](https://github.com/NoiXdev/kontorfix/commit/1bb08b6f3b2f5bafeda98f06e7c81245b546a28a))
* two-factor settings and login challenge ui ([952b5c0](https://github.com/NoiXdev/kontorfix/commit/952b5c079cfc0436010e2319695ff2e1d7c2fc12))
* two-step login with totp challenge and recovery codes ([ff6d267](https://github.com/NoiXdev/kontorfix/commit/ff6d26717cde2c2b32af90870d6b58ed8695199f))
* type-aware package name validation (npm scoped/bare, composer vendor/name) ([2b3d72b](https://github.com/NoiXdev/kontorfix/commit/2b3d72b7c47d1f8000c8c962100431fbdd3610c1))
* upstream http client and metadata/artifact cache ([b94bbec](https://github.com/NoiXdev/kontorfix/commit/b94bbec363c0110c3cc29cf14378d54d7e1533a2))
* upstream management gui per group ([2de5fd1](https://github.com/NoiXdev/kontorfix/commit/2de5fd1456f63a037dad5a7ee0c1047f6dfb04b4))
* upstream, allowlist and metadata-cache schema ([fc30be9](https://github.com/NoiXdev/kontorfix/commit/fc30be92e36b85cf85b6f5fd130bf00d7bdab019))
* user invite/set-password toggle and resend action in the gui ([7d3d780](https://github.com/NoiXdev/kontorfix/commit/7d3d780078faea9b5f06108cc071fdebcdde2adf))
* user management with org and role assignment ([be70fb0](https://github.com/NoiXdev/kontorfix/commit/be70fb0ad53e69f5666173559f1589f71d535e9a))
* users and robot accounts rest api ([681aff1](https://github.com/NoiXdev/kontorfix/commit/681aff10496923aa2a35ecf83be904fc359d6598))
* uuid v7 keys, organizations and user roles ([bf0ca38](https://github.com/NoiXdev/kontorfix/commit/bf0ca38fa618075535d236e79362eb45e8a38d7f))
* webhook and delivery-log schema ([5f0c675](https://github.com/NoiXdev/kontorfix/commit/5f0c675a267a6026a030131f5555e0b2159ecb1e))
* webhook management gui with delivery log and incoming setup ([70975ee](https://github.com/NoiXdev/kontorfix/commit/70975eef0efe2f74cf33bec80063d76e3fe12ac8))
* webhooks and status rest api ([11a405b](https://github.com/NoiXdev/kontorfix/commit/11a405ba2fef86587e9b3c9a4d6f180c38ffbbcf))
* wire user model to passkey authentication ([cb7f041](https://github.com/NoiXdev/kontorfix/commit/cb7f04189e6d64f6ae3cc5b264f324f15de966ba))


### Bug Fixes

* 502 for upstream errors on custom domains + shadowing/acl-parity tests ([8a0ea08](https://github.com/NoiXdev/kontorfix/commit/8a0ea08808195d7d2a6cb83a7af6f4e090a00181))
* bind admin routes to the operator org, protect operator-admin invariant ([540912d](https://github.com/NoiXdev/kontorfix/commit/540912db66f48d1e04af50e78d814c5be8def995))
* block webhook delivery to internal targets (ssrf) ([c651cca](https://github.com/NoiXdev/kontorfix/commit/c651cca8de8bc16de48c5c4469cdea652d7d7c06))
* dashboard test uses non-member role after portal redirect ([c06c904](https://github.com/NoiXdev/kontorfix/commit/c06c9049140497d4bd783b070bfcd90006b48650))
* docker build — ignore platform reqs in vendor stage, add posix ext ([c6eb5f0](https://github.com/NoiXdev/kontorfix/commit/c6eb5f0d4dd78abd0149e52916791a3db76ff87b))
* enforce org-scoped authorization on npm publish (critical) ([449e04b](https://github.com/NoiXdev/kontorfix/commit/449e04bf4e131825708845ddc04366f86db73fed))
* enforce personal token ownership on revoke and portal listing ([169b630](https://github.com/NoiXdev/kontorfix/commit/169b630adb4a7bb1e6d7261dad1b2baebb913d2b))
* fire sync.failed once on terminal failure, no redirects on webhook delivery ([f429c28](https://github.com/NoiXdev/kontorfix/commit/f429c2862eeb1807adec300d74f09ef0a6a96c92))
* harden git wrapper against option injection, path traversal and temp leaks ([2f39a7f](https://github.com/NoiXdev/kontorfix/commit/2f39a7ff62af3eaedb01afc34baddae9ce0e53a6))
* ip throttle on api surface, robot-only api keys, robot passkey block ([af0bf87](https://github.com/NoiXdev/kontorfix/commit/af0bf8722880cfaddae3f368226fa52744ec1fc8))
* only return customer search results to admins ([243da1b](https://github.com/NoiXdev/kontorfix/commit/243da1bf45f2bcf62b3d4f2fda3594d5f5b2d103))
* order api.auth before throttle so rate limiting is per key ([6032127](https://github.com/NoiXdev/kontorfix/commit/6032127c7424b4f6d730e6bdfbde30a9168de211))
* per-key api rate limiting and guard api user deletion ([6d8e75f](https://github.com/NoiXdev/kontorfix/commit/6d8e75f524e22da907becfaedf1095e6b1fb302d))
* pivot datetime cast, reverse-lookup indexes and null-on-delete group ownership ([be9707a](https://github.com/NoiXdev/kontorfix/commit/be9707a7735c8771d7d2d231ffc38bbdb70898fd))
* prevent private-name leak to upstream, 502 on upstream error, no fake dist ([4ec82ce](https://github.com/NoiXdev/kontorfix/commit/4ec82ce498ef8996f553e8fb8aa5558925c9a003))
* property annotations for registry token timestamps ([98e7577](https://github.com/NoiXdev/kontorfix/commit/98e7577d526e44f09f2049bcc40d98df6ded0c11))
* reject bracketed ipv6 literals in ssrf guard (critical) ([ed4479a](https://github.com/NoiXdev/kontorfix/commit/ed4479a081be91ddd9e1c5280720bc01b904eb27))
* reject nat64 and ipv4-compatible ipv6 embeddings in ssrf guard ([245d537](https://github.com/NoiXdev/kontorfix/commit/245d537733a8e159d4b134ba42d783ae26709070))
* remove dead-end create button, add fetch error handling and org-scoping todos ([68b384f](https://github.com/NoiXdev/kontorfix/commit/68b384f4b2a31a051a2daf7c280a05ffe4b20fe8))
* sha-keyed dist cache, atomic writes and temp cleanup on dist download ([35fcc13](https://github.com/NoiXdev/kontorfix/commit/35fcc1341d353256904958ddc363364beed796b7))
* sidebar nav items use href instead of undefined url ([39dea26](https://github.com/NoiXdev/kontorfix/commit/39dea26f855369b7c9cc374b2b3966e09e808d9d))
* ssrf-safe metadata fetch and drop upstream auth on cross-host redirect ([404e044](https://github.com/NoiXdev/kontorfix/commit/404e04443af6f81e338d42084c3f101ca93ecfd5))
* stable release dates, semver-based latest, retries and per-tag resilience in sync ([19429cc](https://github.com/NoiXdev/kontorfix/commit/19429cc33f26f8059e374a53d940b1c5a68042b4))
* strict-mode + ssrf hardening on proxy artifact download ([4c05a1d](https://github.com/NoiXdev/kontorfix/commit/4c05a1d64dbb3749a82015a6b45daf9903078a77))


### Performance Improvements

* index-backed exists check for package access instead of pool hydration ([fc9a80c](https://github.com/NoiXdev/kontorfix/commit/fc9a80c53fee0331aa0857cf956e07945a124ffa))
* throttle last_used_at writes and pin token expiry boundaries ([9b2653f](https://github.com/NoiXdev/kontorfix/commit/9b2653f63ca59c4c094c128d5fd2beeded129add))

