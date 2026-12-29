<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { shaderSource } from '@sidaroth/sim/physarum';
import {
    anchors,
    host,
    reference,
    fieldSource,
} from '@sidaroth/sim/physarum/lesson';

const props = defineProps<{
    field?: boolean;
    stage:
        | 'sense'
        | 'turn'
        | 'move'
        | 'deposit'
        | 'diffuse'
        | 'decay'
        | 'guard'
        | 'grid'
        | 'sum';
}>();
const files = {
    move: { name: 'move.wgsl', source: shaderSource.move },
    diffuse: { name: 'diffuse.wgsl', source: shaderSource.diffuse },
    inspect: { name: 'inspect.wgsl', source: shaderSource.inspect },
    host: { name: 'index.ts', source: host },
    reference: props.field
        ? { name: 'field.ts', source: fieldSource }
        : { name: 'reference.ts', source: reference },
};
const kernel = computed(() =>
    ['diffuse', 'decay', 'guard', 'grid', 'sum'].includes(props.stage)
        ? 'diffuse'
        : 'move',
);
const selected = ref<keyof typeof files>(
    props.stage === 'grid' ? 'host' : kernel.value,
);
watch(kernel, (name) => {
    selected.value = name;
});
const file = computed(() => files[selected.value]);
const target = computed(() => {
    switch (selected.value) {
        case 'host':
            if (props.stage === 'grid' || props.stage === 'guard')
                return anchors.grid;
            return props.stage === 'sense'
                ? anchors.configure
                : anchors.dispatch;
        case 'inspect':
            return anchors.inspect;
        case 'reference':
            return props.field ? anchors.fieldSource : anchors.reference;
        case 'move':
            return kernel.value === 'move'
                ? anchors[props.stage]
                : anchors.sense;
        case 'diffuse':
            if (props.stage === 'sum') return anchors.sum;
            if (props.stage === 'guard') return anchors.guard;
            return props.stage === 'decay' ? anchors.decay : anchors.diffuse;
    }
});
const pane = ref<HTMLElement>();
const feedback = ref('');
watch(
    [target, selected, pane],
    () => {
        feedback.value = '';
        const code = pane.value;
        if (!code) return;
        const line = code.querySelector<HTMLElement>('.active');
        code.scrollTop = (line?.offsetTop ?? 0) - 72;
        code.scrollLeft = 0;
    },
    { flush: 'post' },
);
async function copy() {
    try {
        await navigator.clipboard.writeText(file.value.source);
        feedback.value = 'Copied';
    } catch {
        feedback.value = 'Select the text to copy manually.';
    }
}
</script>
<template>
    <nav aria-label="Source files">
        <button
            v-for="(entry, key) in files"
            :key="key"
            :aria-pressed="selected === key"
            @click="selected = key"
        >
            {{ entry.name }}
        </button>
    </nav>
    <p v-if="selected === 'host'">
        Kit writes the settings into uniform buffers. In encodeTick it clears
        counts, dispatches movement and diffusion in order, then swaps the
        fields.
    </p>
    <p v-else-if="selected === 'reference' && field">
        The CPU example keeps a copy of the old field while it computes the next
        one. It uses double precision so you can compare sums over many ticks.
    </p>
    <p v-else-if="selected === 'reference'">
        This TypeScript runs the two-agent example on the CPU. The GPU runs WGSL
        in parallel across the population.
    </p>
    <p v-else-if="selected === 'inspect'">
        One group of 128 lanes finds the nearest agent or reads a pinned ID. It
        gathers the saved samples and nine cells after movement and diffusion.
    </p>
    <p v-else-if="selected === 'move'">
        Each invocation of moveAgent owns one agent. The x component of its
        global ID selects the agent. The bounds check skips spare lanes in the
        last group of 128.
    </p>
    <p v-else>
        Each invocation of diffuse writes one cell. Separate input and output
        fields keep neighbouring reads consistent across all 8 × 8 workgroups.
    </p>
    <div class="file">
        <small>packages/sim/src/{{ file.name }} · L{{ target }}</small>
        <button @click="copy">Copy file</button>
    </div>
    <span role="status">{{ feedback }}</span>
    <pre
        ref="pane"
        tabindex="0"
        :aria-label="file.name"
    ><code><span v-for="(line,index) in file.source.split('\n')" :key="index" :class="{active:index+1===target}" :data-line="index+1">{{line}}{{'\n'}}</span></code></pre>
</template>
<style scoped>
.file {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
}
pre {
    position: relative;
    max-height: 52vh;
    line-height: 1.65;
    padding: 10px 0;
    color: #d4e2de;
}
code {
    display: block;
    width: max-content;
    min-width: 100%;
}
code span {
    display: block;
    padding-right: 20px;
}
code span::before {
    content: attr(data-line);
    display: inline-block;
    width: 4ch;
    text-align: right;
    margin-right: 2ch;
    color: #809799;
    user-select: none;
}
.active {
    background: #23443d;
    color: #baffeb;
    box-shadow: inset 3px 0 var(--mint);
}
</style>
