<script setup lang="ts">
import {
    computed,
    nextTick,
    onMounted,
    onUnmounted,
    reactive,
    shallowRef,
    ref,
    watch,
} from 'vue';
import { fixedSteps } from '@sidaroth/core';
import { degreesToRadians } from '@sidaroth/math';
import { defaults, type Domain } from '@sidaroth/sim/physarum';
import { startLab, population, defaultDomain } from './lab';
import PerformancePanel from './PerformancePanel.vue';
import DomainControls from './DomainControls.vue';
import { useCamera } from './camera';
import CheckpointComparison from './CheckpointComparison.vue';
import { useInspection, type Sample } from './inspection';
import TraceDetails from './TraceDetails.vue';
import Learn from './Learn.vue';
import AgentGlyph from './AgentGlyph.vue';

const canvas = ref<HTMLCanvasElement>();
const stage = ref<HTMLElement>();
const ready = ref(false);
const profiling = ref(false);
const domain = ref(defaultDomain);
const replacing = ref(false);
const allocationError = ref('');
const error = ref('');
const running = ref(!matchMedia('(prefers-reduced-motion: reduce)').matches);
const tick = ref(0);
const learn = ref(false);
const learnButton = ref<HTMLButtonElement>();
async function toggleLearn() {
    if (!learn.value) running.value = false;
    learn.value = !learn.value;
    await nextTick();
    learnButton.value?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
}
const controls = [
    {
        key: 'range',
        label: 'Sensor distance',
        unit: ' units',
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

const {
    camera,
    view,
    overlayStyle,
    outputMode,
    smooth,
    dragging,
    zoom,
    reset,
    wheel,
    down,
    move,
    end,
    keys,
} = useCamera(domain, canvas, (hit) => {
    if (!ready.value) return;
    running.value = false;
    inspecting.value = true;
    select(hit);
});

function closeInspection() {
    inspecting.value = false;
    select(null);
    Object.assign(debug, { mode: 0, grid: false, agents: false });
}

watch(selected, (id) => {
    if (id !== null) idInput.value = id;
});
watch(
    () => [
        view.value,
        debug.mode,
        debug.grid,
        debug.agents,
        ready.value,
        learn.value,
    ],
    () => {
        if (ready.value && !learn.value)
            lab?.view(view.value, debug.mode, debug.grid, debug.agents);
    },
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

const saving = ref(false);
const checkpointError = ref('');
const saved = shallowRef<{
    tick: number;
    agent: number;
    controls: typeof initial;
    camera: typeof camera.value;
    smooth: boolean;
    output: number;
    display: typeof debug;
    inspecting: boolean;
}>();
const results = shallowRef<{ image: string; sample: Sample }[]>([]);
function discard() {
    lab?.clearCheckpoint();
    saved.value = undefined;
    results.value = [];
    checkpointError.value = '';
}

function thumbnail(source: HTMLCanvasElement) {
    const preview = document.createElement('canvas');
    preview.width = 480;
    preview.height = 270;
    preview.getContext('2d')!.drawImage(source, 0, 0, 480, 270);
    return preview.toDataURL();
}

async function compare(action: 'save' | 'original' | 'edited') {
    if (!lab || !canvas.value || saving.value || pending.value) return;
    saving.value = true;
    running.value = false;
    checkpointError.value = '';
    try {
        if (action === 'save') {
            const start = await lab.saveCheckpoint();
            saved.value = {
                tick: start,
                agent: selected.value ?? 42,
                controls: { ...values },
                camera: { ...camera.value },
                smooth: smooth.value,
                output: outputMode.value,
                display: { ...debug },
                inspecting: inspecting.value,
            };
            results.value = [];
        }
        const baseline = saved.value;
        if (!baseline) return;
        select(null);
        last = 0;
        clock.reset();
        camera.value = { ...baseline.camera };
        smooth.value = baseline.smooth;
        outputMode.value = baseline.output;
        Object.assign(debug, baseline.display);
        inspecting.value = baseline.inspecting;
        if (action === 'original') Object.assign(values, baseline.controls);
        lab.view(view.value, debug.mode, debug.grid, debug.agents);
        tick.value = lab.replayTick(
            action === 'edited' ? settings.value : undefined,
        );
        // Copy before the browser presents and releases the WebGPU canvas texture.
        const image = thumbnail(canvas.value);
        const sample = await lab.inspect(baseline.agent);
        if (!sample) throw new Error('Agent trace unavailable.');
        results.value = [...results.value.slice(0, 1), { image, sample }];
        if (inspecting.value) select(baseline.agent);
    } catch (reason) {
        checkpointError.value = String(reason);
    } finally {
        saving.value = false;
    }
}

function restart() {
    discard();
    const pinned = selected.value;
    select(null);
    lab?.reset();
    tick.value = 0;
    clock.reset();
    step();
    select(pinned);
}

async function changeDomain(next: Domain) {
    if (!lab || replacing.value || !ready.value || pending.value) return;
    const resume = running.value;
    running.value = false;
    replacing.value = true;
    allocationError.value = '';
    try {
        await lab.replace(next);
        domain.value = next;
        reset();
        lab.configure(settings.value);
        lab.view(view.value, debug.mode, debug.grid, debug.agents);
        restart();
    } catch (reason) {
        allocationError.value = String(reason);
    } finally {
        replacing.value = false;
        running.value = resume && ready.value;
    }
}

function keydown(event: KeyboardEvent) {
    if (learn.value || replacing.value || saving.value) return;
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
    if (!playing && !replacing.value && !saving.value) refresh(true);
    last = 0;
    clock.reset();
});
onMounted(async () => {
    try {
        lab = await startLab(canvas.value!, fail);
        if (error.value) return;
        lab.configure(settings.value);
        lab.view(view.value, debug.mode, debug.grid, debug.agents);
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
        <button
            ref="learnButton"
            :disabled="replacing || saving"
            class="primary"
            @click="toggleLearn"
        >
            {{ learn ? '← Back to lab' : 'Learn →' }}
        </button>
    </header>
    <Learn v-if="learn" :sample="trace" :tick="tick" :pending="pending" />
    <main v-show="!learn" :inert="replacing || saving">
        <section>
            <h1>Physarum</h1>
            <p>80,000 agents · Classic trail model · Seed 42</p>
            <div ref="stage" class="stage">
                <canvas
                    ref="canvas"
                    tabindex="0"
                    :class="{ dragging, zoomed: camera.zoom > 1 }"
                    @keydown="keys"
                    @wheel="wheel"
                    @pointerdown="down"
                    @pointermove="move"
                    @pointerup="end"
                    @pointercancel="end"
                    @lostpointercapture="end"
                    title="Click near a trail to inspect the nearest agent"
                    aria-describedby="camera-help"
                    aria-label="Physarum trail density"
                ></canvas>
                <AgentGlyph
                    v-if="trace && debug.overlay"
                    :sample="trace"
                    :view="view"
                    :style="overlayStyle"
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
                <button
                    :disabled="!ready"
                    :aria-pressed="profiling"
                    @click="profiling = !profiling"
                >
                    Profile
                </button>
            </nav>
            <div class="tools camera" role="group" aria-label="Camera">
                <button
                    aria-label="Zoom out"
                    :disabled="camera.zoom <= 1"
                    @click="zoom(0.5)"
                >
                    −
                </button>
                <small>{{ Number(camera.zoom.toFixed(2)) }}×</small>
                <button
                    aria-label="Zoom in"
                    :disabled="camera.zoom >= 16"
                    @click="zoom(2)"
                >
                    +
                </button>
                <button @click="reset">Fit world</button>
                <label
                    >Output
                    <select v-model.number="outputMode">
                        <option :value="0">Auto · up to UHD</option>
                        <option :value="80">720p</option>
                        <option :value="120">1080p</option>
                        <option :value="240">4K UHD</option>
                    </select>
                </label>
                <label
                    ><input type="checkbox" v-model="smooth" />Smooth
                    trails</label
                >
            </div>
            <small
                >World {{ domain.world.width }} × {{ domain.world.height }} ·
                Grid {{ domain.grid.width }} × {{ domain.grid.height }} · Output
                {{ view.output.width }} × {{ view.output.height }}</small
            >
            <details class="checkpoint">
                <summary>
                    Checkpoint replay{{
                        saved ? ' · from tick ' + saved.tick : ''
                    }}
                </summary>
                <p class="hint">
                    Save the current state and run one tick with agent #{{
                        selected ?? 42
                    }}. Change a slider, then replay from the same state and
                    camera. Restarting or changing the world or grid clears the
                    checkpoint.
                </p>
                <div class="tools">
                    <button
                        :disabled="!ready || pending"
                        @click="compare('save')"
                    >
                        {{ saved ? 'Replace & step' : 'Save & step' }}
                    </button>
                    <template v-if="saved">
                        <button
                            :disabled="!ready || pending"
                            @click="compare('edited')"
                        >
                            Replay with edits
                        </button>
                        <button
                            :disabled="!ready || pending"
                            @click="compare('original')"
                        >
                            Replay original
                        </button>
                        <button @click="discard">Discard</button>
                    </template>
                </div>
                <p role="status" v-if="saving">Reading tick…</p>
                <p role="alert" v-if="checkpointError">{{ checkpointError }}</p>
                <CheckpointComparison :results="results" />
            </details>
            <PerformancePanel
                :key="
                    results.length
                        ? results[results.length - 1].sample.generation
                        : 0
                "
                :checkpoint="!!saved"
                v-if="ready && profiling && lab"
                :lab="lab"
                :domain="domain"
                :tick="tick"
                :running="running"
                :output="view.output"
                :smooth="smooth"
                :mode="debug.mode"
                :markers="debug.agents"
                :grid="debug.grid"
            />
            <p class="hint" id="camera-help">
                Wheel to zoom, drag to pan. With the canvas focused, use + / −,
                arrow keys and 0 to fit.
            </p>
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
            <button v-if="trace" @click="toggleLearn">
                Explain this tick →
            </button>
            <DomainControls
                :active="domain"
                :busy="replacing"
                :disabled="!ready || pending"
                :error="allocationError"
                @apply="changeDomain"
            />
        </aside>
    </main>
</template>

<style scoped>
.checkpoint {
    margin-top: 16px;
}
summary {
    cursor: pointer;
}
</style>
