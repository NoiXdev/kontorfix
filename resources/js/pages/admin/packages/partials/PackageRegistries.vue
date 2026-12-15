<script setup lang="ts">
import { Link } from '@inertiajs/vue3';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@noix-dev/brix-vue';
import { elsewhereNote, NO_REGISTRY, REGISTRY_COLUMNS, REGISTRY_TABLE_LABEL } from '../adminPackages';

/**
 * The registries a package is in, as far as this viewer can see them, plus a count of the rest.
 * Each name opens its registry (V27). Shared by the package page and the Docker repository page.
 */
const props = defineProps<{
    groups: {
        id: string;
        name: string;
        slug: string;
        // The registry's path, from App\Services\Registry\RegistryUrl — the slug alone is only
        // the second of the address's two segments.
        url_path: string;
    }[];
    // Registries outside this viewer's reach. The server sends 0 to a receiving viewer.
    sharedElsewhere: number;
}>();
</script>

<template>
    <div class="rounded-xl border border-border bg-card px-2">
        <Table :aria-label="REGISTRY_TABLE_LABEL">
            <TableHeader>
                <TableRow>
                    <TableHead v-for="column in REGISTRY_COLUMNS" :key="column">{{ column }}</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                <TableRow v-for="group in props.groups" :key="group.id">
                    <TableCell class="break-words whitespace-normal">
                        <Link :href="route('admin.groups.show', group.id)" class="font-medium text-primary-on-wash hover:underline">{{
                            group.name
                        }}</Link>
                    </TableCell>
                    <TableCell class="font-mono break-words whitespace-normal text-muted-foreground">{{ group.url_path }}</TableCell>
                </TableRow>
                <TableRow v-if="props.sharedElsewhere > 0">
                    <TableCell :colspan="REGISTRY_COLUMNS.length" class="break-words whitespace-normal text-muted-foreground">
                        {{ elsewhereNote(props.sharedElsewhere) }}
                    </TableCell>
                </TableRow>
                <TableEmpty
                    v-if="props.groups.length === 0 && props.sharedElsewhere === 0"
                    :colspan="REGISTRY_COLUMNS.length"
                    class="text-muted-foreground"
                >
                    {{ NO_REGISTRY }}
                </TableEmpty>
            </TableBody>
        </Table>
    </div>
</template>
