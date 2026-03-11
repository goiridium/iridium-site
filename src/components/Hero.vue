<script setup lang="ts">
import { ref, watch, nextTick } from "vue";
import { useColorMode } from "@vueuse/core";
const mode = useColorMode();

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowRight, Sparkles, ExternalLink } from "lucide-vue-next";

const tabs = [
  { id: "form",  label: "Form",  file: "appointment_form.go" },
  { id: "table", label: "Table", file: "users_table.go" },
  { id: "panel", label: "Panel", file: "panel.go" },
] as const;

type TabId = typeof tabs[number]["id"];
const activeTab = ref<TabId>("form");


const codeWrapperRef = ref<HTMLElement | null>(null);
const panelRef = ref<HTMLElement | null>(null);
const formRef  = ref<HTMLElement | null>(null);
const tableRef = ref<HTMLElement | null>(null);
const preRefs = { panel: panelRef, form: formRef, table: tableRef };

watch(activeTab, async (newTab) => {
  const wrapper = codeWrapperRef.value;
  if (!wrapper) return;

  // 1. Lock current height so layout doesn't jump immediately
  const fromH = wrapper.offsetHeight;
  wrapper.style.height = `${fromH}px`;
  wrapper.style.transition = "";

  // 2. Wait for Vue to apply new active/inactive classes
  await nextTick();

  // 3. Read height from the active <pre> directly — works for both
  //    expand (Panel→Form) AND shrink (Form→Panel) because we're
  //    measuring the element itself, not the constrained wrapper.
  const activePre = preRefs[newTab].value;
  const toH = activePre ? activePre.scrollHeight : wrapper.scrollHeight;

  // 4. Animate to new height
  requestAnimationFrame(() => {
    wrapper.style.transition = "height 320ms cubic-bezier(0.4, 0, 0.2, 1)";
    wrapper.style.height = `${toH}px`;
  });

  // 5. Release inline height so it stays responsive after animation
  setTimeout(() => {
    if (codeWrapperRef.value) {
      codeWrapperRef.value.style.height = "auto";
      codeWrapperRef.value.style.transition = "";
    }
  }, 360);
});
</script>

<template>
  <section class="relative overflow-x-hidden">
    <!-- Dot grid (aurora is a body-level CSS background gradient) -->
    <div class="absolute inset-0 hero-dots opacity-50 dark:opacity-25 pointer-events-none"></div>
    <!-- Fade grid toward the bottom so it doesn't clash with content below -->
    <div class="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-background to-transparent pointer-events-none"></div>

    <div class="container relative z-10 py-20 md:py-28">

      <!-- ── Split: copy left, code right ── -->
      <div class="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">

        <!-- Left: Copy -->
        <div class="flex flex-col gap-6 max-w-xl">
          <div>
            <Badge
              variant="outline"
              class="py-1.5 px-4 gap-2 border-primary/40 bg-primary/5 text-sm font-medium cursor-default"
            >
              <Sparkles class="size-3.5 text-primary" />
              <span class="text-primary font-semibold">Alpha</span>
              <span class="text-muted-foreground">· coming soon</span>
            </Badge>
          </div>

          <h1 class="text-4xl md:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.0]">
            Build powerful<br />admin panels
            <span class="text-transparent bg-gradient-to-r from-primary via-orange-400 to-amber-400 bg-clip-text block mt-1">
              entirely in Go.
            </span>
          </h1>

          <p class="text-base md:text-lg text-muted-foreground leading-relaxed">
            Iridium is an HTMX-powered admin UI framework for Go. <br/>Define your resources, forms, tables, and ship a clean UI without ever touching HTML.
          </p>

          <div class="flex flex-col sm:flex-row gap-3 pt-2">
            <Button as-child size="lg" class="font-semibold group/arrow h-11 px-7 shadow-lg shadow-primary/25">
              <a href="https://docs.iridiumgo.dev" class="flex items-center">
                Get Started
                <ArrowRight class="size-4 ml-2 group-hover/arrow:translate-x-1 transition-transform" />
              </a>
            </Button>
            <Button as-child size="lg" variant="outline" class="font-semibold h-11 px-7">
              <a href="https://demo.iridiumgo.dev/admin/login">View Demo</a>
            </Button>
          </div>

        </div>

        <!-- Right: Tabbed code card -->
        <div class="relative code-card rounded-xl min-w-0">
          <!-- Gradient border -->
          <div class="absolute -inset-px rounded-xl bg-gradient-to-br from-primary/55 via-amber-500/30 to-orange-900/15 pointer-events-none"></div>

          <div class="relative rounded-xl overflow-hidden bg-zinc-950 border border-white/5 shadow-2xl shadow-black/40">

            <!-- Titlebar + tabs -->
            <div class="flex items-center gap-3 px-4 py-3 bg-zinc-900/80 border-b border-white/5 select-none">
              <div class="flex gap-1.5 flex-shrink-0">
                <div class="w-3 h-3 rounded-full bg-red-500/70"></div>
                <div class="w-3 h-3 rounded-full bg-yellow-500/70"></div>
                <div class="w-3 h-3 rounded-full bg-green-500/70"></div>
              </div>

              <div class="flex gap-1 ml-1">
                <button
                  v-for="tab in tabs"
                  :key="tab.id"
                  @click="activeTab = tab.id"
                  :class="[
                    'px-3 py-1 rounded-md text-xs font-mono transition-all duration-150 cursor-pointer',
                    activeTab === tab.id
                      ? 'bg-primary/20 text-primary'
                      : 'text-zinc-500 hover:text-zinc-300 hover:bg-white/5',
                  ]"
                >
                  {{ tab.label }}
                </button>
              </div>

              <span class="ml-auto text-xs text-zinc-600 font-mono truncate">
                {{ tabs.find(t => t.id === activeTab)?.file }}
              </span>
            </div>


            <div ref="codeWrapperRef" class="relative overflow-hidden">
              <!-- Panel -->
              <pre
                ref="panelRef"
                :class="[
                  'p-5 text-[0.8rem] font-mono leading-[1.7] overflow-x-auto text-zinc-300',
                  'transition-opacity duration-200 ease-in-out',
                  activeTab === 'panel'
                    ? 'relative opacity-100'
                    : 'absolute top-0 left-0 right-0 opacity-0 pointer-events-none select-none',
                ]"
              ><code
