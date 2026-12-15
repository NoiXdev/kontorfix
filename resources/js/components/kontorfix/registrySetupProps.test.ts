import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { createSSRApp, defineComponent, type Prop } from 'vue';
import { babelParse, compileScript, parse } from 'vue/compiler-sfc';
import { renderToString } from 'vue/server-renderer';
import { offersMinting, offersPublishing } from './registrySetup';

/**
 * RegistrySetup's optional Boolean props as Vue resolves them.
 *
 * There is no component runner on this frontend, so this compiles the component's own script
 * the way the build does, reads the runtime options the compiler emits for one prop, and lets
 * Vue resolve that option on a probe component rendered on the server. What it pins: a prop
 * the console leaves out reaches `offersMinting()` and `offersPublishing()` as `undefined`
 * ("omitted means yes"), not as the `false` Vue casts an absent Boolean prop to by default.
 */

type Node = { type: string; [key: string]: unknown };

const source = readFileSync(fileURLToPath(new URL('./RegistrySetup.vue', import.meta.url)), 'utf8');
const compiled = compileScript(parse(source, { filename: 'RegistrySetup.vue' }).descriptor, { id: 'registry-setup' }).content;

/** The ObjectExpression under `props:` in the compiled component definition. */
function compiledPropsObject(): Node {
    const pending: unknown[] = [babelParse(compiled, { sourceType: 'module', plugins: ['typescript'] }).program];

    while (pending.length > 0) {
        const node = pending.pop();
        if (node === null || typeof node !== 'object') {
            continue;
        }
        if (Array.isArray(node)) {
            pending.push(...node);
            continue;
        }

        const candidate = node as Node;
        if (candidate.type === 'ObjectProperty' && keyName(candidate) === 'props' && (candidate.value as Node).type === 'ObjectExpression') {
            return candidate.value as Node;
        }
        pending.push(...Object.values(candidate));
    }

    throw new Error('No `props:` object in the compiled RegistrySetup.');
}

function keyName(property: Node): string | undefined {
    const key = property.key as Node;

    return key.type === 'Identifier' ? (key.name as string) : undefined;
}

/** A literal of the compiled options: `Boolean`, `true`/`false`, `undefined`. */
function literal(node: Node): unknown {
    if (node.type === 'BooleanLiteral') {
        return node.value;
    }
    if (node.type === 'Identifier' && node.name === 'undefined') {
        return undefined;
    }
    if (node.type === 'Identifier' && node.name === 'Boolean') {
        return Boolean;
    }

    throw new Error(`Unexpected ${node.type} in a compiled prop option.`);
}

/** The runtime option the compiler emitted for `name`, with every key it wrote, `default` included. */
function compiledOption(name: string): Prop<boolean | undefined> {
    const property = (compiledPropsObject().properties as Node[]).find((p) => keyName(p) === name);
    if (property === undefined) {
        throw new Error(`No compiled option for ${name}.`);
    }

    return Object.fromEntries((property.value as { properties: Node[] }).properties.map((p) => [keyName(p), literal(p.value as Node)]));
}

/** The value a component declaring `option` receives when the parent passes `passed`. */
async function resolve(option: Prop<boolean | undefined>, passed: Record<string, unknown>): Promise<boolean | undefined> {
    let received: boolean | undefined;
    const Probe = defineComponent({
        props: { flag: option },
        setup(props) {
            received = props.flag;

            return () => null;
        },
    });

    await renderToString(createSSRApp(Probe, passed));

    return received;
}

describe('a Boolean prop without a default', () => {
    it('arrives as false when left out, which is why RegistrySetup gives its two a default', async () => {
        expect(await resolve({ type: Boolean, required: false }, {})).toBe(false);
    });
});

describe('RegistrySetup mayMint', () => {
    it('reaches offersMinting as undefined when the console leaves it out, so minting is offered', async () => {
        const value = await resolve(compiledOption('mayMint'), {});

        expect(value).toBeUndefined();
        expect(offersMinting(value)).toBe(true);
    });

    it('keeps the portal’s explicit answers', async () => {
        expect(offersMinting(await resolve(compiledOption('mayMint'), { flag: false }))).toBe(false);
        expect(offersMinting(await resolve(compiledOption('mayMint'), { flag: true }))).toBe(true);
    });
});

describe('RegistrySetup mayPublish', () => {
    it('reaches offersPublishing as undefined when the console leaves it out, so Publish is offered', async () => {
        const value = await resolve(compiledOption('mayPublish'), {});

        expect(value).toBeUndefined();
        expect(offersPublishing(value)).toBe(true);
    });

    it('keeps the portal’s explicit answers', async () => {
        expect(offersPublishing(await resolve(compiledOption('mayPublish'), { flag: false }))).toBe(false);
        expect(offersPublishing(await resolve(compiledOption('mayPublish'), { flag: true }))).toBe(true);
    });
});
