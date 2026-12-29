<script setup lang="ts">
import { computed } from 'vue';
import type { Sample } from './inspection';
import type { CameraView } from './camera';

const props = defineProps<{
    sample: Sample;
    rays: boolean;
    heading: boolean;
    stencil: boolean;
    detail?: boolean;
    hideArrival?: boolean;
    view?: CameraView;
}>();
const world = computed(() => props.sample.domain.world);
const cellSize = computed(() => props.sample.domain.cellSize);
const colours = ['#ffb775', '#9ef9de', '#d9acff'];
function relative(delta: number, extent: number) {
    return delta - Math.round(delta / extent) * extent;
}

// Draw in a local unwrapped coordinate system. Repeat only at crossed canvas edges.
const scale = computed(() =>
    props.detail
        ? 72 / Math.max(4, props.sample.settings.range)
        : ((props.view?.camera.zoom ?? 1) * 1280) / world.value.width,
);
const dx = (x: number) =>
    relative(x - props.sample.startX, world.value.width) * scale.value;
const dy = (y: number) =>
    relative(y - props.sample.startY, world.value.height) * scale.value;
const offsets = computed(() => {
    if (props.detail) return [[0, 0]];
    const { startX: x, startY: y, settings } = props.sample;
    const camera = props.view?.camera;
    const { width, height } = world.value;
    const pad = settings.range + 32 / scale.value;
    const copies = (v: number, limit: number) => [
        v,
        ...(v < pad ? [v + limit] : v > limit - pad ? [v - limit] : []),
    ];
    return copies(x, width).flatMap((a) =>
        copies(y, height).map((b) =>
            camera
                ? [(a - camera.x) * scale.value, (b - camera.y) * scale.value]
                : [a, b],
        ),
    );
});
const radius = computed(() => (props.detail ? 32 : 10));
const arc = computed(() => {
    const { startHeading: a, heading: b } = props.sample;
    const r = radius.value;
    return `M ${r * Math.cos(a)} ${r * Math.sin(a)} A ${r} ${r} 0 0 ${b > a ? 1 : 0} ${r * Math.cos(b)} ${r * Math.sin(b)}`;
});
</script>
<template>
    <svg
        class="glyph"
        :viewBox="detail ? '-130 -105 260 210' : '0 0 1280 720'"
        aria-hidden="true"
    >
        <g
            v-for="([x, y], i) in offsets"
            :key="i"
            :transform="'translate(' + x + ' ' + y + ')'"
        >
            <g
                v-if="stencil"
                stroke="#91d5fc"
                stroke-width=".7"
                fill="#91d5fc24"
            >
                <rect
                    v-for="(cell, j) in sample.stencil"
                    :key="j"
                    :x="dx(cell.x * cellSize)"
                    :y="dy(cell.y * cellSize)"
                    :width="scale * cellSize"
                    :height="scale * cellSize"
                />
            </g>
            <circle
                v-if="!detail"
                r="21"
                fill="none"
                stroke="white"
                stroke-width="2"
            />
            <g v-if="rays">
                <g
                    v-for="(sensor, k) in sample.sensors"
                    :key="k"
                    :stroke="colours[k]"
                    stroke-width="2"
                >
                    <line
                        :x2="dx(sensor.x)"
                        :y2="dy(sensor.y)"
                        stroke-dasharray="4 3"
                    />
                    <circle
                        :cx="dx(sensor.x)"
                        :cy="dy(sensor.y)"
                        :r="detail ? 5 : 3"
                        fill="#111"
                    />
                    <text
                        v-if="detail"
                        :x="
                            dx(sensor.x) * 1.22 +
                            (sample.settings.sensorAngle < 0.23
                                ? (1 - k) * 19 * Math.sin(sample.startHeading)
                                : 0)
                        "
                        :y="
                            dy(sensor.y) * 1.22 +
                            5 +
                            (sample.settings.sensorAngle < 0.23
                                ? (k - 1) * 19 * Math.cos(sample.startHeading)
                                : 0)
                        "
                        :fill="colours[k]"
                        stroke="#091213"
                        paint-order="stroke"
                        text-anchor="middle"
                        font-size="14"
                    >
                        {{ sensor.label }}
                    </text>
                </g>
            </g>
            <g v-if="heading" stroke="#fff" fill="none" stroke-width="2">
                <path :d="arc" stroke="#ffe18d" stroke-width="4" />
                <g
                    :transform="
                        'rotate(' + (sample.heading * 180) / Math.PI + ')'
                    "
                >
                    <path
                        :d="
                            detail
                                ? 'M0 0 H50 M42 -5 L50 0 L42 5'
                                : 'M0 0 H20 M14 -4 L20 0 L14 4'
                        "
                    />
                </g>
            </g>
            <circle r="3" fill="white" />
            <path
                v-if="!hideArrival"
                :transform="
                    'translate(' + dx(sample.x) + ' ' + dy(sample.y) + ')'
                "
                d="M-4 -4L4 4M-4 4L4 -4"
                stroke="#ff6386"
                stroke-width="2.5"
            />
        </g>
    </svg>
</template>
