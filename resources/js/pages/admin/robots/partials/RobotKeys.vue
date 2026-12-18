<script setup lang="ts">
import { formatDay } from '@/lib/dates';
import { permissionLabel } from '@/lib/roles';
import { Badge, Button, RelativeTime, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@noix-dev/brix-vue';
import { INDEX_COPY, KEYS_COPY, type RobotKey } from '../robots';

/**
 * A robot's keys (V72), drawn in the robot's expanded row. A revoked key stays, greyed inside
 * each cell (brix rows take no class) and struck through, with the day it was revoked. The
 * status comes from the server and is never re-derived here.
 */
const props = defineProps<{
    robot: string;
    keys: RobotKey[];
}>();

const emit = defineEmits<{
    (e: 'revoke', key: RobotKey): void;
}>();

function muted(key: RobotKey): string {
    return key.status === 'revoked' ? 'text-muted-foreground' : '';
}
</script>

<template>
    <Table :aria-label="INDEX_COPY.keysToggleLabel(props.robot)">
        <TableHeader>
            <TableRow>
                <TableHead>{{ KEYS_COPY.columns.name }}</TableHead>
                <TableHead>{{ KEYS_COPY.columns.permission }}</TableHead>
                <TableHead>{{ KEYS_COPY.columns.created }}</TableHead>
                <TableHead>{{ KEYS_COPY.columns.expires }}</TableHead>
                <TableHead>{{ KEYS_COPY.columns.lastUsed }}</TableHead>
                <TableHead class="text-right"
                    ><span class="sr-only">{{ KEYS_COPY.revoke }}</span></TableHead
                >
            </TableRow>
        </TableHeader>
        <TableBody>
            <TableRow v-for="key in props.keys" :key="key.id">
                <TableCell class="[overflow-wrap:break-word] whitespace-normal">
                    <span class="font-mono" :class="key.status === 'revoked' ? 'text-muted-foreground line-through' : ''">{{ key.name }}</span>
                    <span v-if="key.status === 'revoked' && key.revoked_at !== null" class="mt-1 block text-xs text-muted-foreground">{{
                        KEYS_COPY.revokedOn(key.revoked_at)
                    }}</span>
                </TableCell>
                <TableCell :class="muted(key)">
                    <span v-if="key.status === 'revoked'">{{ permissionLabel(key.permission) }}</span>
                    <Badge v-else :tone="key.permission === 'write' ? 'warning' : 'neutral'">{{ permissionLabel(key.permission) }}</Badge>
                </TableCell>
                <TableCell class="text-muted-foreground">{{ key.created_at !== null ? formatDay(key.created_at) : '—' }}</TableCell>
                <TableCell class="text-muted-foreground">
                    <Badge v-if="key.status === 'expired'" tone="danger">{{ KEYS_COPY.expired }}</Badge>
                    <template v-else>{{ key.expires_at !== null ? formatDay(key.expires_at) : '—' }}</template>
                </TableCell>
                <TableCell class="text-muted-foreground">
                    <RelativeTime v-if="key.last_used_at_iso !== null" :datetime="key.last_used_at_iso" :focusable="false" />
                    <template v-else>{{ KEYS_COPY.never }}</template>
                </TableCell>
                <TableCell class="text-right">
                    <Button
                        v-if="key.status !== 'revoked'"
                        variant="ghost"
                        size="sm"
                        :aria-label="KEYS_COPY.revokeKeyLabel(key.name)"
                        @click="emit('revoke', key)"
                    >
                        {{ KEYS_COPY.revoke }}
                    </Button>
                </TableCell>
            </TableRow>
        </TableBody>
    </Table>
</template>
