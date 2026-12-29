<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import { fixedSteps } from '@sidaroth/core';
import { degreesToRadians } from '@sidaroth/math';
import { defaults, shaderSource } from '@sidaroth/sim/physarum';
import { startLab } from './lab';

const canvas = ref<HTMLCanvasElement>();
const stage = ref<HTMLElement>();
const ready = ref(false);
const error = ref('');
const running = ref(!matchMedia('(prefers-reduced-motion: reduce)').matches);
const tick = ref(0);
const learn = ref(false);
const shader = ref<'move' | 'diffuse'>('move');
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

function fail(message: string) {
    error.value = message;
    running.value = ready.value = false;
}

function step(count = 1) {
    lab?.render(count);
    tick.value += count;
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
    lab?.reset();
    tick.value = 0;
    clock.reset();
    step();
}

function keydown(event: KeyboardEvent) {
    if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLButtonElement ||
        !ready.value
    )
        return;
    if (event.code === 'Space') {
        event.preventDefault();
        running.value = !running.value;
    }
    if (event.key === '.') {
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
watch(running, () => {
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
                    width="1280"
                    height="720"
                    aria-label="Physarum trail density"
                ></canvas>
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
                    :disabled="!ready"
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
                <output>Tick {{ tick }}</output>
            </nav>
        </section>
        <aside>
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
        <pre><code>{{ shaderSource[shader] }}</code></pre>
    </article>
</template>
