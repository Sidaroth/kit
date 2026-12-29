<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue';
import { fieldStep, trailImpulse } from '@sidaroth/sim/physarum/lesson';
import LessonSplit from './LessonSplit.vue';
import SourceReader from './SourceReader.vue';

const initial = () => [trailImpulse(5), trailImpulse(11)];
const fields = shallowRef(initial());
const tick = ref(0);
const retention = ref(90);
const deposits = ref(false);
const deposit = computed(() => (deposits.value ? 9 : 0));
const steps = computed(() =>
    fields.value.map((field) =>
        fieldStep(field, retention.value / 100, deposit.value),
    ),
);
const selectedGrid = ref(0);
const cell = ref(12);
const size = computed(() => fields.value[selectedGrid.value].size);
const step = computed(() => steps.value[selectedGrid.value]);
const inputs = computed(() => step.value.neighbourhood(cell.value));
const sum = computed(() =>
    inputs.value.reduce((total, input) => total + input.amount, 0),
);
const panel = ref<'model' | 'sum' | 'decay'>('model');
const prediction = ref('');
function advance() {
    fields.value = steps.value.map((result) => result.next);
    tick.value++;
    prediction.value = '';
}
function reset() {
    tick.value = 0;
    fields.value = initial();
    prediction.value = '';
    selectedGrid.value = 0;
    cell.value = 12;
}
function select(grid: number, index: number) {
    selectedGrid.value = grid;
    cell.value = index;
}
function navigate(event: KeyboardEvent, grid: number, index: number) {
    const side = fields.value[grid].size;
    const delta: Record<string, number> = {
        ArrowLeft: -1,
        ArrowRight: 1,
        ArrowDown: side,
        ArrowUp: -side,
    };
    const offset = delta[event.key];
    if (!offset) return;
    event.preventDefault();
    const next = index + offset;
    if (
        next < 0 ||
        next >= side * side ||
        (Math.abs(offset) === 1 &&
            Math.floor(next / side) !== Math.floor(index / side))
    )
        return;
    const button = event.currentTarget as HTMLButtonElement;
    button.parentElement?.querySelectorAll('button')[next].focus();
    select(grid, next);
}
const format = (value: number) => Number(value.toPrecision(5));
const choices = ['Less', 'The same', 'More'];
const result = computed(() => {
    const difference = step.value.after - step.value.before;
    return Math.abs(difference) <=
        1e-12 * Math.max(step.value.before, step.value.after)
        ? 'The same'
        : difference < 0
          ? 'Less'
          : 'More';
});
</script>
<template>
    <h1>Where does a trail go?</h1>
    <p>
        Start with nine units in the centre of each field. As the bright spot
        fades, does the total amount of trail change?
    </p>
    <LessonSplit>
        <template #specimen>
            <section>
                <small>CLASSIC · CPU REFERENCE · TICK {{ tick }}</small>
                <div class="pair">
                    <div v-for="(field, g) in fields" :key="field.size">
                        <div
                            class="map"
                            :style="{
                                gridTemplateColumns:
                                    'repeat(' + field.size + ',1fr)',
                            }"
                            role="group"
                            :aria-label="
                                field.size + ' by ' + field.size + ' field'
                            "
                        >
                            <button
                                v-for="(value, i) in field.values"
                                :key="i"
                                :aria-label="
                                    'Cell ' +
                                    (i % field.size) +
                                    ', ' +
                                    Math.floor(i / field.size) +
                                    ' · ' +
                                    format(value)
                                "
                                :aria-pressed="g === selectedGrid && i === cell"
                                :tabindex="
                                    i ===
                                    (g === selectedGrid
                                        ? cell
                                        : Math.floor(field.values.length / 2))
                                        ? 0
                                        : -1
                                "
                                :class="{
                                    input:
                                        g === selectedGrid &&
                                        inputs.some((item) => item.cell === i),
                                }"
                                :style="{
                                    backgroundColor:
                                        'rgba(114,247,198,' +
                                        Math.min(1, Math.sqrt(value / 2)) +
                                        ')',
                                }"
                                @click="select(g, i)"
                                @keydown="navigate($event, g, i)"
                            ></button>
                        </div>
                        <small>{{ field.size }} × {{ field.size }}</small>
                        <div>Mass {{ format(steps[g].before) }}</div>
                    </div>
                </div>
                <p class="hint">
                    Select a cell or use arrow keys. Blue outlines show its nine
                    inputs, including wrapped edges. Both maps use the same
                    brightness scale, saturated at 2 units.
                </p>
                <div class="row">
                    <button class="primary" @click="advance">Step both</button>
                    <button @click="reset">Reset fields</button>
                </div>
                <label
                    >Retained per tick <output>{{ retention }}%</output
                    ><input
                        type="range"
                        min="0"
                        max="100"
                        v-model.number="retention"
                        @input="prediction = ''"
                /></label>
                <div class="row">
                    <button
                        :aria-pressed="retention === 100"
                        @click="
                            retention = retention === 100 ? 90 : 100;
                            prediction = '';
                        "
                    >
                        {{
                            retention === 100
                                ? 'Restore 10% decay'
                                : 'Disable decay'
                        }}
                    </button>
                    <label class="check"
                        ><input
                            type="checkbox"
                            v-model="deposits"
                            @change="prediction = ''"
                        />Add 9 at centre each tick</label
                    >
                </div>
                <p class="hint">
                    At 60 ticks per simulated second,
                    {{ format(100 * (1 - (retention / 100) ** 60)) }}% of the
                    original trail disappears in one second. Reset keeps your
                    settings.
                </p>
            </section>
        </template>
        <article>
            <div class="row">
                <button
                    :aria-pressed="panel === 'model'"
                    @click="panel = 'model'"
                >
                    Model
                </button>
                <button :aria-pressed="panel === 'sum'" @click="panel = 'sum'">
                    Sum inputs
                </button>
                <button
                    :aria-pressed="panel === 'decay'"
                    @click="panel = 'decay'"
                >
                    Apply retention
                </button>
            </div>
            <template v-if="panel === 'model'">
                <h2>Predict the next tick</h2>
                <p>
                    Will the field contain less, the same or more trail after
                    one step?
                </p>
                <div class="row">
                    <button
                        v-for="choice in choices"
                        :key="choice"
                        :aria-pressed="prediction === choice"
                        @click="prediction = choice"
                    >
                        {{ choice }}
                    </button>
                </div>
                <div role="status" v-if="prediction">
                    <p>
                        <strong>{{
                            prediction === result ? 'Correct.' : 'Try again.'
                        }}</strong>
                        {{ result }} trail overall. Each cell contributes one
                        ninth to nine outputs. Diffusion preserves the total,
                        then decay removes {{ 100 - retention }}%.
                    </p>
                    <div class="equation">
                        Next mass ≈ ({{ format(step.before) }} + {{ deposit }})
                        × {{ retention / 100 }} = {{ format(step.after) }}
                    </div>
                </div>
                <h3>
                    Cell ({{ cell % size }}, {{ Math.floor(cell / size) }}) ·
                    {{ size }} × {{ size }}
                </h3>
                <p>
                    Each input includes fresh deposits. The centre of this
                    square is the cell you selected.
                </p>
                <div class="matrix">
                    <span v-for="input in inputs" :key="input.cell">{{
                        format(input.amount)
                    }}</span>
                </div>
                <div class="equation">
                    Next cell ≈ {{ format(sum) }} / 9 × {{ retention / 100 }} =
                    {{ format(step.next.values[cell]) }}
                </div>
                <p>
                    Turn off decay and deposits, reset and step several times.
                    Both totals stay at nine. The smaller field fills sooner
                    because the same three-cell window spans more of it.
                </p>
            </template>
            <SourceReader v-else :key="panel" :stage="panel" field />
        </article>
    </LessonSplit>
