<script setup lang="ts">
import { syncStatusLabel, syncStatusTone } from '@/lib/syncStatus';
import type { SyncStatus } from '@/lib/syncStatusPoll';
import { Badge } from '@noix-dev/brix-vue';

defineProps<{
    status: SyncStatus;
}>();
</script>

<template>
    <Badge :tone="syncStatusTone(status)">{{ syncStatusLabel(status) }}</Badge>
</template>
