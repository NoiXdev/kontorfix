<script setup lang="ts">
import { ROLE_OPTIONS } from '@/lib/roles';
import { useForm } from '@inertiajs/vue3';
import { Button, Card, CardContent, FormField, Input, SearchSelect, SelectField, Switch } from '@noix-dev/brix-vue';
import { Plus } from 'lucide-vue-next';
import { computed } from 'vue';
import { CREATE_COPY } from '../robots';

/**
 * The create form (inventory §5): today's fields and POST, on brix parts. The index shows it
 * behind „Robot anlegen“ and hides it again after a save. An organization is required even for a
 * global robot, as today. The visit keeps the page's state, so a held key survives it (V56).
 */
const props = defineProps<{
    organizations: { id: string; name: string }[];
}>();

const emit = defineEmits<{
    (e: 'created'): void;
}>();

const form = useForm({
    name: '',
    organization_id: '',
    role: 'member',
    is_super_admin: false,
});

const organizationOptions = computed(() => props.organizations.map((o) => ({ value: o.id, label: o.name })));

// brix's search select holds `null` for nothing chosen; the server field is the empty string.
const organizationId = computed({
    get: () => (form.organization_id === '' ? null : form.organization_id),
    set: (value: string | number | null) => (form.organization_id = value === null ? '' : String(value)),
});

function submit() {
    form.post(route('admin.robots.store'), {
        preserveScroll: true,
        preserveState: true,
        onSuccess: () => {
            form.reset();
            emit('created');
        },
    });
}
</script>

<template>
    <Card class="py-4">
        <CardContent>
            <form class="flex flex-col gap-4" @submit.prevent="submit">
                <div class="grid gap-4 sm:grid-cols-[1fr_1fr_12rem]">
                    <FormField v-slot="{ attrs }" :label="CREATE_COPY.name" :error="form.errors.name">
                        <Input v-bind="attrs" v-model="form.name" :placeholder="CREATE_COPY.namePlaceholder" autocomplete="off" />
                    </FormField>
                    <FormField v-slot="{ attrs }" :label="CREATE_COPY.organization" :error="form.errors.organization_id">
                        <SearchSelect
                            v-bind="attrs"
                            v-model="organizationId"
                            :options="organizationOptions"
                            :placeholder="CREATE_COPY.organizationPlaceholder"
                        />
                    </FormField>
                    <FormField v-slot="{ attrs }" :label="CREATE_COPY.role" :error="form.errors.role">
                        <SelectField v-bind="attrs" v-model="form.role" :options="[...ROLE_OPTIONS]" />
                    </FormField>
                </div>

                <FormField v-slot="{ attrs }" :label="CREATE_COPY.global" :hint="CREATE_COPY.globalHint" :error="form.errors.is_super_admin">
                    <Switch v-bind="attrs" v-model="form.is_super_admin" />
                </FormField>

                <div class="flex justify-end">
                    <Button type="submit" :loading="form.processing">
                        <Plus class="size-4" />
                        {{ CREATE_COPY.submit }}
                    </Button>
                </div>
            </form>
        </CardContent>
    </Card>
</template>
