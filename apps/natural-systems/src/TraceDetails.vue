<script setup lang="ts">
import { computed } from 'vue';
import type { Sample } from './inspection';

const props = defineProps<{ trace: Sample; history: string[]; turn: string }>();
const mean = computed(() => {
    const { stencil, settings } = props.trace;
    return (
        stencil.reduce(
            (sum, cell) => sum + cell.before + cell.count * settings.deposit,
            0,
        ) / stencil.length
    );
});
</script>

<template>
    <section class="evidence">
        <div class="decision">
            <small>AGENT #{{ trace.id }} · TICK {{ trace.tick }}</small>
            <h2>{{ trace.decision }} · {{ turn }}°</h2>
            <p v-if="trace.tieBit !== null">
                Equal sides beat forward. Seeded bit
                {{ trace.tieBit }} selected {{ trace.decision.toLowerCase() }}.
            </p>
            <p v-else>
                {{
                    trace.decision === 'Straight'
                        ? 'Forward matched or beat both sides.'
                        : trace.decision + ' was the strongest sensor.'
                }}
            </p>
            <table>
                <thead>
                    <tr>
                        <th>Sensor</th>
                        <th>Cell (x, y)</th>
                        <th>Trail</th>
                    </tr>
                </thead>
                <tbody>
                    <tr
                        v-for="sensor in trace.sensors"
                        :key="sensor.label"
                        :title="
                            'Sample at ' +
                            sensor.x.toFixed(3) +
                            ', ' +
                            sensor.y.toFixed(3)
                        "
                    >
                        <td>{{ sensor.label }}</td>
                        <td>{{ sensor.column }}, {{ sensor.row }}</td>
                        <td>{{ sensor.value.toFixed(5) }}</td>
                    </tr>
                </tbody>
            </table>
            <details>
                <summary>Sensor positions (world units)</summary>
                <div v-for="sensor in trace.sensors" :key="sensor.label">
                    {{ sensor.label }} · ({{ sensor.x.toFixed(3) }},
                    {{ sensor.y.toFixed(3) }})
                </div>
            </details>
            <p class="hint">
                Recent samples ·
                {{
                    history
                        .map((choice) =>
                            choice === 'Straight'
                                ? '↑'
                                : choice === 'Left'
                                  ? '↶'
                                  : '↷',
                        )
                        .join(' ')
                }}
            </p>
        </div>
        <div>
            <small
                >DESTINATION · {{ trace.stencil[4].x }},
                {{ trace.stencil[4].y }}</small
            >
            <p>
                {{ trace.count }} deposits here. Trail
                {{ trace.before.toFixed(4) }} → {{ trace.after.toFixed(4) }}.
            </p>
            <div
                class="matrix"
                title="Concentration including fresh deposits, before averaging"
            >
                <span
                    v-for="(cell, i) in trace.stencil"
                    :key="i"
                    :title="
                        cell.x +
                        ', ' +
                        cell.y +
                        ' · ' +
                        cell.count +
                        ' deposits'
                    "
                    >{{
                        (
                            cell.before +
                            cell.count * trace.settings.deposit
                        ).toFixed(2)
                    }}</span
                >
            </div>
            <p class="hint">
                3 × 3 mean {{ mean.toFixed(4) }} ×
                {{ trace.settings.retention.toFixed(3) }} retention =
                {{ trace.after.toFixed(4) }}
            </p>
        </div>
    </section>
</template>
