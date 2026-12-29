<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import { fixedSteps } from '@sidaroth/core';
import { degreesToRadians } from '@sidaroth/math';
import { defaults, shaderSource } from '@sidaroth/sim/physarum';
import { startLab, population } from './lab';
import { pointerSelection, useInspection } from './inspection';
import TraceDetails from './TraceDetails.vue';
import AgentGlyph from './AgentGlyph.vue';

const canvas = ref<HTMLCanvasElement>();
const stage = ref<HTMLElement>();
const ready = ref(false);
const error = ref('');
const running = ref(!matchMedia('(prefers-reduced-motion: reduce)').matches);
const tick = ref(0);
const learn = ref(false);
const shader = ref<keyof typeof shaderSource>('move');
const controls = [
    {
        key: 'range',
        label: 'Sensor distance',
        unit: ' cells',
        min: 1,
        max: 50,
        step: 1,
    },
    {
        key: 'angle',
        label: 'Sensor angle',
        unit: '°',
        min: 0,
        max: 100,
        step: 1,
    },
    {
        key: 'turn',
        label: 'Turn per tick',
        unit: '°',
        min: 0,
        max: 90,
        step: 0.5,
    },
    {
        key: 'retention',
        label: 'Trail retained',
        unit: '%',
        min: 50,
        max: 99.9,
        step: 0.1,
    },
] as const;
const initial = {
    range: defaults.range,
    angle: 36,
    turn: 22.5,
    retention: 94.5,
};
const values = reactive({ ...initial });
const settings = computed(() => ({
    ...defaults,
    range: values.range,
    sensorAngle: degreesToRadians(values.angle),
    turn: degreesToRadians(values.turn),
    retention: values.retention / 100,
}));

let lab: Awaited<ReturnType<typeof startLab>> | undefined;
let frame = 0;
let last = 0;
const clock = fixedSteps();
const inspecting = ref(false);
const idInput = ref(42);
const debug = reactive({
    mode: 0,
    grid: false,
    agents: false,
    rays: true,
    heading: true,
    stencil: true,
    overlay: true,
});
const { selected, trace, history, notice, pending, select, refresh } =
    useInspection(() => lab, fail);
const degrees = (radians: number) =>
    (((((radians * 180) / Math.PI) % 360) + 360) % 360).toFixed(1);
const glyph = computed(() => ({
    rays: debug.rays,
    heading: debug.heading,
    stencil: debug.stencil,
}));
const waiting = computed(() => !running.value && pending.value);
const turn = computed(() =>
    trace.value
        ? (
              ((trace.value.heading - trace.value.startHeading) * 180) /
              Math.PI
          ).toFixed(1)
        : '',
);
function pin(id: number) {
    if (!Number.isInteger(id) || id < 0 || id >= population || !ready.value)
        return;
    running.value = false;
    inspecting.value = true;
    select(id);
}

function pick(event: MouseEvent) {
    if (!ready.value || !canvas.value) return;
    const hit = pointerSelection(event, canvas.value);
    if (!hit) return;
    running.value = false;
    inspecting.value = true;
    select(hit);
}

function closeInspection() {
    inspecting.value = false;
    select(null);
    Object.assign(debug, { mode: 0, grid: false, agents: false });
}

watch(selected, (id) => {
    if (id !== null) idInput.value = id;
});
watch(
    () => [debug.mode, debug.grid, debug.agents],
    () => lab?.view(debug.mode, debug.grid, debug.agents),
);

function fail(message: string) {
    error.value = message;
    select(null);
    running.value = ready.value = false;
}

function step(count = 1) {
    lab?.render(count);
    tick.value += count;
    refresh(!running.value);
}

function animate(now: number) {
    if (!ready.value) return;
    if (running.value && last) {
        const steps = clock.advance((now - last) / 1000);
        if (steps) step(steps);
    }
    last = now;
    frame = requestAnimationFrame(animate);
}

function restart() {
    const pinned = selected.value;
    select(null);
    lab?.reset();
    tick.value = 0;
    clock.reset();
    step();
    select(pinned);
}

