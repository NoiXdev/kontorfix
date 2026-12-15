<script setup lang="ts">
import { Badge } from '@noix-dev/brix-vue';

/**
 * The marker for a package released to other organizations.
 *
 * One component rather than a repeated span: the badge appears in the package listing, in
 * the package detail page's header, in the assignment picker's search results and selection
 * chips, in a registry's package table, and on the customer portal's landing page. An
 * operator has to be able to recognise "this is not only yours" at a glance in all of them,
 * which a per-site copy of the classes stops guaranteeing the first time one of them is
 * restyled.
 *
 * The detail page's header is the one that is easy to forget: the shared toggle there
 * renders only for a caller who may change the flag, so the header badge is the only place
 * everyone else learns the package is shared at all.
 *
 * Verdigris, matching the package listing's original marker. The theme binds verdigris as
 * `--brand-alt`, and brix `Badge` draws that ramp under its `orange` hue. Deliberately a hue
 * and not a `warning` tone: sharing is a normal state, not a warning.
 *
 * The TOOLTIP is a prop because the same fact reads from two sides. The default is the
 * operator's — what they may do with the package. On the customer portal the same badge
 * means something they cannot act on at all: it is not their package, it was provided to
 * them. Naming an operator capability there would tell a customer they may assign the
 * package to other organizations' registries, which they may not. A prop rather than a
 * second component, so the badge itself stays recognisably one badge.
 */
withDefaults(defineProps<{ title?: string }>(), {
    title: 'Freigegeben: dieses Paket kann Registries anderer Organisationen zugewiesen werden.',
});
</script>

<template>
    <Badge hue="orange" :title="title">geteilt</Badge>
</template>
