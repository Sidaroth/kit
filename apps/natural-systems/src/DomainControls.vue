<script setup lang="ts">
import { computed, ref } from 'vue';
import { classicDomain, type Domain } from '@sidaroth/sim/physarum';

const props = defineProps<{
    active: Domain;
    busy: boolean;
    disabled: boolean;
    error: string;
}>();
const emit = defineEmits<{ apply: [domain: Domain] }>();
const worldWidth = ref(props.active.world.width);
const gridWidth = ref(props.active.grid.width);
const widths = [640, 1280, 1920, 2560, 3840];
// All presets match the camera aspect. Compute and output are separate choices.
const extent = (width: number) => ({ width, height: (width * 9) / 16 });
const next = computed(() =>
    classicDomain(extent(gridWidth.value), extent(worldWidth.value)),
);
const changed = computed(
    () =>
        worldWidth.value !== props.active.world.width ||
        gridWidth.value !== props.active.grid.width,
);
</script>
<template>
    <section class="domain">
        <small>WORLD &amp; GRID</small>
        <label
            >World size · units
            <select v-model.number="worldWidth" :disabled="busy">
                <option v-for="w in [...widths, 7680]" :key="w" :value="w">
                    {{ w }} × {{ extent(w).height }}
                </option>
            </select></label
        >
        <label
            >Simulation grid · cells
            <select v-model.number="gridWidth" :disabled="busy">
                <option v-for="w in widths" :key="w" :value="w">
                    {{ w }} × {{ extent(w).height
                    }}{{ w === 3840 ? ' · 4K UHD' : '' }}
                </option>
            </select></label
        >
        <p class="hint">
            {{ changed ? 'Proposed' : 'Active' }} ·
            {{ next.cells.toLocaleString('en-US') }} cells<br />
            {{ Number(next.cellSize.toPrecision(5)) }} world units per cell ·
            {{ (next.fieldBytes / 1048576).toFixed(1) }} MiB for trails and
            counts
        </p>
        <p v-if="changed" class="hint">
            Applying restarts from seed 42 and fits the camera. Output stays
            unchanged. The current grid remains allocated until the new one is
            ready.
        </p>
        <button
            :disabled="disabled || busy || !changed"
            @click="emit('apply', next)"
        >
            {{ busy ? 'Preparing grid…' : 'Apply and restart' }}
        </button>
        <p role="alert" v-if="error">{{ error }}</p>
    </section>
</template>
<style scoped>
.domain {
    margin-top: 22px;
    padding-top: 16px;
    border-top: 1px solid var(--edge);
}
label {
    margin: 12px 0;
}
select {
    display: block;
    width: 100%;
    margin-top: 5px;
}
.domain button {
    margin-top: 0;
}
[role='alert'] {
    color: #ffb775;
}
</style>
