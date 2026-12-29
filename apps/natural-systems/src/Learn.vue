<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { specimen, referenceTick } from '@sidaroth/sim/physarum/lesson';
import type { Sample } from './inspection';
import InvocationLesson from './InvocationLesson.vue';
import LessonSplit from './LessonSplit.vue';
import SourceReader from './SourceReader.vue';
import SpecimenMap from './SpecimenMap.vue';
import AgentGlyph from './AgentGlyph.vue';
import FieldLesson from './FieldLesson.vue';
import EmergenceLesson from './EmergenceLesson.vue';
const lessons = [
    'Agent steering',
    'GPU invocations',
    'Diffusion and decay',
    'Trail emergence',
] as const;
const lesson = ref<(typeof lessons)[number]>('Agent steering');

const props = defineProps<{
    sample: Sample | null;
    tick: number;
    pending: boolean;
}>();
const usePinned = ref(!!props.sample || props.pending);
const pinned = computed(() =>
    usePinned.value && props.sample?.tick === props.tick ? props.sample : null,
);
const range = ref(2);
const input = computed(() => specimen(range.value));
const example = computed(() => referenceTick(input.value));
const trace = computed(() => pinned.value ?? example.value);
const stages = [
    'sense',
    'turn',
    'move',
    'deposit',
    'diffuse',
    'decay',
] as const;
const index = ref(0);
const stage = computed(() => stages[index.value]);
const source = ref(false);
const prediction = ref('');
const revealed = ref(false);
function predict(choice: string) {
    prediction.value = choice;
    revealed.value = true;
    index.value = 1;
}
function go(i: number) {
    index.value = i;
    if (i > 0) revealed.value = true;
}
watch([range, pinned], () => {
    prediction.value = '';
    revealed.value = false;
    index.value = 0;
    source.value = false;
});
const fmt = (value: number) => Number(value.toFixed(4));
const degrees = (value: number) => fmt((value * 180) / Math.PI);
const total = computed(() =>
    trace.value.stencil.reduce(
        (sum, cell) =>
            sum + cell.before + cell.count * trace.value.settings.deposit,
        0,
    ),
);
const side = computed(() => trace.value.sensors[2]);
</script>
<template>
    <main class="learn">
        <div class="switch" role="group" aria-label="Lessons">
            <button
                v-for="name in lessons"
                :key="name"
                :aria-pressed="lesson === name"
                @click="lesson = name"
            >
                {{ name }}
            </button>
        </div>
        <InvocationLesson v-if="lesson === 'GPU invocations'" />
        <FieldLesson v-else-if="lesson === 'Diffusion and decay'" />
        <EmergenceLesson v-else-if="lesson === 'Trail emergence'" />
        <template v-else>
            <h1>Why did it turn?</h1>
            <div class="switch">
                <button :aria-pressed="!pinned" @click="usePinned = false">
                    Worked example
                </button>
                <button
                    v-if="sample && sample.tick === tick"
                    :aria-pressed="!!pinned"
                    @click="usePinned = true"
                >
                    Agent #{{ sample.id }} · tick {{ tick }}
                </button>
                <span v-else class="hint">{{
                    pending
                        ? 'Reading agent…'
                        : 'Pin an agent in the lab to study its last tick here.'
                }}</span>
            </div>
            <LessonSplit
                ><template #specimen>
                    <section class="specimen">
                        <small>{{
                            pinned
                                ? 'GPU TRACE · PAUSED'
                                : 'CPU REFERENCE · 9 × 7 CELLS'
                        }}</small>
                        <div class="lens" v-if="pinned">
                            <AgentGlyph
                                :sample="pinned"
                                rays
                                detail
                                :heading="revealed"
                                :hide-arrival="!revealed"
                                :stencil="index >= 4"
                            />
                        </div>
                        <SpecimenMap
                            v-else
                            :input="input"
                            :trace="example"
                            :reveal="revealed"
                            :cells="index >= 4"
                        />
                        <p class="hint">
                            White dot · start
                            {{
                                pinned
                                    ? ''
                                    : 'facing east · numbers show the old trail'
                            }}
                            <template v-if="revealed">
                                · pink cross · arrival</template
                            ><template v-if="index >= 4">
                                · blue cells · averaging area</template
                            >
                        </p>
                        <label v-if="!pinned"
                            >Sensor distance
                            <output
                                >{{ range }}
                                {{ range === 1 ? 'cell' : 'cells' }}</output
                            >
                            <input
                                type="range"
                                min="1"
                                max="3"
                                step="1"
                                v-model.number="range"
                            />
                        </label>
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
                                    v-for="(sensor, i) in trace.sensors"
                                    :key="sensor.label"
                                >
                                    <td>
                                        {{ ['Left', 'Forward', 'Right'][i] }}
                                    </td>
                                    <td>
                                        {{ sensor.column }}, {{ sensor.row }}
                                    </td>
                                    <td>
                                        {{
                                            sensor.value
                                                .toPrecision(9)
                                                .replace(/\.0+$/, '')
                                        }}
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                        <div v-if="index >= 4">
                            <p class="hint">
                                Old trail + fresh deposits · destination in the
                                centre
                            </p>
                            <div class="matrix">
                                <span
                                    v-for="(cell, i) in trace.stencil"
                                    :key="i"
                                    >{{
                                        fmt(
                                            cell.before +
                                                cell.count *
                                                    trace.settings.deposit,
                                        )
                                    }}</span
                                >
                            </div>
                        </div>
                    </section></template
                >
                <article>
                    <div class="switch">
                        <button :aria-pressed="!source" @click="source = false">
                            Model
                        </button>
                        <button :aria-pressed="source" @click="source = true">
                            Source
                        </button>
                    </div>
                    <nav aria-label="Tick stages">
                        <button
                            v-for="(name, i) in stages"
                            :key="name"
                            :aria-pressed="index === i"
                            @click="go(i)"
                        >
                            {{ name }}
                        </button>
                    </nav>
                    <SourceReader v-if="source" :stage="stage" :key="stage" />
                    <template v-else>
                        <h2>
                            {{
                                [
                                    'Which way will it go?',
                                    'Choose a heading',
                                    'Follow the new heading',
                                    'Count arrivals',
                                    'Share the trail',
                                    'Keep a fraction',
                                ][index]
                            }}
                        </h2>
                        <template v-if="stage === 'sense'">
                            <p v-if="!pinned">
                                Two identical agents share the white dot. Each
                                reads three cells before either moves. The
                                forward ray crosses the right edge and continues
                                on the left.
                            </p>
                            <p v-else>
                                These are the readings saved by the movement
                                shader at tick {{ pinned.tick }}. Each ray
                                starts at the white dot, before the agent moved.
                            </p>
                            <p>
                                The strongest reading wins. If forward shares
                                first place, the agent keeps its heading. A tie
                                between stronger sides uses a seeded bit.
                            </p>
                            <div class="switch">
                                <button
                                    v-for="choice in [
                                        'Left',
                                        'Straight',
                                        'Right',
                                    ]"
                                    :key="choice"
                                    @click="predict(choice)"
                                >
                                    {{ choice }}
                                </button>
                            </div>
                            <h3>Finding the right sensor</h3>
                            <p>
                                Angles increase clockwise because y increases
                                down the screen. WGSL uses radians. Multiply
                                degrees by π / 180.
                            </p>
                            <div class="formula">
                                θ = {{ degrees(trace.startHeading) }}° +
                                {{ degrees(trace.settings.sensorAngle) }}°<br />
                                ({{ fmt(trace.startX) }},
                                {{ fmt(trace.startY) }}) +
                                {{ trace.settings.range }} × (cos θ, sin θ)<br />
                                ≈ ({{ fmt(side.x) }}, {{ fmt(side.y) }}) after
                                wrapping
                            </div>
                            <p>
                                Divide by the cell width ({{
                                    fmt(pinned?.domain.cellSize ?? 1)
                                }}
                                world units) and round down to read cell ({{
                                    side.column
                                }}, {{ side.row }}). In <code>sense</code>, the
                                returned vector stores the trail in its third
                                component, <code>.z</code>.
                            </p>
                        </template>
                        <template v-else-if="stage === 'turn'">
                            <p role="status">
                                <template v-if="prediction">{{
                                    prediction === trace.decision
                                        ? 'Correct.'
                                        : 'You predicted ' +
                                          prediction.toLowerCase() +
                                          '.'
                                }}</template>
                                Decision · <strong>{{ trace.decision }}</strong>
                            </p>
                            <p v-if="trace.tieBit !== null">
                                Both sides beat forward equally. The updated
                                random state has high bit {{ trace.tieBit }},
                                which chooses
                                {{ trace.decision.toLowerCase() }}.
                            </p>
                            <p v-else-if="trace.decision === 'Straight'">
                                Forward matched or beat both sides, so the
                                shader skipped rotation.
                            </p>
                            <p v-else>
                                {{ trace.decision }} had the strongest signal.
                                The shader rotates by a fixed amount, regardless
                                of how much stronger the signal was.
                            </p>
                            <div class="formula">
                                heading + choice × turn<br />{{
                                    degrees(trace.startHeading)
                                }}° + ({{
                                    trace.decision === 'Straight'
                                        ? 0
                                        : trace.decision === 'Right'
                                          ? 1
                                          : -1
                                }}
                                × {{ degrees(trace.settings.turn) }}°) ≈
                                {{ degrees(trace.heading) }}°
                            </div>
                            <p>
                                Left uses −1, straight uses 0 and right uses +1.
                                The sensor angle controls where the agent looks.
                                The turn angle controls how far it rotates.
                            </p>
                        </template>
                        <template v-else-if="stage === 'move'">
                            <p>
                                Move along the new heading, wrapping each
                                coordinate at the field edge. Positions stay
                                fractional even though the trail lives on a
                                grid.
                            </p>
                            <div class="formula">
                                θ ≈ {{ degrees(trace.heading) }}°<br />({{
                                    fmt(trace.startX)
                                }}, {{ fmt(trace.startY) }}) +
                                {{ trace.settings.stride }} × (cos θ, sin θ)<br />≈
                                ({{ fmt(trace.x) }}, {{ fmt(trace.y) }}) after
                                wrapping
                            </div>
                        </template>
                        <template v-else-if="stage === 'deposit'">
                            <p>
                                Each arrival adds one count at ({{
                                    trace.stencil[4].x
                                }}, {{ trace.stencil[4].y }}).
                                <code>atomicAdd</code> keeps simultaneous
                                arrivals from overwriting one another.
                            </p>
                            <div class="formula">
                                old trail + count × deposit<br />{{
                                    fmt(trace.before)
                                }}
                                + {{ trace.count }} ×
                                {{ trace.settings.deposit }} ≈
                                {{
                                    fmt(
                                        trace.before +
                                            trace.count *
                                                trace.settings.deposit,
                                    )
                                }}
                            </div>
                            <p>
                                Counts live in a separate buffer. No agent can
                                smell these deposits until the next tick.
                            </p>
                        </template>
                        <template v-else-if="stage === 'diffuse'">
                            <p>
                                The second dispatch gives each cell one
                                invocation. It reads the old field and the
                                completed deposit counts in a 3 × 3 square,
                                wrapping across edges.
                            </p>
                            <div class="formula">
                                mean = sum / 9<br />{{ fmt(total) }} / 9 ≈
                                {{ fmt(total / 9) }}
                            </div>
                            <p>
                                Writing the result to a second field prevents
                                neighbouring invocations from reading a mixture
                                of old and new values.
                            </p>
                        </template>
                        <template v-else>
                            <p>
                                The field keeps
                                {{ fmt(trace.settings.retention * 100) }}% of
                                the average each tick. This happens in the same
                                shader as diffusion.
                            </p>
                            <div class="formula">
                                mean × retention<br />{{ fmt(total / 9) }} ×
                                {{ fmt(trace.settings.retention) }} ≈
                                {{ fmt(trace.after) }}
                            </div>
                            <p v-if="!pinned">
                                Try another sensor distance. The field stays
                                fixed. Which reading changes, and where will the
                                agents deposit now?
                            </p>
                            <p v-else>
                                Return to the paused lab, change sensor distance
                                and step once. Compare the new readings. Both
                                position and field may have changed too.
                            </p>
                        </template>
                        <div class="switch">
                            <button @click="source = true">
                                View
                                {{
                                    stage === 'sense'
                                        ? 'sense'
                                        : index < 4
                                          ? 'moveAgent'
                                          : 'diffuse'
                                }}
                                source
                            </button>
                            <button
                                v-if="index < 5"
                                class="primary"
                                @click="go(index + 1)"
                            >
                                Next · {{ stages[index + 1] }} →
                            </button>
                            <button
                                v-else
                                @click="
                                    go(0);
                                    revealed = false;
                                    prediction = '';
                                "
                            >
                                Start again
                            </button>
                        </div>
                    </template>
                </article>
            </LessonSplit></template
        >
    </main>
