<script setup lang="ts">
import { formatDay } from '@/lib/dates';
import { severityBadge, severityCounts, type Severity } from '@/lib/severity';
import { Badge, Disclosure, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@noix-dev/brix-vue';
import { computed, ref } from 'vue';
import {
    FINDINGS_COLUMNS,
    FINDINGS_TABLE_LABEL,
    findingsHiddenNote,
    findingsToggleLabel,
    hiddenFindings,
    NO_FIX_AVAILABLE,
    SCAN_BLOCKED,
    SCAN_CLEAN,
    SCAN_NOT_CHECKED,
    scanGraceNote,
    scanStaleNote,
} from './scanFindings';

export interface ScanFinding {
    vulnerability_id: string;
    severity: Severity;
    severity_label: string;
    package_name: string;
    installed_version: string | null;
    fixed_version: string | null;
    first_seen_at: string;
}

export interface ScanCard {
    status: 'pending' | 'ok' | 'failed';
    status_label: string;
    // Null on the portal card: the scanner's product/version is operator-internal detail,
    // withheld from the customer (ScanCardPresenter's `$forCustomer` mode). Not rendered
    // here either way — kept nullable so the type says what the payload actually carries.
    scanner: string | null;
    // A relative stamp ("vor 3 Tagen"), the same as every other timestamp this page
    // renders (e.g. `pushed_at`) — never the raw `Y-m-d H:i:s` a customer would have to
    // parse themselves.
    scanned_at: string | null;
    // The exact stamps of the last verdict and of the last failed attempt, never rendered.
    // The admin Docker page tells a finished rescan from an unchanged card by them: the
    // relative `scanned_at` moves with the clock, and a rescan writes no `pending` row once
    // a verdict exists. Null on the portal card, which never polls.
    scanned_at_exact: string | null;
    failed_at_exact: string | null;
    stale: boolean;
    error: string | null;
    counts: { critical: number; high: number; medium: number; low: number; unknown: number };
    blocked: boolean;
    blocks_at: string | null;
    /**
     * How many findings the verdict holds — NOT `findings.length`. A Debian-based image
     * routinely reports several hundred CVEs and `ScanCardPresenter` caps what it sends
     * (the admin page embeds this card for every manifest of a repository), so the table
     * below shows the worst of them and says how many it is not showing.
     */
    findings_total: number;
    /** The worst findings, capped — see `findings_total`. */
    findings: ScanFinding[];
}

/**
 * The verdict for one image, rendered identically in the console and in the portal.
 *
 * `scan === null` is NOT CHECKED and says so. Rendering it as "keine Funde" would turn a
 * scanner nobody has run into a clean bill of health — the single most misleading thing
 * this component could do.
 */
const props = defineProps<{ scan: ScanCard | null }>();

const open = ref(false);
const chips = computed(() => (props.scan ? severityCounts(props.scan.counts) : []));
const hidden = computed(() => (props.scan ? hiddenFindings(props.scan.findings_total, props.scan.findings.length) : 0));
</script>

<template>
    <div v-if="scan === null" class="text-sm text-muted-foreground">{{ SCAN_NOT_CHECKED }}</div>

    <div v-else class="flex flex-col gap-2 text-sm">
        <div class="flex flex-wrap items-center gap-2">
            <Badge v-for="chip in chips" :key="chip.severity" v-bind="severityBadge(chip.severity)">{{ chip.label }}</Badge>
            <span v-if="chips.length === 0 && scan.status === 'ok'" class="text-muted-foreground">{{ SCAN_CLEAN }}</span>
            <!-- `pending` and `failed` are DIFFERENT statements ("nobody has looked yet" vs.
                 "we looked and it went wrong" — ScanStatus's own docblock) and must not
                 render identically. Before this, `pending` matched none of the branches
                 here and the whole card went blank — an operator who just clicked "Jetzt
                 prüfen" saw an EMPTIER cell than the "Noch nicht geprüft" it replaced. -->
            <span v-if="scan.status === 'pending'" class="text-muted-foreground">{{ scan.status_label }}</span>
            <span v-if="scan.status === 'failed'" class="text-destructive-on-wash">{{ scan.status_label }}</span>
        </div>

        <p v-if="scan.blocked" class="text-destructive-on-wash">{{ SCAN_BLOCKED }}</p>
        <p v-else-if="scan.blocks_at" class="text-warning-on-wash">{{ scanGraceNote(scan.blocks_at) }}</p>

        <p v-if="scan.stale" class="text-warning-on-wash">{{ scanStaleNote(scan.scanned_at, scan.error) }}</p>

        <!-- The panel exists only while open. Its own padding indents the table under the
             caret; the negative margin pulls the row flush with the chips above.

             `w-0 min-w-full` on the table's scroll box: a zero intrinsic width, so the six
             columns never count towards the width of whatever holds this card (the admin
             Docker page's table cell would otherwise grow to fit them and push its own
             columns out of view), while `min-w-full` still fills the space it is given.
             The box then scrolls the findings sideways inside itself. -->
        <Disclosure v-if="scan.findings.length > 0" v-model:open="open" :summary="findingsToggleLabel(open, scan.findings_total)" class="-mx-2.5">
            <Table :aria-label="FINDINGS_TABLE_LABEL" class="text-foreground" container-class="w-0 min-w-full">
                <TableHeader>
                    <TableRow>
                        <TableHead v-for="column in FINDINGS_COLUMNS" :key="column">{{ column }}</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    <TableRow v-for="finding in scan.findings" :key="`${finding.vulnerability_id}-${finding.package_name}`" class="last:border-b-0">
                        <TableCell>
                            <Badge v-bind="severityBadge(finding.severity)">{{ finding.severity_label }}</Badge>
                        </TableCell>
                        <TableCell class="font-mono">{{ finding.vulnerability_id }}</TableCell>
                        <TableCell class="font-mono">{{ finding.package_name }}</TableCell>
                        <TableCell class="font-mono">{{ finding.installed_version ?? '—' }}</TableCell>
                        <TableCell :class="finding.fixed_version ? 'font-mono whitespace-normal' : 'whitespace-normal text-muted-foreground'">
                            {{ finding.fixed_version ?? NO_FIX_AVAILABLE }}
                        </TableCell>
                        <TableCell>{{ formatDay(finding.first_seen_at) }}</TableCell>
                    </TableRow>
                </TableBody>
            </Table>
            <p v-if="hidden > 0" class="mt-2 text-xs text-muted-foreground">{{ findingsHiddenNote(hidden) }}</p>
        </Disclosure>
    </div>
</template>
