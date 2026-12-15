<script setup lang="ts">
import ScanFindings, { type ScanCard } from '@/components/kontorfix/ScanFindings.vue';
import TypeBadge from '@/components/kontorfix/TypeBadge.vue';
import AppLayout from '@/layouts/AppLayout.vue';
import { formatDayOrDash } from '@/lib/dates';
import { type BreadcrumbItem } from '@/types';
import { Head, Link } from '@inertiajs/vue3';
import {
    Callout,
    CodeSnippet,
    Label,
    Prose,
    SearchSelect,
    Table,
    TableBody,
    TableCell,
    TableEmpty,
    TableHead,
    TableHeader,
    TableRow,
} from '@noix-dev/brix-vue';
import { computed, ref } from 'vue';
import {
    abandonedNotice,
    dependenciesHeading,
    installCardTitle,
    installCopyLabel,
    installHeading,
    NO_DEPENDENCIES,
    prerequisiteNote,
    README_IMAGES_NOTE,
    readmeFallbackNote,
    setupLinkLabel,
    TAG_COLUMNS,
    versionCountLabel,
    versionsEmptyNote,
    versionsHeading,
    type PortalPackageType,
} from './portalInstall';
import { registryLapsedNote } from './portalPackages';
import {
    PORTAL_NO_REMOVALS,
    PORTAL_NO_RETENTION,
    PORTAL_POLICY_LABEL,
    PORTAL_RETENTION_ADVICE,
    PORTAL_RETENTION_EXPLANATION,
    PORTAL_UPCOMING_REMOVALS,
    removalPushedNote,
} from './portalRetention';
import { registryTabQuery } from './portalTokens';

interface Registry {
    id: string;
    name: string;
    slug: string;
    url: string;
    /**
     * What a `docker login` addresses — `RegistryUrl::dockerHost()`, host and port with no
     * scheme and no namespace. Named by the Docker prerequisite line; deliberately not `url`,
     * which carries `https://` and, on the instance host, the `/r/{org}/{registry}` path that
     * no Docker client accepts.
     */
    docker_host: string;
}

interface Dependencies {
    runtime: Record<string, string>;
    dev: Record<string, string>;
}

interface VersionRow {
    version: string;
    released_at: string | null;
    dependencies: Dependencies;
}

/**
 * One tag of a Docker repository — what stands in this page's list where the other three types
 * have versions.
 *
 * A repository has NO `package_versions` rows at all: the OCI push path writes an `oci_tags`
 * row and nothing else. `versions` is therefore empty for every Docker repository, which is why
 * this list used to say "Noch keine Versionen verfügbar." under a repository with tags in it.
 *
 * `digest` is the immutable name of what the tag points at, and it is here because it is the
 * only thing on this page a customer can pin a deployment to — a tag is a mutable pointer and
 * can be moved under them. Null only for a tag whose manifest row is missing, which the table
 * renders as a dash rather than guessing.
 */
interface TagRow {
    name: string;
    digest: string | null;
    /**
     * When the tag last CHANGED — relative, from `oci_tags.updated_at`. Deliberately not
     * labelled "gepusht": `ManifestStore::put()` writes the tag with `updateOrCreate`, so
     * re-pushing a tag that still points at the same manifest moves no timestamp at all.
     */
    updated_at: string | null;
}

