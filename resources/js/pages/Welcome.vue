<script setup lang="ts">
import BrandLink from '@/components/kontorfix/BrandLink.vue';
import type { SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/vue3';
import { Button } from '@noix-dev/brix-vue';
import { Boxes, RefreshCw, ShieldCheck, Webhook } from 'lucide-vue-next';
import { computed } from 'vue';

const page = usePage<SharedData>();
const registrationEnabled = computed(() => page.props.registrationEnabled === true);

const features = [
    {
        icon: Boxes,
        title: 'Mandantenfähig',
        body: 'Jeder Kunde bekommt eigene Registries unter eigener Domain und eine schlanke Portal-Sicht mit fertigen Setup-Anleitungen.',
    },
    {
        icon: ShieldCheck,
        title: 'Moderne Anmeldung',
        body: 'Passwort mit Zwei-Faktor, Passkeys und Single-Sign-On — dazu Rollen und feingranulare Zugriffsrechte.',
    },
    {
        icon: RefreshCw,
        title: 'Spiegeln & Cachen',
        body: 'Öffentliche Quellen werden bei Bedarf gespiegelt und zwischengespeichert — schnell und auch offline verfügbar.',
    },
    {
        icon: Webhook,
        title: 'Automatisch aktuell',
        body: 'Ein Push hält Ihre Pakete aktuell; Ereignisse gehen signiert an Ihre eigenen Systeme.',
    },
];
</script>

<template>
    <Head title="Kontorfix — ein Kontor für Ihre Pakete" />

    <div class="relative min-h-screen overflow-hidden bg-background text-foreground">
        <!-- Atmosphere: a soft primary glow and a large, faint warehouse gable, both from theme roles -->
        <div class="kf-glow" aria-hidden="true" />
        <svg class="kf-gable text-primary" viewBox="0 0 96 96" aria-hidden="true">
            <path d="M18 78V54h12V42h12V30h12v12h12v12h12v24H18Z" fill="currentColor" />
        </svg>

        <div class="relative mx-auto flex min-h-screen max-w-6xl flex-col px-6">
            <!-- Head -->
            <header class="flex items-center justify-between border-b border-border py-5">
                <BrandLink :href="route('home')" />

                <nav class="flex items-center gap-2 text-sm" aria-label="Konto">
                    <Button variant="ghost" as-child>
                        <Link :href="route('login')">Anmelden</Link>
                    </Button>
                    <Button v-if="registrationEnabled" as-child>
                        <Link :href="route('register')">Konto anlegen</Link>
                    </Button>
                </nav>
            </header>

            <main class="flex flex-1 flex-col">
                <!-- Hero. `grid-cols-1` and `min-w-0` let the code window scroll inside its column instead of widening the page. -->
                <div class="grid flex-1 grid-cols-1 items-center gap-12 py-10 lg:grid-cols-[1.05fr_0.95fr] lg:py-16">
                    <div class="min-w-0">
                        <p class="kf-rise font-mono text-xs tracking-[0.2em] text-[var(--kf-verdigris-text)] uppercase" style="animation-delay: 60ms">
                            Selbst gehostete Paket-Registry
                        </p>
                        <h1
                            class="kf-rise mt-5 font-display text-5xl leading-[1.02] font-extrabold tracking-tight text-balance sm:text-6xl"
                            style="animation-delay: 120ms"
                        >
                            Ein Kontor für<br /><span class="text-primary-on-wash">Ihre Pakete.</span>
                        </h1>
                        <p class="kf-rise mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground" style="animation-delay: 200ms">
                            Composer- und npm-Pakete zentral verwalten, an Kunden ausliefern und hinter der eigenen Domain absichern — mit modernem
                            Login und feiner Rechteverwaltung.
                        </p>
                        <div class="kf-rise mt-9 flex flex-wrap items-center gap-3" style="animation-delay: 280ms">
                            <Button size="lg" as-child>
                                <Link :href="route('login')">Anmelden</Link>
                            </Button>
                            <Button variant="outline" size="lg" as-child>
                                <a href="#features">Was drinsteckt</a>
                            </Button>
                        </div>
                    </div>

                    <!-- Code vignette -->
                    <div class="kf-rise min-w-0" style="animation-delay: 360ms">
                        <div class="overflow-hidden rounded-xl border border-border bg-card shadow-lg">
                            <div class="flex items-center gap-2 border-b border-border px-4 py-3">
                                <span class="size-3 rounded-full bg-border" aria-hidden="true" />
                                <span class="size-3 rounded-full bg-border" aria-hidden="true" />
                                <span class="size-3 rounded-full bg-border" aria-hidden="true" />
                                <span class="ml-2 font-mono text-xs text-muted-foreground">composer.json</span>
                            </div>
                            <pre class="overflow-x-auto px-5 py-4 font-mono text-[13px] leading-relaxed text-foreground"><code>{
  <span class="text-[var(--kf-verdigris-text)]">"repositories"</span>: [
    { <span class="text-[var(--kf-verdigris-text)]">"type"</span>: <span class="text-primary-on-wash">"composer"</span>,
      <span class="text-[var(--kf-verdigris-text)]">"url"</span>: <span class="text-primary-on-wash">"https://packages.ihrkunde.de"</span> }
  ]
}</code></pre>
                            <div class="border-t border-border px-5 py-3 font-mono text-xs text-muted-foreground">
                                <span>~ $</span> composer require <span class="text-foreground">ihrkunde/paket</span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Features -->
                <section id="features" aria-labelledby="features-title" class="grid gap-4 pt-4 pb-16 sm:grid-cols-2 lg:grid-cols-4">
                    <h2 id="features-title" class="sr-only">Was drinsteckt</h2>
                    <article
                        v-for="f in features"
                        :key="f.title"
                        class="rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/40"
                    >
                        <component :is="f.icon" class="size-6 text-primary-on-wash" :stroke-width="1.75" aria-hidden="true" />
                        <h3 class="mt-4 font-display text-lg font-bold">{{ f.title }}</h3>
                        <p class="mt-1.5 text-sm leading-relaxed text-muted-foreground">{{ f.body }}</p>
                    </article>
                </section>
            </main>

            <!-- Foot -->
            <footer class="flex flex-col items-center justify-between gap-2 border-t border-border py-6 text-sm text-muted-foreground sm:flex-row">
                <span class="font-mono lowercase">kontorfix — ein kontor für ihre pakete</span>
                <span>Selbst gehostet. Ihre Daten bleiben bei Ihnen.</span>
            </footer>
        </div>
    </div>
</template>

<style scoped>
.kf-glow {
    position: absolute;
    top: -20%;
    left: 50%;
    height: 60rem;
    width: 60rem;
    transform: translateX(-50%);
    background: radial-gradient(circle, color-mix(in oklab, var(--primary) 14%, transparent) 0%, transparent 60%);
    pointer-events: none;
}

.kf-gable {
    position: absolute;
    right: -8rem;
    bottom: -10rem;
    width: 40rem;
    opacity: 0.04;
    pointer-events: none;
}

.kf-rise {
    animation: kf-rise 0.7s cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes kf-rise {
    from {
        opacity: 0;
        transform: translateY(16px);
    }

    to {
        opacity: 1;
        transform: translateY(0);
    }
}

@media (prefers-reduced-motion: reduce) {
    .kf-rise {
        animation: none;
    }
}
</style>