function keydown(event: KeyboardEvent) {
    if (
        event.target instanceof HTMLSelectElement ||
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLButtonElement ||
        !ready.value
    )
        return;
    if (event.code === 'Space') {
        event.preventDefault();
        running.value = !running.value;
    }
    if (event.key === '.' && !waiting.value) {
        running.value = false;
        step();
    }
    if (event.key === 'f') void fullscreen();
}

async function fullscreen() {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await stage.value?.requestFullscreen();
}

watch(settings, (updated) => lab?.configure(updated), { flush: 'sync' });
watch(running, (playing) => {
    if (!playing) refresh(true);
    last = 0;
    clock.reset();
});
onMounted(async () => {
    try {
        lab = await startLab(canvas.value!, fail);
        if (error.value) return;
        lab.configure(settings.value);
        ready.value = true;
        restart();
        window.addEventListener('keydown', keydown);
        frame = requestAnimationFrame(animate);
    } catch (e) {
        fail(String(e));
    }
});
onUnmounted(() => {
    select(null);
    cancelAnimationFrame(frame);
    window.removeEventListener('keydown', keydown);
    lab?.destroy();
});
</script>

<template>
    <header>
        <strong>◌ &nbsp; Natural Systems</strong
        ><small>EXPERIMENT 01 &nbsp; / &nbsp; WEBGPU</small>
    </header>
    <main>
        <section>
            <h1>Physarum</h1>
            <p>80,000 agents · Classic trail model · Seed 42</p>
            <div ref="stage" class="stage">
                <canvas
                    ref="canvas"
                    @click="pick"
                    title="Click near a trail to inspect the nearest agent"
                    width="1280"
                    height="720"
                    aria-label="Physarum trail density"
                ></canvas>
                <AgentGlyph
                    v-if="trace && debug.overlay"
                    :sample="trace"
                    v-bind="glyph"
                />
                <p v-if="!ready" role="status">
                    {{ error || 'Preparing GPU…' }}
                </p>
            </div>
            <nav>
                <button
                    :disabled="!ready"
                    class="primary"
                    @click="running = !running"
                >
                    {{ running ? 'Pause' : 'Play' }}
                </button>
                <button
                    :disabled="!ready || waiting"
                    @click="
                        running = false;
                        step();
                    "
                >
                    Step
                </button>
                <button :disabled="!ready" @click="restart">Restart</button>
                <button v-if="stage?.requestFullscreen" @click="fullscreen">
                    Fullscreen
                </button>
                <button
                    :disabled="!ready"
                    :aria-pressed="inspecting"
                    @click="inspecting ? closeInspection() : pin(idInput)"
                >
                    {{ inspecting ? 'Close inspector' : 'Inspect agent' }}
                </button>
                <output>Tick {{ tick }}</output>
            </nav>
            <p v-if="!inspecting" class="hint">
                Click the simulation to pause and inspect the nearest agent.
            </p>
            <div v-else class="tools">
                <label
                    >View
                    <select v-model.number="debug.mode">
                        <option :value="0">Trails</option>
                        <option :value="1">Deposits</option>
                        <option :value="2">Density · 5 × 5</option>
                    </select></label
                >
                <label
                    ><input type="checkbox" v-model="debug.grid" />32-cell
                    grid</label
                >
                <label
                    ><input type="checkbox" v-model="debug.agents" />Agents · 1
                    in 64</label
                >
                <label
                    ><input
                        type="checkbox"
                        v-model="debug.overlay"
                    />Selection</label
                >
            </div>
            <TraceDetails
                v-if="trace"
                :trace="trace"
                :history="history"
                :turn="turn"
            />
        </section>
        <aside>
            <div class="inspector" v-if="inspecting">
                <small>INSPECT · {{ running ? 'FOLLOWING' : 'PAUSED' }}</small>
                <form @submit.prevent="pin(idInput)">
                    <label
                        >Agent ID<input
                            type="number"
                            v-model.number="idInput"
                            min="0"
                            :max="population - 1"
                            required
                    /></label>
                    <button>Pin</button>
                </form>
                <p role="status" v-if="notice">{{ notice }}</p>
                <p v-else-if="!trace">Reading agent…</p>
                <template v-if="trace">
                    <div class="lens">
                        <AgentGlyph :sample="trace" detail v-bind="glyph" />
                    </div>
                    <strong
                        >#{{ trace.id }} · {{ trace.decision }}
                        {{ turn }}°</strong
                    >
                    <p class="hint">
                        Tick {{ trace.tick }} ·
                        {{ degrees(trace.startHeading) }}° →
                        {{ degrees(trace.heading) }}°<br />
                        ({{ trace.startX.toFixed(1) }},
                        {{ trace.startY.toFixed(1) }}) → ({{
                            trace.x.toFixed(1)
                        }}, {{ trace.y.toFixed(1) }})
                    </p>
                    <div class="tools">
                        <label
                            ><input
                                type="checkbox"
                                v-model="debug.rays"
                            />Rays</label
                        >
                        <label
                            ><input
                                type="checkbox"
                                v-model="debug.heading"
                            />Heading</label
                        >
                        <label
                            ><input
                                type="checkbox"
                                v-model="debug.stencil"
                            />Cells</label
                        >
                    </div>
                    <p
                        class="hint"
                        v-if="
                            !running &&
                            (trace.settings.range !== settings.range ||
                                trace.settings.turn !== settings.turn ||
                                trace.settings.sensorAngle !==
                                    settings.sensorAngle ||
                                trace.settings.retention !== settings.retention)
                        "
                    >
                        Showing the last tick. Step to apply the new settings.
                    </p>
                    <details>
                        <summary>Symbol key</summary>
                        <p>
                            White dot · start. Dashed rays · left, forward,
                            right. Arrow · new heading. Gold arc · turn. Pink
                            cross · arrival. Blue squares · diffusion inputs.
                            Orange triangles · sampled agents.
                        </p>
                    </details>
                </template>
            </div>
            <small>MODEL PARAMETERS</small>
            <label v-for="control in controls" :key="control.key">
                {{ control.label }}
                <output>{{ values[control.key] }}{{ control.unit }}</output>
                <input
                    v-model.number="values[control.key]"
                    type="range"
                    :min="control.min"
                    :max="control.max"
                    :step="control.step"
                />
            </label>
            <button @click="Object.assign(values, initial)">
                Restore defaults
            </button>
            <button @click="learn = !learn">
                {{ learn ? 'Close lesson' : 'Explore the shaders ↓' }}
            </button>
        </aside>
    </main>
    <article v-if="learn">
        <small>ONE TICK / CLASSIC MODEL</small>
        <h2>How does a trail become a network?</h2>
        <p>
            Pause and step through the simulation. Each agent samples three
            cells {{ values.range }} units away at offsets −{{ values.angle }}°,
            0° and +{{ values.angle }}°. A stronger side wins a
            {{ values.turn }}° turn. The agent moves 1.5 units and adds one
            deposit. Agents read the previous trail, so none can see another
            agent’s new deposit yet.
        </p>
        <p>
            The second pass averages nine cells including fresh deposits, then
            keeps {{ values.retention }}%. One isolated deposit leaves
            {{ (settings.retention / 9).toFixed(4) }} in each of nine cells. Try
            reducing retention and watch which connections disappear first.
        </p>
        <button :aria-pressed="shader === 'move'" @click="shader = 'move'">
            Sense → Turn → Move → Deposit
        </button>
        <button
            :aria-pressed="shader === 'diffuse'"
            @click="shader = 'diffuse'"
        >
            Diffuse → Decay
        </button>
        <button
            :aria-pressed="shader === 'inspect'"
            @click="shader = 'inspect'"
        >
            Pick → Inspect
        </button>
        <p v-if="shader === 'inspect'">
            Each of 128 lanes checks a slice of the population. Pairs of lanes
            compare candidates until the nearest remains. A lower ID wins a tie.
            Pinning an ID skips the search. The final lane gathers the last
            decision and nine field inputs.
        </p>
        <pre><code>{{ shaderSource[shader] }}</code></pre>
    </article>
</template>