><span class="text-violet-400">func</span> <span class="text-sky-400">NewAdminPanel</span>(mux <span class="text-zinc-400">*http.ServeMux</span>) <span class="text-zinc-400">*panel.Panel</span> {
    <span class="text-violet-400">return</span> panel.<span class="text-sky-400">NewPanel</span>(mux).
        <span class="text-sky-400">ID</span>(<span class="text-amber-300">"admin"</span>).
        <span class="text-sky-400">Path</span>(<span class="text-amber-300">"admin"</span>).
        <span class="text-sky-400">Resources</span>(
            user.<span class="text-sky-400">GetUserResource</span>(),
            appointments.<span class="text-sky-400">GetAppointmentResource</span>(),
        ).
        <span class="text-sky-400">Pages</span>(
            pages.<span class="text-sky-400">UserSettingsPage</span>(),
        ).
        <span class="text-sky-400">NavStyle</span>(panel.<span class="text-orange-400">NavTop</span>).
        <span class="text-sky-400">RootMiddleware</span>(
            middleware.<span class="text-sky-400">SetPanel</span>,
        ).
        <span class="text-sky-400">PanelMiddleware</span>(
            middleware.<span class="text-sky-400">Spa</span>,
            middleware.<span class="text-sky-400">ErrorPages</span>,
        ).
        <span class="text-sky-400">ThemePath</span>(<span class="text-amber-300">"/static/assets/style.css"</span>)
}</code></pre>

              <!-- Form -->
              <pre
                ref="formRef"
                :class="[
                  'p-5 text-[0.8rem] font-mono leading-[1.7] overflow-x-auto text-zinc-300',
                  'transition-opacity duration-200 ease-in-out',
                  activeTab === 'form'
                    ? 'relative opacity-100'
                    : 'absolute top-0 left-0 right-0 opacity-0 pointer-events-none select-none',
                ]"
              ><code
><span class="text-violet-400">func</span> <span class="text-sky-400">GetAppointmentForm</span>() <span class="text-zinc-400">AppointmentForm</span> {
    <span class="text-violet-400">return</span> <span class="text-sky-400">Form</span>().
        <span class="text-sky-400">Schema</span>(
            <span class="text-sky-400">FormInput</span>(<span class="text-amber-300">"Title"</span>).
                <span class="text-sky-400">Required</span>(),
            <span class="text-sky-400">FormSwitch</span>(<span class="text-amber-300">"HasTime"</span>).
                <span class="text-sky-400">Label</span>("Appointment has a time"),
                <span class="text-sky-400">Live</span>(),
            <span class="text-sky-400">FormTime</span>(<span class="text-amber-300">"StartDate"</span>).
                <span class="text-sky-400">DateAfter</span>(time.<span class="text-sky-400">Now</span>()).
                <span class="text-sky-400">HasTimeFn</span>(<span class="text-violet-400">func</span>(ctx <span class="text-zinc-400">*Field[Appointment]</span>) <span class="text-violet-400">bool</span> {
                    v, _ <span class="text-pink-400">:=</span> <span class="text-sky-400">Get</span>[<span class="text-violet-400">bool</span>](ctx, <span class="text-amber-300">"HasTime"</span>);
                    <span class="text-violet-400">return</span> v
                }),
            <span class="text-sky-400">FormSelect</span>(<span class="text-amber-300">"Type"</span>).
                <span class="text-sky-400">Searchable</span>().
                <span class="text-sky-400">OptionsUnordered</span>(map[<span class="text-violet-400">string</span>]<span class="text-violet-400">string</span>{
                    <span class="text-amber-300">"checkup"</span><span class="text-zinc-500">:</span>  <span class="text-amber-300">"Check-up"</span>,
                    <span class="text-amber-300">"followup"</span><span class="text-zinc-500">:</span> <span class="text-amber-300">"Follow-up"</span>,
                }),
        )
}</code></pre>

              <!-- Table -->
              <pre
                ref="tableRef"
                :class="[
                  'p-5 text-[0.8rem] font-mono leading-[1.7] overflow-x-auto text-zinc-300',
                  'transition-opacity duration-200 ease-in-out',
                  activeTab === 'table'
                    ? 'relative opacity-100'
                    : 'absolute top-0 left-0 right-0 opacity-0 pointer-events-none select-none',
                ]"
              ><code