const props = defineProps<{
    registry: Registry;
    package: {
        id: string;
        /**
         * The real `PackageType` set. This was `'composer' | 'npm'` while Python packages
         * were already being served through this page, so the one branch that mattered — the
         * pip command that silently resolved against PyPI — was the branch nothing
         * type-checked. Docker joins it here rather than becoming the next omission.
         */
        type: PortalPackageType;
        name: string;
        description: string | null;
        readme_html: string | null;
        sync_status: 'pending' | 'syncing' | 'synced' | 'failed';
        abandoned_at: string | null;
        replacement_package: string | null;
        abandonment_reason: string | null;
        // The same verdict the operator's Docker page shows for this repository's PULL
        // tag — read-only here, with no trigger: the customer sees what is inside the
        // image they are pulling, not a way to queue a scan of it. Null while the scanner
        // is off, or while the repository has no verdict yet; the card says "noch nicht
        // geprüft" from that, never "keine Funde".
        scan: ScanCard | null;
    };
    versions: VersionRow[];
    // Empty for every type but Docker, and the list below renders it INSTEAD of `versions`
    // there — see TagRow, and plate 4: "statt einer Versionsliste steht darunter die
    // Tag-Tabelle".
    //
    // Rendered in the order the server sends, never re-sorted here: the rows arrive in
    // `OciTag::scopeInPullOrder()`, the same clause that picks the tag `install` above names,
    // so the first row of the table is the tag in the pull command. Sorting this array in the
    // browser would break that pairing without touching any PHP.
    tags: TagRow[];
    /**
     * What the customer may know about retention, read-only: the resolved policy's name,
     * its rules in the operator's own words, and the tags the next run would remove. Null
     * for every type but Docker; for a Docker repository WITHOUT a policy the object is
     * present with `policy_name` null and the section says "nichts wird entfernt" — an
     * absent section would be indistinguishable from one that failed to load.
     */
    retention: {
        policy_name: string | null;
        rules: string[];
        removals: { name: string; pushed_at: string | null }[];
    } | null;
    /**
     * The whole command, built by `SetupSnippetBuilder::installCommand()` from THIS registry's
     * address — never assembled in the browser, and never from the package type alone.
     *
     * Null when the registry no longer serves the assignment. The server withholds it rather
     * than leaving it to this page to hide: a command that answers 404 should not be in the
     * payload at all.
     */
    install: string | null;
    // REGISTRY-LOCAL: whether THIS registry still serves the assignment — this page is
    // addressed by one registry and says nothing about the others. Decided by
    // RegistryAccessService (expiry AND own-or-shared), the predicate the registry endpoints
    // answer by. The page used to 404 for a lapsed one, so the customer arrived here because
    // their build failed and was shown nothing at all; it is served now, and the install
    // command is replaced by the reason.
    in_force: boolean;
    // The organization the URL addresses — the first segment of every portal link here.
    orgSlug: string;
    // Whether the "Schwachstellen" card has anything to show at all (KONTORFIX_SCANNER_ENABLED)
    // — the same switch the admin Docker page's `scan_enabled` reads. Hidden entirely when
    // false, the same as the admin page's column, rather than shown stating "Noch nicht
    // geprüft" forever on an instance that never scans at all.
    scan_enabled: boolean;
}>();

const abandoned = computed(() =>
    props.package.abandoned_at === null ? null : abandonedNotice(props.package.abandoned_at, props.package.replacement_package),
);

// Which list stands under the command: the tag table, or the version selector with its
// dependency tree. One reading of the type, so the heading, the empty state and the table
// cannot end up branching on three different conditions.
const isDocker = computed(() => props.package.type === 'docker');

// Ruling P1: the setup link opens the registry on its Einrichtung tab, which is the default tab
// and so carries no query (V18). `registryTabQuery` is the one place that decides that.
const setupHref = route('portal.registries.show', [props.orgSlug, props.registry.id]) + registryTabQuery('einrichtung');

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Registries', href: route('portal.registries.index', props.orgSlug) },
    { title: props.registry.name, href: route('portal.registries.show', [props.orgSlug, props.registry.id]) },
    // The package's own address. `.../packages` was never a route — it was a fiction that
    // 404s — and this crumb pointing at the page it labels is the standard shape anyway.
    { title: props.package.name, href: route('portal.registries.package', [props.orgSlug, props.registry.id, props.package.id]) },
];

// Version selector: defaults to the newest version (props.versions[0], guaranteed by VersionOrder::sort()).
const selectedVersion = ref<string>(props.versions[0]?.version ?? '');

// SearchSelect speaks `string | number | null`; the picker has no clear button, so a null only
// arrives if brix sends one anyway, and then the choice stays.
const versionModel = computed({
    get: () => selectedVersion.value,
    set: (value: string | number | null) => {
        if (value !== null) {
            selectedVersion.value = String(value);
        }
    },
});

const currentVersion = computed(() => props.versions.find((v) => v.version === selectedVersion.value) ?? null);

const versionOptions = computed(() => props.versions.map((v) => ({ value: v.version, label: v.version })));

const dependencyColumns = computed(() =>
    currentVersion.value === null
        ? []
        : (['runtime', 'dev'] as const).map((kind) => {
              const entries = Object.entries(currentVersion.value!.dependencies[kind]);

              return { kind, heading: dependenciesHeading(kind, entries.length), entries };
          }),
);
</script>

