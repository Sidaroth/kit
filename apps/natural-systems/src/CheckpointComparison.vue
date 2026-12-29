<script setup lang="ts">
import type { Sample } from './inspection';
defineProps<{ results: { image: string; sample: Sample }[] }>();
</script>
<template>
    <div class="comparison">
        <article v-for="({ image, sample }, index) in results" :key="index">
            <small
                >{{ index ? 'REPLAY' : 'REFERENCE' }} · TICK
                {{ sample.tick }}</small
            >
            <img :src="image" :alt="'Field after tick ' + sample.tick" />
            <strong
                >#{{ sample.id }} · {{ sample.decision }} ·
                {{
                    (
                        ((sample.heading - sample.startHeading) * 180) /
                        Math.PI
                    ).toFixed(1)
                }}°</strong
            >
            <p class="hint">
                Range {{ sample.settings.range }} · Sensors
                {{ Math.round((sample.settings.sensorAngle * 180) / Math.PI) }}°
                · Turn
                {{
                    Number(((sample.settings.turn * 180) / Math.PI).toFixed(1))
                }}° · Retain
                {{ Number((sample.settings.retention * 100).toFixed(1)) }}%
            </p>
            <details>
                <summary>Agent trace</summary>
                <p>
                    L / F / R ·
                    {{
                        sample.sensors
                            .map((s) => s.value.toFixed(4))
                            .join(' / ')
                    }}
                </p>
                <p>
                    Destination ({{ sample.x.toFixed(2) }},
                    {{ sample.y.toFixed(2) }}) · {{ sample.count }} deposits ·
                    Trail {{ sample.before.toFixed(4) }} →
                    {{ sample.after.toFixed(4) }}
                </p>
            </details>
        </article>
    </div>
</template>
<style scoped>
.comparison {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 245px), 1fr));
    gap: 16px;
    margin: 16px 0;
}
article {
    border-top: 1px solid var(--edge);
    padding-top: 12px;
    overflow-wrap: anywhere;
}
img {
    display: block;
    width: 100%;
    margin: 8px 0;
}
summary {
    cursor: pointer;
}
</style>