</template>
<style scoped>
h1 {
    font-size: clamp(36px, 4vw, 56px);
    margin: 12px 0;
}
section {
    background: #101d1e;
    border: 1px solid var(--edge);
    border-radius: 10px;
    padding: 18px 4%;
    align-self: start;
    min-width: 0;
}
article {
    min-width: 0;
}
.pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin: 16px 0;
}
.map {
    display: grid;
    gap: 1px;
    background: #040a0e;
    margin-bottom: 8px;
}
.map button {
    aspect-ratio: 1;
    border-radius: 1px;
    padding: 0;
    min-width: 0;
    border: 1px solid #30555377;
}
.map .input {
    border-color: #7eaecb;
}
.map button:is(:hover, :focus-visible, [aria-pressed='true']) {
    outline: 2px solid #ffd59f;
    outline-offset: -2px;
}
.row,
.check {
    display: flex;
    gap: 8px;
    align-items: center;
    flex-wrap: wrap;
}
label {
    margin: 16px 0;
}
.check,
.check input {
    margin: 0;
    width: auto;
}
.equation {
    background: #040a0e;
    padding: 14px;
    color: var(--mint);
    border-left: 2px solid;
    font: 15px/1.7 monospace;
    margin: 16px 0;
}
.matrix span {
    font-size: clamp(11px, 1.2vw, 14px);
    overflow-wrap: anywhere;
}
@media (max-width: 850px) {
    section {
        width: 100%;
    }
}
@media (max-width: 520px) {
    .pair {
        grid-template-columns: 1fr 2fr;
        align-items: center;
    }
    .pair > div {
        font-size: 12px;
    }
}
</style>
