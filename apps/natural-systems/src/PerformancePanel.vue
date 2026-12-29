<script setup lang="ts">
import { computed, onUnmounted, ref, shallowRef, watch } from 'vue';
import type { Domain } from '@sidaroth/sim/physarum';
import { population, type startLab } from './lab';
import type { Measurement } from './profile';

const props = defineProps<{
    lab: Awaited<ReturnType<typeof startLab>>;
    domain: Domain;
    tick: number;
    running: boolean;
    output: { width: number; height: number };
    smooth: boolean;
    mode: number;
    markers: boolean;
    checkpoint: boolean;
    grid: boolean;
}>();
const samples = shallowRef<Measurement[]>([]);
const rate = ref<number | null>(null);
let lastTick = props.tick;
let lastTime = performance.now();
function resetRate() {
    lastTick = props.tick;
    lastTime = performance.now();
    rate.value = null;
}
function clear() {
    samples.value = [];
    resetRate();
    props.lab.observe((sample) => {
        samples.value = [...samples.value.slice(-59), sample];
    });
}
watch(
    () => [
        props.domain,
        props.output.width,
        props.output.height,
        props.mode,
        props.grid,
        props.markers,
        props.smooth,
    ],
    clear,
    { immediate: true },
);
watch(() => props.running, resetRate);
watch(
    () => props.tick,
    (tick, previous) => {
        if (tick < previous) clear();
    },
);
const interval = window.setInterval(() => {
    const now = performance.now();
    rate.value = ((props.tick - lastTick) * 1000) / (now - lastTime);
    lastTick = props.tick;
    lastTime = now;
}, 1000);
onUnmounted(() => {
    window.clearInterval(interval);
    props.lab.observe();
});
function duration(value: number | undefined) {
    if (value === undefined) return '—';
    return value < 0.01 ? '<0.01' : value.toFixed(2);
}
const rows = computed(() =>
    ['Movement', 'Diffusion', 'Display', 'CPU submit'].map((label, i) => {
        const values = samples.value
            .map((s) => (i === 3 ? s.cpuMs : s.gpuMs?.[i]))
            .filter((n): n is number => n != null)
            .toSorted((a, b) => a - b);
        const mid = Math.floor(values.length / 2);
        const median =
            values.length % 2
                ? values[mid]
                : (values[mid - 1] + values[mid]) / 2;
        return {
            label,
            median: duration(values.length ? median : undefined),
            p95: duration(values[Math.ceil(values.length * 0.95) - 1]),
        };
    }),
);
const memory = computed(() =>
    (
        (props.domain.fieldBytes +
            (props.checkpoint ? props.domain.cells * 4 + population * 16 : 0) +
            population * (16 + 64) +
            props.output.width * props.output.height * 4) /
        1048576
    ).toFixed(1),
);
</script>
<template>
    <section class="profile">
        <div class="heading">
            <small>PERFORMANCE · {{ samples.length }} / 60 SAMPLES</small
            ><button @click="clear">Clear samples</button>
        </div>
        <p>
            <strong>{{
                running
                    ? rate === null
                        ? 'Measuring…'
                        : rate.toFixed(1) + ' steps/s'
                    : 'Paused'
            }}</strong>
            · 60 steps/s target
        </p>
        <table>
            <thead>
                <tr>
                    <th>Stage</th>
                    <th>Median (ms)</th>
                    <th>p95 (ms)</th>
                </tr>
            </thead>
            <tbody>
                <tr v-for="row in rows" :key="row.label">
                    <td>{{ row.label }}</td>
                    <td>{{ row.median }}</td>
                    <td>{{ row.p95 }}</td>
                </tr>
            </tbody>
        </table>
        <p class="hint" v-if="!lab.timestamps">
            GPU timestamps unavailable on this device. CPU timing and steps/s
            remain available.
        </p>
        <p class="hint" v-else-if="!samples.length">
            Play or step to measure the next tick.
        </p>
        <p class="hint" v-else-if="!samples.at(-1)?.gpuMs">
            GPU readback unavailable for the latest sample.
        </p>
        <p class="hint">
            GPU times cover one sampled tick and one draw. CPU time covers
            encoding and submitting the frame ({{
                samples.at(-1)?.ticks ?? '—'
            }}
            {{ samples.at(-1)?.ticks === 1 ? 'tick' : 'ticks' }} in the latest
            sample). Timers may round short passes to zero.
        </p>
        <p class="hint">
            Movement · {{ Math.ceil(population / 128) }} groups of 128<br />Diffusion
            · {{ Math.ceil(domain.grid.width / 8) }} ×
            {{ Math.ceil(domain.grid.height / 8) }} groups of 8 × 8<br />Display
            · {{ output.width }} × {{ output.height }} pixels
        </p>
        <p class="hint">
            Estimated minimum {{ memory }} MiB for the fields, agents, decision
            history and one output texture{{
                checkpoint ? ', including the checkpoint' : ''
            }}.
        </p>
    </section>
</template>
<style scoped>
.profile {
    border: 1px solid var(--edge);
    border-radius: 10px;
    padding: 16px;
    margin: 12px 0;
    background: #101d1e;
}
.heading {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
}
td,
th {
    font-size: clamp(11px, 1.3vw, 14px);
}
td:not(:first-child),
th:not(:first-child) {
    text-align: right;
}
</style>
