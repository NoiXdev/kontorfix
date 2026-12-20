<script setup lang="ts">
import ConfirmFirst from '@/components/kontorfix/ConfirmFirst.vue';
import { useConfirmFreshness } from '@/composables/useConfirmFreshness';
import { scrubFlash } from '@/composables/useHeldFlash';
import { useUrlParam } from '@/composables/useUrlParam';
import { abilityChoices, fixedAbilityNote, TOKEN_EXPIRY_CHOICES, withExpiry, type TokenExpiryChoice } from '@/pages/portal/portalTokens';
import { type SharedData } from '@/types';
import { useForm, usePage } from '@inertiajs/vue3';
import {
    Button,
    CodeSnippet,
    FormField,
    Input,
    Select,
    SelectContent,
    SelectField,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from '@noix-dev/brix-vue';
import { Plus } from 'lucide-vue-next';
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { type ParameterValue, type RouteList } from 'ziggy-js';
import { dockerDomainNote, dockerOrgSetupSnippet, dockerSetupSnippet, dockerStepTitle, type OrgDockerGroup, type SetupAudience } from './dockerSetup';
import {
    copyStepLabel,
    CREATE_FLAG,
    existingTokenChoice,
    noEcosystemMessage,
    offersMinting,
    offersPublishing,
    stepsForEcosystems,
    tokenChoice,
    tokenFromChoice,
    tokenReuseHint,
    withCreateFlag,
} from './registrySetup';

interface Snippets {
    // composer/auth/npm/pip: present for a single registry's snippet set (for(Group)) and,
    // individually, for the organization-wide one (forOrganization()) whenever the
    // corresponding ecosystem is enabled — see that method's doc comment, point 3. Optional
    // here so the SAME interface fits both payloads; `steps` below drops a step outright
    // when its field is absent rather than rendering a blank block.
    composer?: string;
    auth?: string;
    npm?: string;
    pip?: string;
    // ABSENT ENTIRELY from the organization-wide snippet set, even when Python is enabled:
    // publishing targets one registry, never the organization as a whole, so there is no
    // ~/.pypirc block to offer there (see SetupSnippetBuilder::forOrganization()'s doc
    // comment, point 1). This is the one field whose absence does NOT follow from `types`
    // alone — python enabled still means no twine — so the twine step is gated on this
    // field being present, not on `types` including python the way the pip step is.
    twine?: string;
    // Docker's raw facts for ONE registry, not a finished snippet — see
    // SetupSnippetBuilder::for()'s doc comment. Present together for a single registry's
    // snippet set; ABSENT together — replaced by `dockerGroups` below — for the
    // organization-wide one, which has no single registry to compute them for.
    dockerHost?: string;
    dockerRepositoryPrefix?: string;
    dockerHasDomain?: boolean;
    dockerExample?: string | null;
    // The organization-wide Docker section (Task 7): every registry of the organization,
    // each entry self-consistent (its own dockerHost paired with its own
    // dockerRepositoryPrefix — never the `dockerHost` above paired with a different entry's
    // prefix, see SetupSnippetBuilder::forOrganization()'s doc comment, point 2). Present
    // only for the organization-wide payload.
    dockerGroups?: OrgDockerGroup[];
}

interface PersonalToken {
    id: string;
    name: string;
    ability: string;
}

const props = withDefaults(
    defineProps<{
        snippets: Snippets;
        storeRoute: keyof RouteList;
        // Route parameters for `storeRoute`, for a store route that is addressed rather than
        // global — the portal's token route carries the organization slug in its path.
        storeRouteParams?: ParameterValue;
        storePayload?: Record<string, unknown>;
        personalTokens?: PersonalToken[];
        // Which ecosystems to show setup steps for — the types the organization MAY serve
        // (RegistryTypeService::effectiveFor()), never the types of the packages already in the
        // registry. Both callers used to derive it from the package list, which meant an empty
        // registry showed no instructions at all; for images that is the normal first state,
        // because nobody pushes a first image into a registry whose address is written nowhere.
        //
        // REQUIRED, for the same reason `audience` below is: with the prop meaning "permitted"
        // rather than "present", `[]` is a definite answer — this organization may serve
        // nothing — and any default substituted for it prints instructions against endpoints
        // that answer 404. See stepsForEcosystems() in registrySetup.ts.
        types: string[];
        // Who is reading. It changes exactly one sentence — the note under the Docker snippet
        // on a registry with no custom domain — and it is REQUIRED rather than defaulted,
        // because the wrong default is not a cosmetic miss: the operator's version names
        // Registry → Domains, a console page a portal account cannot open at all.
        audience: SetupAudience;
        // Whether to offer minting at all. Omitted → yes, which is the console's case: every
        // caller there is already an admin or maintainer of the organization. The portal passes
        // the shared `portal.may_mint_tokens`, so an operator standing in a customer's portal is
        // not offered a form the server would then refuse — the same reason portal/Registry.vue
        // hides its own token form, and this is the portal's SECOND way to the same POST.
        mayMint?: boolean;
        // Whether to offer the publish ability. Omitted → yes, the console's case again: an
        // admin or maintainer of the organization, which is exactly whom
        // RegistryTokenPolicy::create() allows Publish. The portal passes
        // `portal.may_publish_tokens`, so a plain member is offered "Lesen" alone rather than a
        // choice the server answers 403 to — the refusal PublishTokenEscalationTest already
        // pins.
        mayPublish?: boolean;
        // A sentence shown beside the mint form, or omitted for none — the console and the
        // per-registry portal tab both omit it, since a token minted THERE carries the one
        // group's id and reaches nowhere else. Task 7's organization-wide tab passes
        // `orgTokenScopeWarning()`: a token minted there carries no group at all and resolves
        // against every registry of the organization, including one this portal never lists.
        tokenScopeNote?: string;
        // Whether this reader may attach a hostname (V43), which is the instance operator's alone.
        // It only changes the operator's Docker note: without the right, it no longer points at
        // the Domains form. Omitted → yes; the portal never passes it (its note ignores it).
        canAttachDomain?: boolean;
    }>(),
    // A Boolean prop left out would otherwise arrive as `false`. `mayMint` and `mayPublish` are
    // defaulted to `undefined` for that reason: without a default, Vue cast the console's
    // omitted props to `false`, so `offersMinting()` and `offersPublishing()` never saw the
    // "omitted means yes" case and the console Einrichtung tab offered no minting at all.
    // registrySetupProps.test.ts pins this against the compiled props.
    { mayMint: undefined, mayPublish: undefined, canAttachDomain: true },
);

const mayMint = computed(() => offersMinting(props.mayMint));

// V15: a picker only when there is a choice. `offersPublishing()` keeps the console's omitted
// prop meaning yes; a plain member in the portal gets the fixed „Recht: Lesen“ note instead
// of a menu with one option.
const abilityOptions = computed(() => abilityChoices(offersPublishing(props.mayPublish)));
const offersAbilityPicker = computed(() => abilityOptions.value.length > 1);
const abilityNote = computed(() => fixedAbilityNote(offersPublishing(props.mayPublish)));

/**
 * The token stand-in the server writes into every snippet, so that substituting a freshly
 * minted token is a plain string replace.
 *
 * IT IS A CONTRACT, NOT COPY, and that is why it is not a string to reword in passing.
 * `SetupSnippetBuilder` emits this exact literal into composer's auth.json, .npmrc,
 * pip.conf, .netrc and twine's config, and SetupSnippetBuilderTest asserts it there three
 * times across two cases. Changing it on this side alone would redden NOTHING: the
 * substitution below would simply stop matching, and the customer would copy a snippet
 * still carrying the placeholder after minting a token — into their own .npmrc. A
 * rewording is a coordinated change to the builder, this constant and those assertions at
 * once.
 *
 * It is also not a sentence addressed to the reader. It is angle-bracketed metasyntax
 * inside a config file, the same shape as the `<slug>` and `<organisation>` placeholders
 * this console already uses, so it carries no address form (formal or informal) at all.
 */
const PLACEHOLDER = '<token>';

const sessionTokens = ref<{ name: string; value: string }[]>([]);
const activeToken = ref('');

const page = usePage<SharedData>();
const plainTextToken = computed(() => page.props.flash?.plainTextToken ?? null);

// One ref on purpose: a later control outside this box (V19) opens the same form by setting it.
/** The current page with the open-create flag set: where a confirmation returns to reopen the form. */
function createReturnTo(): string {
    return withCreateFlag(window.location.pathname, window.location.search);
}

const showCreate = ref((props.personalTokens?.length ?? 0) === 0);
const createForm = ref<HTMLFormElement | null>(null);
const { isFresh, confirmFirst } = useConfirmFreshness();
// G9-9: set on the return path of a stale opener, so the page comes back with the form open.
const createFlag = useUrlParam(CREATE_FLAG);

/** Opens the create form, scrolls it into view and puts the focus in its Name field. */
async function revealCreate() {
    showCreate.value = true;
    await nextTick();
    createForm.value?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    document.getElementById('setup_token_name')?.focus({ preventScroll: true });
}

/**
 * V19: opens the create form from outside this box (the org tokens table's own button). A no-op
 * for a viewer who may not mint.
 */
async function openCreate() {
    // The computed, not the prop: an omitted `mayMint` means yes (`offersMinting`).
    if (!mayMint.value) {
        return;
    }

    // Stale (asked of the clock, not a timer that may have slept): the form is not offered, so go
    // and confirm. The return carries the open-create flag, and the page comes back to this tab
    // with the form open (the mount handler below).
    if (!isFresh()) {
        confirmFirst(createReturnTo());
        return;
    }

    await revealCreate();
}

defineExpose({ openCreate });

/**
 * The in-box „Token erstellen“ button. Closing stays a plain toggle; opening goes through
 * openCreate(), so a stale session returns from the confirmation with the form open.
 */
function toggleCreate() {
    if (showCreate.value) {
        showCreate.value = false;
        return;
    }

    void openCreate();
}

// The flag is read once and always leaves the URL (`replaceState`), so Back and a reload come back
// closed. It opens the form only for a viewer who may mint, and only while fresh: never through
// openCreate(), whose stale branch would send a still-stale return straight back to confirm.
onMounted(() => {
    if (createFlag.value === null) {
        return;
    }

    createFlag.value = null;
    if (mayMint.value && isFresh()) {
        void revealCreate();
    }
});

// V16: kept beside the form rather than in it, so „Nie“ posts exactly the payload it always
// did and only a chosen expiry adds `expires_at`.
const expiry = ref<TokenExpiryChoice>('never');
// `expires_at` is not a key of the form's data, so its server error is read through a wider type.
const expiresError = computed(() => (form.errors as Record<string, string | undefined>).expires_at);

const form = useForm({
    name: '',
    ability: 'read' as 'read' | 'publish',
    ...(props.storePayload ?? {}),
});

const awaitingToken = ref(false);
const pendingName = ref('');

watch(plainTextToken, (value) => {
    if (value && awaitingToken.value) {
        sessionTokens.value.push({ name: pendingName.value, value });
        activeToken.value = value;
        awaitingToken.value = false;
        showCreate.value = false;
        // The token is in `sessionTokens` now; the history entry must not keep it.
        void scrubFlash(['plainTextToken']);
    }
});

function createAndInsert() {
    pendingName.value = form.name;
    awaitingToken.value = true;
    const chosen = expiry.value;
    form.transform((data) => withExpiry({ ...data, ...(props.storePayload ?? {}) }, chosen, page.props.serverToday)).post(
        route(props.storeRoute, props.storeRouteParams),
        {
            preserveScroll: true,
            onSuccess: () => {
                form.reset('name');
                expiry.value = 'never';
            },
            onError: () => {
                awaitingToken.value = false;
            },
        },
    );
}

/**
 * The five text snippets a minted token gets substituted into. Deliberately NOT `Snippets`:
 * the Docker step's fields are raw facts rather than text, they carry no `<token>` at all
 * (`docker login` prompts for the password instead of taking it on a command line that
 * lands in the shell history), and typing this as the whole payload would force four (or,
 * for `dockerGroups`, a whole list of) fields to be copied through a map that has nothing to
 * do with them.
 */
type TextSnippetKey = 'composer' | 'auth' | 'npm' | 'pip' | 'twine';

// Partial, not `Record<TextSnippetKey, string>`: the organization-wide payload
// (forOrganization()) omits `twine` always and `composer`/`auth`/`npm`/`pip` whenever the
// corresponding ecosystem is disabled — see Snippets' own doc comments. `undefined` here is
// what tells `steps` below to drop the step rather than render a blank block.
const substituted = computed<Partial<Record<TextSnippetKey, string>>>(() => {
    const t = activeToken.value;
    const sub = (s?: string) => (s === undefined ? undefined : t ? s.split(PLACEHOLDER).join(t) : s);
    return {
        composer: sub(props.snippets.composer),
        auth: sub(props.snippets.auth),
        npm: sub(props.snippets.npm),
        pip: sub(props.snippets.pip),
        twine: sub(props.snippets.twine),
    };
});

// Each step belongs to an ecosystem so it can be shown only for the registry's types.
const stepDefs = [
    { key: 'composer', eco: 'composer', title: 'Composer einrichten' },
    { key: 'auth', eco: 'composer', title: 'Composer-Zugang (auth.json)' },
    { key: 'npm', eco: 'npm', title: 'npm einrichten' },
    { key: 'pip', eco: 'python', title: 'pip einrichten' },
    { key: 'twine', eco: 'python', title: 'Veröffentlichen mit twine' },
    { key: 'docker', eco: 'docker', title: dockerStepTitle() },
] as const;

interface Step {
    key: string;
    title: string;
    /** The copyable block. Every step has one — there is no address-less state left. */
    content: string;
    /** A sentence under the block, or '' for none. Today only the per-registry Docker step
     *  sets it, on a registry with no custom domain: the commands above work as they stand,
     *  and this says what a hostname of its own would change. */
    note: string;
}

/**
 * The Docker step, or null when there is genuinely nothing to show — which is null's ONLY
 * meaning here: a per-registry payload always has one (every registry has a working Docker
 * address, per SetupSnippetBuilder::for()'s own doc comment), and an organization-wide one
 * has none only when the organization has no registry at all yet.
 *
 * `dockerGroups` (organization-wide, Task 7) is checked FIRST and independently of
 * `dockerHost`: forOrganization() sets both `dockerHost` and `dockerGroups` together (see its
 * doc comment), so branching on `dockerHost` alone would print the per-registry block — built
 * from that shared top-level host and no prefix at all — for a payload that has a whole list
 * of registries to name instead.
 */
function dockerStep(): Step | null {
    if (props.snippets.dockerGroups !== undefined) {
        if (props.snippets.dockerGroups.length === 0) {
            return null;
        }

        return {
            key: 'docker',
            title: dockerStepTitle(),
            content: dockerOrgSetupSnippet(props.snippets.dockerGroups),
            // No domain note here: each entry's own `dockerHost` already accounts for a
            // custom domain (RegistryUrl::dockerHost() per group), so there is no single
            // "this registry has no domain yet" sentence that could describe the whole list.
            note: '',
        };
    }

    if (props.snippets.dockerHost === undefined) {
        return null;
    }

    return {
        key: 'docker',
        title: dockerStepTitle(),
        // Built from the raw facts rather than read out of `substituted`: this block
        // carries no <token> to replace at all — `docker login` prompts for the password
        // instead of taking it on a command line that lands in the shell history.
        content: dockerSetupSnippet(props.snippets.dockerHost, props.snippets.dockerRepositoryPrefix ?? '', props.snippets.dockerExample),
        note: props.snippets.dockerHasDomain ? '' : dockerDomainNote(props.audience, props.canAttachDomain),
    };
}

const steps = computed<Step[]>(() =>
    stepsForEcosystems(stepDefs, props.types)
        .map((s): Step | null => {
            if (s.key === 'docker') {
                return dockerStep();
            }

            const content = substituted.value[s.key];

            // undefined, not an empty string: the organization-wide payload's `twine` is
            // absent even when `types` includes python (see Snippets' doc comment on that
            // field), and gating on the field's presence — not merely on `types` — is what
            // drops the step rather than rendering a block for a section the builder never
            // sent.
            return content === undefined ? null : { key: s.key, title: s.title, content, note: '' };
        })
        .filter((s): s is Step => s !== null),
);

// The chooser speaks `tokenChoice()` values; `activeToken` stays '' for "no token", which is
// what the substitution above reads.
const chooserValue = computed({
    get: () => tokenChoice(activeToken.value),
    set: (value: string) => {
        activeToken.value = tokenFromChoice(value);
    },
});

function onChooserChange(value: unknown) {
    if (typeof value === 'string') {
        chooserValue.value = value;
    }
}
</script>

<template>
    <div class="flex flex-col gap-4">
        <div class="rounded-xl border border-border bg-card p-4 text-card-foreground">
            <div class="flex flex-wrap items-end gap-2">
                <FormField v-slot="{ attrs }" label="Token für die Snippets" class="min-w-56 flex-1">
                    <!-- Composed rather than SelectField: the two runs of options are groups
                         under their own labels, which SelectField's flat list cannot draw. -->
                    <Select :model-value="chooserValue" @update:model-value="onChooserChange">
                        <SelectTrigger v-bind="attrs" class="w-full">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem :value="tokenChoice('')">Platzhalter ({{ PLACEHOLDER }})</SelectItem>
                            <SelectGroup v-if="sessionTokens.length">
                                <SelectLabel>In dieser Sitzung erstellt (einsatzbereit)</SelectLabel>
                                <SelectItem v-for="t in sessionTokens" :key="t.value" :value="t.value">{{ t.name }}</SelectItem>
                            </SelectGroup>
                            <!-- Listed so the reader sees why their token is not offered: the
                                 server never sends a token's value twice. Disabled, never a choice. -->
                            <SelectGroup v-if="personalTokens && personalTokens.length">
                                <SelectLabel>Vorhandene Tokens (Wert verborgen)</SelectLabel>
                                <SelectItem v-for="t in personalTokens" :key="t.id" :value="existingTokenChoice(t.id)" disabled>
                                    {{ t.name }} · {{ t.ability }}
                                </SelectItem>
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                </FormField>
                <Button v-if="mayMint" variant="outline" type="button" :aria-expanded="showCreate" @click="toggleCreate">
                    <Plus class="size-4" data-icon="inline-start" />
                    Token erstellen
                </Button>
            </div>
            <!-- Same `v-if` as the button it describes: it ends by telling the reader to create
                 a token, which is advice with nothing to act on once the button is hidden. -->
            <p v-if="mayMint" class="mt-2 text-xs text-muted-foreground">{{ tokenReuseHint() }}</p>
            <!-- Absent for the console and the per-registry portal tab, which never pass it: a
                 token minted THERE carries that one registry's id and reaches nowhere else. The
                 organization-wide tab passes orgTokenScopeWarning() here, because a token
                 minted there carries no group at all. -->
            <p v-if="mayMint && tokenScopeNote" class="mt-2 text-xs font-semibold text-warning-on-wash">
                {{ tokenScopeNote }}
            </p>

            <ConfirmFirst
                v-if="mayMint && showCreate"
                :dirty="form.isDirty || expiry !== 'never'"
                :return-to="createReturnTo()"
            >
                <form
                    ref="createForm"
                    class="mt-4 flex flex-wrap items-end gap-3 border-t border-dashed border-border pt-4"
                    @submit.prevent="createAndInsert"
                >
                    <FormField v-slot="{ attrs }" id="setup_token_name" label="Name" :error="form.errors.name" class="w-52">
                        <Input v-bind="attrs" v-model="form.name" placeholder="ci-token" autocomplete="off" />
                    </FormField>
                    <FormField v-slot="{ attrs }" label="Läuft ab" :error="expiresError" class="w-40">
                        <SelectField v-bind="attrs" v-model="expiry" :options="TOKEN_EXPIRY_CHOICES" />
                    </FormField>
                    <FormField
                        v-if="offersAbilityPicker"
                        v-slot="{ attrs }"
                        id="setup_token_ability"
                        label="Recht"
                        :error="form.errors.ability"
                        class="w-40"
                    >
                        <SelectField v-bind="attrs" v-model="form.ability" :options="abilityOptions" />
                    </FormField>
                    <Button type="submit" :disabled="!form.name" :loading="form.processing">Erstellen &amp; einsetzen</Button>
                    <p v-if="!offersAbilityPicker && abilityNote" class="self-center text-xs text-muted-foreground">{{ abilityNote }}</p>
                </form>
            </ConfirmFirst>
        </div>

        <div class="grid gap-4">
            <!-- The organization may serve nothing: `types` is empty, every registry endpoint
                 answers 404, and there is no instruction here that would work. It says so rather
                 than falling back to a set of ecosystems nobody enabled — see
                 stepsForEcosystems() and noEcosystemMessage() in registrySetup.ts. -->
            <p v-if="!steps.length" class="rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
                {{ noEcosystemMessage() }}
            </p>
            <!-- CodeSnippet has no title slot, so the title sits above it. Its own copy button
                 copies `step.content` whole, token substituted, and says so when the clipboard
                 refuses. -->
            <section v-for="step in steps" :key="step.key" class="grid gap-2">
                <h3 class="text-sm font-semibold">{{ step.title }}</h3>
                <CodeSnippet :code="step.content" :label="copyStepLabel(step.title)" />
                <!-- A registry without its own hostname is no dead end: the commands above
                     address it on the instance host, so this is a note under the block. Its
                     wording differs by audience; see dockerSetup.ts's dockerDomainNote(). -->
                <p v-if="step.note" class="text-sm text-muted-foreground">{{ step.note }}</p>
            </section>
        </div>
    </div>
</template>