</template>
<style scoped>
.learn {
    display: block;
    max-width: 1380px;
    margin: 28px auto;
}
h1 {
    font-size: clamp(36px, 4vw, 56px);
    margin: 8px 0 16px;
}
.switch {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
}
.specimen {
    min-width: 0;
    background: radial-gradient(ellipse at top, #142d30, #0b181a);
    border: 1px solid var(--edge);
    border-radius: 10px;
    padding: 18px 5%;
    align-self: start;
}
.lens {
    max-width: 370px;
    margin: 12px auto;
}
label {
    margin: 12px 0;
}
article {
    min-width: 0;
}
nav {
    gap: 4px;
    margin: 16px 0;
}
nav button {
    padding: 6px 9px;
    text-transform: capitalize;
}
h2 {
    margin: 24px 0 16px;
}
h3 {
    font-weight: 500;
    margin: 24px 0 8px;
}
.formula {
    padding: 14px 18px;
    font: 15px/1.8 monospace;
    color: var(--mint);
    background: #040a0e;
    border-left: 2px solid var(--mint);
    margin: 16px 0;
    overflow-wrap: anywhere;
}
@media (max-width: 850px) {
    .specimen {
        width: 100%;
    }
    .specimen :deep(svg) {
        max-height: 220px;
    }
}
</style>
