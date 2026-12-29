<script setup lang="ts">
import { ref, onUnmounted, computed } from 'vue';
import { degreesToRadians } from '@sidaroth/math';
import { compareSteering, experiment } from '@sidaroth/sim/physarum/lesson';
import LessonSplit from './LessonSplit.vue';
import SourceReader from './SourceReader.vue';

const ticks = ref(96);
const turn = ref(22.5);
const choices = ['A', 'About equal', 'B'];
const prediction = ref('');
const busy = ref(false);
const error = ref('');
const stage = ref<'turn' | 'deposit' | 'decay'>();
const results = ref<
    { image: string; mass: number; top: number; share: number; tick: number }[]
>([]);
const outcome = computed(() => {
    const delta = results.value[1].share - results.value[0].share;
    return Math.abs(delta) < 0.01
        ? choices[1]
        : delta > 0
          ? choices[2]
          : choices[0];
});
let device: GPUDevice | undefined;
let closed = false;
onUnmounted(() => {
    closed = true;
    device?.destroy();
});

// Both images map the same world to the same pixels. Never stretch contrast per run.
function heatmap(field: Float32Array) {
    const canvas = document.createElement('canvas');
    canvas.width = experiment.width;
    canvas.height = experiment.height;
    const context = canvas.getContext('2d')!;
    const image = context.createImageData(canvas.width, canvas.height);
    field.forEach((value, index) => {
        const light = 1 - Math.exp(-0.38 * value);
        image.data.set(
            [
                4 + 240 * light ** 2,
                10 + 225 * Math.sqrt(light),
                14 + 160 * Math.sqrt(light),
                255,
            ],
            index * 4,
        );
    });
    context.putImageData(image, 0, 0);
    return canvas.toDataURL();
}
function clear() {
    prediction.value = '';
    results.value = [];
    error.value = '';
}
async function predict(choice: string) {
    if (busy.value) return;
    clear();
    prediction.value = choice;
    busy.value = true;
    try {
        const adapter = await navigator.gpu?.requestAdapter();
        if (!adapter)
            throw new Error(
                'This experiment needs WebGPU. You can still explore the shader below.',
            );
        if (closed) return;
        device = await adapter.requestDevice();
        if (closed) return;
        const pair = await compareSteering(
            device,
            ticks.value,
            degreesToRadians(turn.value),
        );
        if (closed) return;
        results.value = pair.map(({ field, ...stats }) => ({
            ...stats,
            image: heatmap(field),
        }));
    } catch (reason) {
        if (!closed) error.value = String(reason);
    } finally {
        device?.destroy();
        device = undefined;
        busy.value = false;
    }
}
const number = (value: number) =>
    value.toLocaleString('en-US', { maximumFractionDigits: 1 });
</script>

