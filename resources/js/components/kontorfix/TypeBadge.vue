<script setup lang="ts">
import { Badge } from '@noix-dev/brix-vue';
import { computed } from 'vue';

const props = defineProps<{
    type: 'composer' | 'npm' | 'python' | 'docker';
}>();

// A hue per ecosystem, drawn by brix from the theme's roles. The `tone` prop is not used: a
// tone names a state, and an ecosystem is a category.
//   composer: `teal` is the theme's own primary pair (copper in kontorfix).
//   npm:      `orange` is the second brand ramp, which kontorfix binds to verdigris.
//   python:   `blue`. The `info` tone would be the better word, but kontorfix binds no info
//             role, so it would fall back to primary and look like composer.
//   docker:   `neutral`. A Docker repository is a Package like any other one row down (see
//             DockerTags.vue), so it gets no accent that would suggest another property.
const hues = {
    composer: 'teal',
    npm: 'orange',
    python: 'blue',
    docker: 'neutral',
} as const;

const hue = computed(() => hues[props.type]);
</script>

<template>
    <Badge :hue="hue" class="font-mono">{{ type }}</Badge>
</template>
