<script setup lang="ts">
import { computed, ref } from 'vue';
import { diffusionGrid } from '@sidaroth/sim/physarum/lesson';
import LessonSplit from './LessonSplit.vue';
import SourceReader from './SourceReader.vue';

const width = ref(13);
const height = ref(11);
const grid = computed(() => diffusionGrid(width.value, height.value));
const count = computed(() => grid.value.columns * grid.value.rows);
const cells = computed(() =>
    Array.from({ length: count.value }, (_, i) =>
        grid.value.invocation(
            i % grid.value.columns,
            Math.floor(i / grid.value.columns),
        ),
    ),
);
const selection = ref(10 * 16 + 12);
const lane = computed(() => cells.value[selection.value]);
const panel = ref<'model' | 'grid' | 'guard' | 'decay'>('model');
const answer = ref<boolean>();
function choose(i: number) {
    selection.value = i;
    answer.value = undefined;
}
function move(event: KeyboardEvent) {
    const steps: Record<string, number> = {
        ArrowRight: 1,
        ArrowLeft: -1,
        ArrowDown: grid.value.columns,
        ArrowUp: -grid.value.columns,
    };
    const delta = steps[event.key];
    if (!delta) return;
    event.preventDefault();
    const next = selection.value + delta;
    if (
        !cells.value[next] ||
        (Math.abs(delta) === 1 && cells.value[next].y !== lane.value.y)
    )
        return;
    choose(next);
    const field = event.currentTarget as HTMLElement;
    field.querySelectorAll('button')[next].focus();
}
</script>
<template>
    <h1>From a pixel to an invocation</h1>
    <p>
        In the lab, one canvas pixel displays one trail cell. The diffusion
        shader computes that cell before the display shader colours it. Which
        invocations actually write a value?
    </p>
    <LessonSplit>
        <template #specimen>
            <section>
                <small
                    >{{ grid.groupsX }} × {{ grid.groupsY }} GROUPS ·
                    {{ grid.size }} × {{ grid.size }} INVOCATIONS EACH</small
                >
                <div
                    class="field"
                    role="group"
                    aria-label="Dispatch map. Use arrow keys to select an invocation."
                    @keydown="move"
                >
                    <button
                        v-for="(cell, i) in cells"
                        :key="i"
                        :class="{ spare: cell.index === null }"
                        :style="{
                            '--group': [
                                '#256158',
                                '#5d4275',
                                '#355b7d',
                                '#825837',
                            ][cell.groupY * grid.groupsX + cell.groupX],
                        }"
                        :tabindex="selection === i ? 0 : -1"
                        :aria-pressed="selection === i"
                        :aria-label="'Invocation ' + cell.x + ', ' + cell.y"
                        @click="choose(i)"
                    >
                        {{ i === selection ? '＋' : '' }}
                    </button>
                </div>
                <p class="hint">
                    Each colour marks a workgroup. Stripes lie outside the
                    field. Click a square or use the arrow keys.
                </p>
                <label
                    >Field width <output>{{ width }} cells</output
                    ><input
                        type="range"
                        min="9"
                        max="16"
                        v-model.number="width"
                        @input="answer = undefined"
                /></label>
                <label
                    >Field height <output>{{ height }} cells</output
                    ><input
                        type="range"
                        min="9"
                        max="16"
                        v-model.number="height"
                        @input="answer = undefined"
                /></label>
                <button
                    @click="
                        width = 13;
                        height = 11;
                        choose(172);
                    "
                >
                    Reset example
                </button>
            </section>
        </template>
        <article>
            <div class="tabs">
                <button
                    :aria-pressed="panel === 'model'"
                    @click="panel = 'model'"
                >
                    Model
                </button>
                <button
                    :aria-pressed="panel === 'grid'"
                    @click="panel = 'grid'"
                >
                    Dispatch
                </button>
                <button
                    :aria-pressed="panel === 'guard'"
                    @click="panel = 'guard'"
                >
                    Bounds check
                </button>
                <button
                    :aria-pressed="panel === 'decay'"
                    @click="panel = 'decay'"
                >
                    Write
                </button>
            </div>
            <h2>Invocation ({{ lane.x }}, {{ lane.y }})</h2>
            <div class="equation">
                group × size + local = global ID<br />({{ lane.groupX }},
                {{ lane.groupY }}) × {{ grid.size }} + ({{ lane.localX }},
                {{ lane.localY }}) = ({{ lane.x }}, {{ lane.y }})
            </div>
            <template v-if="panel === 'model'">
                <p>
                    Coordinates start at zero. Will this invocation write to the
                    {{ width }} × {{ height }} field?
                </p>
                <div class="tabs">
                    <button
                        :aria-pressed="answer === true"
                        @click="answer = true"
                    >
                        Write a cell
                    </button>
                    <button
                        :aria-pressed="answer === false"
                        @click="answer = false"
                    >
                        Return early
                    </button>
                </div>
                <div role="status" v-if="answer !== undefined">
                    <p>
                        <strong>{{
                            answer === (lane.index !== null)
                                ? 'Correct.'
                                : 'Try again.'
                        }}</strong>
                        <template v-if="lane.index === null">
                            {{
                                lane.x >= width
                                    ? 'x = ' +
                                      lane.x +
                                      ' is outside columns 0–' +
                                      (width - 1)
                                    : 'y = ' +
                                      lane.y +
                                      ' is outside rows 0–' +
                                      (height - 1)
                            }}. The shader returns before accessing the
                            buffers.</template
                        >
                        <template v-else>
                            Both coordinates fit. Each row spans
                            {{ width }} cells, even though the dispatch is
                            {{ grid.columns }} invocations wide.</template
                        >
                    </p>
                    <div v-if="lane.index !== null" class="equation">
                        index = y × width + x<br />{{ lane.y }} × {{ width }} +
                        {{ lane.x }} = {{ lane.index }}<br />Byte offset =
                        {{ lane.index }} × 4 = {{ lane.index * 4 }} (f32)
                    </div>
                </div>
                <h3>Why launch extra work?</h3>
                <p>
                    TypeScript requests whole workgroups. Round {{ width }} /
                    {{ grid.size }} and {{ height }} / {{ grid.size }} up
                    separately to cover the last column and row. WGSL runs one
                    copy of <code>diffuse</code> per invocation.
                </p>
                <div class="equation">
                    {{ count }} launched − {{ width * height }} cells =
                    {{ count - width * height }} early returns
                </div>
                <p>
                    Try moving one square right from (12, 10) on the original
                    field. Then increase the width to 14. What changes if the
                    global ID stays the same?
                </p>
            </template>
            <SourceReader v-else :key="panel" :stage="panel" />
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
    padding: 18px 5%;
    align-self: start;
    min-width: 0;
}
.field {
    display: grid;
    grid-template-columns: repeat(16, 1fr);
    gap: 2px;
    max-width: 460px;
    margin: 16px auto;
}
.field button {
    background: var(--group);
    border: 0;
    border-radius: 2px;
    padding: 0;
    aspect-ratio: 1;
    min-width: 0;
    font: bold 12px/1 monospace;
}
.field .spare {
    background: repeating-linear-gradient(
        135deg,
        var(--group) 0 2px,
        #071312 2px 5px
    );
}
.field button:is(:hover, :focus-visible, [aria-pressed='true']) {
    outline: 2px solid white;
    color: white;
    z-index: 1;
}
.tabs {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
}
article {
    min-width: 0;
}
.equation {
    background: #040a0e;
    padding: 14px;
    color: var(--mint);
    border-left: 2px solid;
    font: 15px/1.7 monospace;
    margin: 16px 0;
}
label {
    margin: 12px 0;
}
@media (max-width: 850px) {
    section {
        width: 100%;
    }
}
</style>