<template>
    <h1>Why do trails emerge?</h1>
    <p>
        Start with scattered agents moving straight for eight ticks. Each leaves
        one unit of trail per tick. What changes when it can turn towards the
        trail left by others?
    </p>
    <LessonSplit>
        <template #specimen>
            <section class="experiment">
                <small>CLASSIC · 4,800 AGENTS · SEED 42</small>
                <label
                    >Turn per tick in B <output>{{ turn }}°</output>
                    <input
                        type="range"
                        min="0"
                        max="90"
                        step="2.5"
                        v-model.number="turn"
                        :disabled="busy"
                        @input="clear"
                    />
                </label>
                <div
                    class="row"
                    role="group"
                    aria-label="Ticks after checkpoint"
                >
                    <button
                        v-for="n in [1, 32, 96, 192]"
                        :key="n"
                        :disabled="busy"
                        :aria-pressed="ticks === n"
                        @click="
                            ticks = n;
                            clear();
                        "
                    >
                        +{{ n }} {{ n === 1 ? 'tick' : 'ticks' }}
                    </button>
                </div>
                <p>
                    A keeps moving straight. B can turn by {{ turn }}°. Both
                    start at tick {{ experiment.warmup }} and stop at tick
                    {{ experiment.warmup + ticks }}.
                </p>
                <strong
                    >Which run will concentrate more trail in its densest 10% of
                    cells?</strong
                >
                <p class="hint">
                    Predict to run both. A gap under one percentage point counts
                    as about equal.
                </p>
                <div class="row">
                    <button
                        v-for="choice in choices"
                        :key="choice"
                        :disabled="busy"
                        :aria-pressed="prediction === choice"
                        @click="predict(choice)"
                    >
                        {{ choice }}
                    </button>
                </div>
                <p role="status" v-if="busy">
                    Running both branches on the GPU…
                </p>
                <p role="alert" v-if="error">{{ error }}</p>
                <template v-if="results.length">
                    <p role="status">
                        You chose {{ prediction }}. Measured result ·
                        {{ outcome }}
                    </p>
                    <figure v-for="(result, index) in results" :key="index">
                        <figcaption>
                            {{ index ? 'B' : 'A' }} · {{ index ? turn : 0 }}° ·
                            tick {{ result.tick }}
                            <output
                                >{{ (result.share * 100).toFixed(1) }}%</output
                            >
                        </figcaption>
                        <img
                            :src="result.image"
                            :alt="
                                'Trail field at tick ' +
                                result.tick +
                                ' with ' +
                                (index ? turn : 0) +
                                '° steering'
                            "
                        />
                        <div class="bar">
                            <div
                                :style="{ width: result.share * 100 + '%' }"
                            ></div>
                        </div>
                        <span class="hint"
                            >{{ number(result.top) }} of
                            {{ number(result.mass) }} trail units in the top
                            tenth</span
                        >
                    </figure>
                    <p class="hint">
                        Same 320 × 180 world and brightness scale. Pale gold
                        marks dense trail. Each bar shows the share of trail in
                        the densest 5,760 cells.
                    </p>
                </template>
            </section>
        </template>
        <article>
            <h2>Follow the feedback loop</h2>
            <p>
                Each agent samples left, ahead and right. A stronger side
                reading can steer it towards a busy route. It deposits at its
                new position, so the next agent to pass may pick up a stronger
                signal. No agent needs a map.
            </p>
            <p>
                Diffusion spreads that signal across nine cells. Decay removes
                5.5% each tick. A route needs repeated visits to stay bright.
            </p>
            <h3>Does steering create more trail?</h3>
            <p>
                The field wraps at the edges. Averaging moves trail between
                cells while preserving the sum. Every tick adds 4,800 deposits
                before decay.
            </p>
            <div class="formula">
                Next total ≈ (current total + 4,800) × 0.945
            </div>
            <template v-if="results.length">
                <p>
                    At tick {{ results[0].tick }}, A contains
                    {{ number(results[0].mass) }} units and B contains
                    {{ number(results[1].mass) }}. In B the densest tenth holds
                </p>
                <div class="formula">
                    {{ number(results[1].top) }} ÷
                    {{ number(results[1].mass) }} ≈
                    {{ (results[1].share * 100).toFixed(1) }}%
                </div>
                <p v-if="turn === 0">
                    Both branches used identical rules. This is a control for
                    the checkpoint and the display scale.
                </p>
                <p v-else>
                    Look at the shapes. A compact blob can also score highly.
                    The percentage measures concentration alone. Do you see
                    connected paths or isolated patches?
                </p>
            </template>
            <p>
                Try 0° in both runs, then 22.5° for one tick and again for 96.
                When does a visible difference appear? A larger turn can also
                send agents past a route.
            </p>
            <nav aria-label="Feedback loop source">
                <button
                    v-for="link in ['turn', 'deposit', 'decay'] as const"
                    :key="link"
                    :aria-pressed="stage === link"
                    @click="stage = stage === link ? undefined : link"
                >
                    View {{ link }}
                </button>
            </nav>
            <SourceReader v-if="stage" :key="stage" :stage="stage" />
        </article>
    </LessonSplit>
</template>
<style scoped>
h1 {
    font-size: clamp(36px, 4vw, 56px);
    margin: 16px 0;
}
.experiment {
    background: #101d1e;
    border: 1px solid var(--edge);
    border-radius: 12px;
    padding: 18px;
    min-width: 0;
    align-self: start;
    width: 100%;
}
article {
    min-width: 0;
    max-width: 100%;
}
label,
figure {
    margin: 16px 0;
}
.row {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}
img {
    width: 100%;
    display: block;
    margin: 6px 0;
    border-radius: 4px;
}
.bar {
    height: 5px;
    background: #263b3b;
    margin-bottom: 5px;
}
.bar div {
    height: 100%;
    background: var(--mint);
}
.formula {
    padding: 12px;
    background: #040a0e;
    color: var(--mint);
    font: 15px/1.6 monospace;
    border-left: 2px solid var(--mint);
}
</style>
