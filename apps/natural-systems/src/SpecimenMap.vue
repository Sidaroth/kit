<script setup lang="ts">
import { computed } from 'vue';
import type { specimen, referenceTick } from '@sidaroth/sim/physarum/lesson';

const props = defineProps<{
    input: ReturnType<typeof specimen>;
    trace: ReturnType<typeof referenceTick>;
    reveal: boolean;
    cells: boolean;
}>();
// Mark the destination cell even when movement crosses the right edge.
const centre = computed(() => props.trace.stencil[4]);
const colours = ['#ffb775', '#9ef9de', '#d9acff'];
</script>
<template>
    <svg
        viewBox="-0.1 -0.1 9.2 7.2"
        role="img"
        aria-label="Nine by seven trail field. The agent faces east from the last column. Forward wraps to the left edge."
    >
        <g
            v-for="(v, i) in input.field"
            :key="i"
            :transform="'translate(' + (i % 9) + ' ' + Math.floor(i / 9) + ')'"
        >
            <rect
                width="1"
                height="1"
                fill="#70fbd5"
                :fill-opacity="v * 0.095 + 0.025"
                stroke="#30514f"
                stroke-width=".018"
            />
            <text v-if="v" x=".5" y=".62" fill="white">{{ v }}</text>
        </g>
        <g v-if="cells">
            <rect
                v-for="(cell, i) in trace.stencil"
                :key="i"
                :x="cell.x"
                :y="cell.y"
                width="1"
                height="1"
                fill="#87c9ff25"
                stroke="#87c9ff"
                stroke-width=".03"
            />
        </g>
        <g
            v-for="(s, i) in trace.sensors"
            :key="i"
            :stroke="colours[i]"
            fill="none"
            stroke-width=".05"
        >
            <path
                v-if="i === 1"
                :d="'M8.5 3.5H9 M0 3.5H' + (s.x - 0.41)"
                stroke-dasharray=".12 .1"
            />
            <path
                v-else
                :d="'M8.5 3.5V' + (s.y + (i === 0 ? 0.41 : -0.41))"
                stroke-dasharray=".12 .1"
            />
            <circle :cx="s.x" :cy="s.y" r=".41" />
            <text
                :x="i === 1 ? s.x : s.x - 1"
                :y="s.y + (i === 1 ? -0.65 : 0.12)"
                stroke="none"
                :fill="colours[i]"
            >
                {{ s.label }}
            </text>
        </g>
        <circle cx="8.5" cy="3.5" r=".16" fill="white" />
        <path
            v-if="reveal"
            :d="
                'M' +
                (centre.x + 0.32) +
                ' ' +
                (centre.y + 0.32) +
                'l.36 .36m0 -.36l-.36 .36'
            "
            stroke="#ff89a1"
            stroke-width=".09"
        />
    </svg>
</template>
<style scoped>
svg {
    display: block;
    max-height: 36vh;
    width: 100%;
    margin: 12px auto;
}
text {
    font: 0.38px monospace;
    text-anchor: middle;
}
</style>