><span class="text-violet-400">func</span> <span class="text-sky-400">GetUsersTable</span>() <span class="text-zinc-400">AppointmentTable</span> {
    <span class="text-violet-400">return</span> <span class="text-sky-400">Table</span>().
        <span class="text-sky-400">Columns</span>(
            <span class="text-sky-400">TextColumn</span>(<span class="text-amber-300">"ID"</span>).<span class="text-sky-400">Sortable</span>(),
            <span class="text-sky-400">TextColumn</span>(<span class="text-amber-300">"Name"</span>).<span class="text-sky-400">Searchable</span>(),
            <span class="text-sky-400">TextColumn</span>(<span class="text-amber-300">"Email"</span>).<span class="text-sky-400">Searchable</span>(),
            <span class="text-sky-400">IconColumn</span>(<span class="text-amber-300">"Role"</span>).
                <span class="text-sky-400">IconFn</span>(<span class="text-violet-400">func</span>(ctx <span class="text-zinc-400">TableCellContext</span>) <span class="text-zinc-400">*icon.Icon</span> {
                    <span class="text-violet-400">if</span> ctx.Model.Role <span class="text-pink-400">==</span> <span class="text-amber-300">"admin"</span> {
                        <span class="text-violet-400">return</span> icons.<span class="text-sky-400">UserLock</span>
                    }
                    <span class="text-violet-400">return</span> icons.<span class="text-sky-400">User</span>
                }),
        ).
        <span class="text-sky-400">Filters</span>(
            <span class="text-sky-400">TextFilter</span>(<span class="text-amber-300">"Role"</span>).
                <span class="text-sky-400">AboveTable</span>().
                <span class="text-sky-400">Query</span>(<span class="text-violet-400">func</span>(query <span class="text-zinc-400">*gorm.DB</span>, ctx <span class="text-zinc-400">FilterQuery</span>) {
                    query.<span class="text-sky-400">Where</span>(<span class="text-amber-300">"role LIKE ?"</span>, <span class="text-amber-300">"%"</span><span class="text-pink-400">+</span>ctx.Value<span class="text-pink-400">+</span><span class="text-amber-300">"%"</span>)
                }),
        )
}</code></pre>

            </div><!-- /codeWrapperRef -->

            <!-- Top glow line -->
            <div class="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent pointer-events-none"></div>
          </div>
        </div>
      </div>

      <!-- ── Demo card ── -->
      <div class="relative mt-10 md:mt-14 max-w-5xl mx-auto">
        <div class="absolute -inset-8 bg-gradient-to-tr from-primary/15 via-amber-400/8 to-orange-600/10 blur-3xl rounded-3xl pointer-events-none"></div>

        <div class="relative rounded-2xl border border-border/50 overflow-hidden shadow-2xl shadow-black/10 bg-card">
          <div class="flex items-center justify-between px-6 py-5 border-b border-border/50 bg-muted/20">
            <div>
              <p class="font-bold text-xl">Try the live demo</p>
              <p class="text-sm text-muted-foreground mt-1">
                See what an Iridium-powered app feels and looks like.
              </p>
            </div>
            <Button as-child size="default" class="gap-2 font-semibold shadow-sm shadow-primary/20 flex-shrink-0">
              <a href="https://demo.iridiumgo.dev/admin/login" target="_blank" class="flex items-center gap-1.5">
                Open demo
                <ExternalLink class="size-3.5" />
              </a>
            </Button>
          </div>

          <div class="relative">
            <img
              class="w-full"
              :src="mode == 'light' ? 'iridium-light.png' : 'iridium-dark.png'"
              alt="Iridium admin panel dashboard"
            />
            <div class="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-background to-transparent"></div>
          </div>
        </div>
      </div>

    </div>
  </section>
</template>
