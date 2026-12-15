<script setup lang="ts">
import { useForm } from '@inertiajs/vue3';
import { Button, Callout, Card, CardContent, FormField, Input, SwitchField, Textarea } from '@noix-dev/brix-vue';
import { computed, ref, useId, watch } from 'vue';
import { ABANDONMENT_FORM, DANGER_ZONE, replacementPlaceholder, SHARE_FORM } from '../adminPackages';
import DeletePackageDialog from './DeletePackageDialog.vue';

/**
 * The Verwaltung tab of the package page and of the Docker repository page: the abandonment
 * form, the share form and the danger zone (V32). Every write keeps the scroll position; the
 * server answers abandonment and share with back(), and a delete from here with the index.
 */
const props = defineProps<{
    package: {
        id: string;
        type: string;
        name: string;
        abandoned_at: string | null;
        replacement_package: string | null;
        abandonment_reason: string | null;
        shared: boolean;
    };
    // Whether the viewer holds the share-packages ability. Passed from the server, since the
    // rule behind it is not something the client knows.
    canSharePackages: boolean;
}>();

// --- Abandonment ---
const abandonmentForm = useForm({
    abandoned: props.package.abandoned_at !== null,
    replacement_package: props.package.replacement_package ?? '',
    abandonment_reason: props.package.abandonment_reason ?? '',
});

// Clearing the switch discards the dependent fields.
watch(
    () => abandonmentForm.abandoned,
    (abandoned) => {
        if (!abandoned) {
            abandonmentForm.replacement_package = '';
            abandonmentForm.abandonment_reason = '';
        }
    },
);

function saveAbandonment() {
    abandonmentForm
        .transform((d) => ({
            abandoned: d.abandoned,
            replacement_package: d.abandoned ? d.replacement_package || null : null,
            abandonment_reason: d.abandoned ? d.abandonment_reason || null : null,
        }))
        .put(route('admin.packages.abandonment', props.package.id), { preserveScroll: true });
}

// --- Shared ---
const sharedForm = useForm({ shared: props.package.shared });

// The server's refusal (customer-owned, still assigned or licensed elsewhere) sits under the
// switch and is read as part of its description.
const sharedErrorId = useId();

function saveShared() {
    sharedForm.put(route('admin.packages.shared', props.package.id), { preserveScroll: true });
}

// --- Delete ---
const deleteOpen = ref(false);
const deleteTarget = computed(() => ({ id: props.package.id, name: props.package.name }));
</script>

<template>
    <div class="flex max-w-xl flex-col gap-4">
        <Card>
            <CardContent>
                <form class="flex flex-col gap-4" @submit.prevent="saveAbandonment">
                    <SwitchField v-model="abandonmentForm.abandoned" side="start" :label="ABANDONMENT_FORM.toggle" />

                    <template v-if="abandonmentForm.abandoned">
                        <FormField v-slot="{ attrs }" :label="ABANDONMENT_FORM.replacement" :error="abandonmentForm.errors.replacement_package">
                            <Input
                                v-bind="attrs"
                                v-model="abandonmentForm.replacement_package"
                                :placeholder="replacementPlaceholder(props.package.type)"
                                autocomplete="off"
                                class="font-mono"
                            />
                        </FormField>

                        <FormField v-slot="{ attrs }" :label="ABANDONMENT_FORM.reason" :error="abandonmentForm.errors.abandonment_reason">
                            <Textarea
                                v-bind="attrs"
                                v-model="abandonmentForm.abandonment_reason"
                                rows="3"
                                :placeholder="ABANDONMENT_FORM.reasonPlaceholder"
                            />
                        </FormField>
                    </template>

                    <div>
                        <Button type="submit" :loading="abandonmentForm.processing">{{ ABANDONMENT_FORM.save }}</Button>
                    </div>
                </form>
            </CardContent>
        </Card>

        <Card v-if="props.canSharePackages">
            <CardContent>
                <form class="flex flex-col gap-4" @submit.prevent="saveShared">
                    <div class="flex flex-col gap-1.5">
                        <SwitchField
                            v-model="sharedForm.shared"
                            side="start"
                            :label="SHARE_FORM.toggle"
                            :description="SHARE_FORM.description"
                            :aria-describedby="sharedForm.errors.shared ? sharedErrorId : undefined"
                            :aria-invalid="sharedForm.errors.shared ? 'true' : undefined"
                        />
                        <p v-if="sharedForm.errors.shared" :id="sharedErrorId" class="text-sm text-destructive">{{ sharedForm.errors.shared }}</p>
                    </div>

                    <div>
                        <Button type="submit" :loading="sharedForm.processing">{{ SHARE_FORM.save }}</Button>
                    </div>
                </form>
            </CardContent>
        </Card>

        <!-- The danger zone (V32). brix draws no such block, so a danger Callout carries it: the
             tone's own wash, edge and ink, and its glyph so the danger is not colour alone. -->
        <Callout tone="danger" :title="DANGER_ZONE.title" title-as="h3">
            <p>{{ DANGER_ZONE.text }}</p>
            <template #actions>
                <Button type="button" variant="outline" size="sm" @click="deleteOpen = true">{{ DANGER_ZONE.action }}</Button>
            </template>
        </Callout>

        <DeletePackageDialog v-model:open="deleteOpen" :target="deleteTarget" />
    </div>
</template>
