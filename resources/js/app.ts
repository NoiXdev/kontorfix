import '../css/app.css';
import './echo';

import { createInertiaApp, Link } from '@inertiajs/vue3';
import de from '@noix-dev/brix-core/catalogues/de.json';
import { createLinkDoor, createUiLabels, createUiLanguage } from '@noix-dev/brix-vue';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import type { DefineComponent } from 'vue';
import { createApp, h } from 'vue';
import { ZiggyVue } from '../../vendor/tightenco/ziggy';
import { bootAppearance, progressColour } from './lib/appearance';

// Extend Vite's ImportMetaEnv with this app's custom env vars. `ImportMeta` itself
// (including `env` and `glob`) is already declared by the "vite/client" ambient
// types pulled in via tsconfig's `compilerOptions.types`.
declare global {
    interface ImportMetaEnv {
        readonly VITE_APP_NAME: string;
        readonly VITE_REVERB_APP_KEY: string;
        readonly VITE_REVERB_HOST: string;
        readonly VITE_REVERB_PORT: string;
        readonly VITE_REVERB_SCHEME: string;
        [key: string]: string | boolean | undefined;
    }
}

// The layout's inline script already applied the stored appearance before first paint; this
// migrates storage it could not reach and keeps brix following later OS scheme changes.
bootAppearance();

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

createInertiaApp({
    title: (title) => `${title} - ${appName}`,
    resolve: (name) => resolvePageComponent(`./pages/${name}.vue`, import.meta.glob<DefineComponent>('./pages/**/*.vue')),
    setup({ el, App, props, plugin }) {
        createApp({ render: () => h(App, props) })
            .use(plugin)
            .use(ZiggyVue)
            .use(createUiLabels(de))
            .use(createUiLanguage('de'))
            .use(createLinkDoor({ component: Link, prop: 'href' }))
            .mount(el);
    },
    progress: {
        // Read once at boot: the bar does not follow a later light/dark switch.
        color: progressColour(),
    },
});