<template>
    <Head :title="props.package.name" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-6 p-4">
            <div class="flex flex-col gap-2">
                <div class="flex flex-wrap items-center gap-3">
                    <h1 class="font-mono text-2xl font-semibold break-all">{{ props.package.name }}</h1>
                    <TypeBadge :type="props.package.type" />
                </div>
                <p v-if="props.package.description" class="max-w-2xl text-sm">{{ props.package.description }}</p>
                <p class="text-sm text-muted-foreground">
                    In Registry
                    <span class="font-medium text-foreground">{{ props.registry.name }}</span>
                    <span class="ml-2 font-mono text-xs break-all">{{ props.registry.url }}</span>
                </p>
            </div>

            <Callout v-if="abandoned" tone="warning">
                <p>
                    {{ abandoned.sentence }}
                    <template v-if="abandoned.replacementLead">
                        {{ abandoned.replacementLead }} <strong>{{ props.package.replacement_package }}</strong
                        >.
                    </template>
                </p>
                <p v-if="props.package.abandonment_reason">{{ props.package.abandonment_reason }}</p>
            </Callout>

            <section class="flex flex-col gap-3">
                <h2 class="text-lg font-medium">Übersicht</h2>
                <!-- Stored HTML is sanitised at write time by ReadmeRenderer: raw HTML is stripped,
                     unsafe link schemes are refused, and every <img> is unwrapped to its alt text
                     before it reaches this column. `v-html` sits on Prose itself, as brix requires;
                     the offset of 2 draws a README's h1 as a level 3, under "Übersicht". -->
                <div v-if="props.package.readme_html" class="rounded-xl border border-border bg-card p-6">
                    <Prose :heading-offset="2" v-html="props.package.readme_html" />
                    <p class="mt-6 border-t border-border pt-4 text-xs text-muted-foreground">{{ README_IMAGES_NOTE }}</p>
                </div>
                <p v-else class="rounded-xl border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
                    {{ readmeFallbackNote(props.package.type) }}
                </p>
            </section>

            <section class="flex flex-col gap-3">
                <h2 class="text-lg font-medium">{{ installHeading(props.package.type) }}</h2>
                <template v-if="props.in_force && props.install !== null">
                    <!-- Plate 4's prerequisite line. A command without its precondition is a
                         trap: the reader copies it, it fails (or, for pip, quietly succeeds
                         against PyPI), and the explanation sits in a tab they have not seen.
                         Both halves come from the tested module — the sentence, which names
                         the login host for Docker, and the label, which names the registry so
                         a customer with several cannot configure the wrong one. -->
                    <p class="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm text-muted-foreground">
                        <span>{{ prerequisiteNote(props.package.type, props.registry.docker_host) }}</span>
                        <Link :href="setupHref" class="font-medium text-primary-on-wash hover:underline">
                            {{ setupLinkLabel(props.registry.name) }}
                        </Link>
                    </p>
                    <!-- CodeSnippet has no title slot, so the title sits above it. Its own copy
                         button copies the server's command whole and says so when the clipboard
                         refuses. -->
                    <div class="grid gap-2">
                        <h3 class="text-sm font-semibold">{{ installCardTitle(props.package.type) }}</h3>
                        <CodeSnippet :code="props.install" :label="installCopyLabel(props.package.type)" />
                    </div>
                </template>
                <!-- The command REPLACES nothing else on the page: the readme, and the list
                     under it (versions, or a Docker repository's tags), stay — they are what
                     the customer came to check against. Only the one element that would not
                     work is withheld — a snippet that answers 404 is worse than none. The
                     single-registry sentence, from the tested module: this page knows only the
                     registry it is addressed by, and the landing page's note claims none of
                     them serve it.

                     `v-else-if`, not `v-else`, and the missing third branch is deliberate: an
                     in-force assignment whose command is nevertheless null renders NOTHING here.
                     It cannot happen today (installCommand() answers for every type), but the
                     branch this used to fall into printed "Diese Registry liefert das Paket
                     nicht mehr aus." over an assignment that is in force — a false statement
                     about the one fact the section is there to convey. -->
                <Callout v-else-if="!props.in_force" tone="danger">{{ registryLapsedNote() }}</Callout>
            </section>

            <section class="flex flex-col gap-4">
                <h2 class="text-lg font-medium">{{ versionsHeading(props.package.type) }}</h2>

                <!-- A DOCKER REPOSITORY GETS ITS TAGS HERE, not a version list. It has no
                     `package_versions` rows at all — an OCI push writes none. Plate 4: "statt
                     einer Versionsliste steht darunter die Tag-Tabelle". Rendered in the order
                     the server sends, never re-sorted: the first row is the tag in the pull
                     command above. -->
                <div v-if="isDocker" class="rounded-xl border border-border bg-card px-2">
                    <Table :aria-label="versionsHeading(props.package.type)">
                        <TableHeader>
                            <TableRow>
                                <TableHead v-for="column in TAG_COLUMNS" :key="column">{{ column }}</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            <TableRow v-for="tag in props.tags" :key="tag.name" class="last:border-b-0">
                                <TableCell class="font-mono">{{ tag.name }}</TableCell>
                                <TableCell class="font-mono break-all whitespace-normal text-muted-foreground">{{ tag.digest ?? '—' }}</TableCell>
                                <TableCell class="text-muted-foreground">{{ tag.updated_at ?? '—' }}</TableCell>
                            </TableRow>
                            <TableEmpty v-if="props.tags.length === 0" :colspan="TAG_COLUMNS.length" class="text-muted-foreground">
                                {{ versionsEmptyNote(props.package.type) }}
                            </TableEmpty>
                        </TableBody>
                    </Table>
                </div>

                <!-- VULNERABILITIES, READ-ONLY: the same verdict the operator's Docker page
                     shows for this repository's PULL tag — see props.package.scan's own
                     comment for why it is null rather than "keine Funde" while unchecked.
                     No trigger here. Hidden entirely (the same as the admin page's own column)
                     when scanning is off instance-wide: otherwise every repository would carry
                     a permanent "Noch nicht geprüft" implying a check is merely pending. -->
                <div v-if="isDocker && props.scan_enabled" class="rounded-xl border border-border bg-card p-4 text-sm">
                    <h3 class="mb-2 font-medium">Schwachstellen</h3>
                    <ScanFindings :scan="props.package.scan" />
                </div>

                <!-- RETENTION, READ-ONLY (plate 5's customer half): why tags disappear, and
                     which ones the next run would take. Always rendered for a Docker
                     repository — with no policy it states the fact instead of vanishing.

                     This `v-if` heads the chain the two branches below belong to, unchanged from
                     before the rebuild: the server sends `retention` for every Docker repository,
                     so a Docker repository never shows the version picker or the versions note. -->
                <div v-if="isDocker && props.retention" class="rounded-xl border border-border bg-card p-4 text-sm">
                    <h3 class="font-medium">Aufbewahrung</h3>

                    <template v-if="props.retention.policy_name">
                        <p class="mt-1 text-muted-foreground">{{ PORTAL_RETENTION_EXPLANATION }}</p>
                        <p class="mt-2">
                            {{ PORTAL_POLICY_LABEL }} <span class="font-medium">{{ props.retention.policy_name }}</span>
                        </p>
                        <ul class="mt-1 list-inside list-disc text-muted-foreground">
                            <li v-for="rule in props.retention.rules" :key="rule">{{ rule }}</li>
                        </ul>

                        <template v-if="props.retention.removals.length > 0">
                            <p class="mt-3">{{ PORTAL_UPCOMING_REMOVALS }}</p>
                            <ul class="mt-1 list-inside list-disc font-mono text-muted-foreground">
                                <li v-for="removal in props.retention.removals" :key="removal.name">
                                    {{ removal.name }}
                                    <span v-if="removal.pushed_at" class="font-sans text-xs">{{ removalPushedNote(removal.pushed_at) }}</span>
                                </li>
                            </ul>
                            <p class="mt-2 text-muted-foreground">{{ PORTAL_RETENTION_ADVICE }}</p>
                        </template>
                        <p v-else class="mt-3 text-muted-foreground">{{ PORTAL_NO_REMOVALS }}</p>
                    </template>

                    <p v-else class="mt-1 text-muted-foreground">{{ PORTAL_NO_RETENTION }}</p>
                </div>

                <p
                    v-else-if="props.versions.length === 0"
                    class="rounded-xl border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground"
                >
                    {{ versionsEmptyNote(props.package.type) }}
                </p>

                <template v-else>
                    <div class="flex flex-wrap items-center gap-3">
                        <Label for="version-select">Version</Label>
                        <SearchSelect id="version-select" v-model="versionModel" :options="versionOptions" :clearable="false" class="w-64" />
                        <span class="text-xs text-muted-foreground">{{ versionCountLabel(props.versions.length) }}</span>
                    </div>

                    <div v-if="currentVersion" class="rounded-xl border border-border bg-card p-5">
                        <div class="flex flex-wrap items-baseline gap-3">
                            <span class="font-mono text-lg font-semibold">{{ currentVersion.version }}</span>
                            <span class="text-sm text-muted-foreground">{{ formatDayOrDash(currentVersion.released_at) }}</span>
                        </div>

                        <div class="mt-5 grid gap-6 md:grid-cols-2">
                            <div v-for="column in dependencyColumns" :key="column.kind">
                                <h3 class="text-sm font-medium">{{ column.heading }}</h3>
                                <p v-if="column.entries.length === 0" class="mt-2 text-sm text-muted-foreground">{{ NO_DEPENDENCIES }}</p>
                                <ul v-else class="mt-2 space-y-1">
                                    <li v-for="[name, constraint] in column.entries" :key="name" class="flex flex-wrap gap-x-2 font-mono text-xs">
                                        <span class="break-all">{{ name }}</span>
                                        <span class="text-muted-foreground">{{ constraint }}</span>
                                    </li>
                                </ul>
                            </div>
                        </div>
                    </div>
                </template>
            </section>
        </div>
    </AppLayout>
</template>
