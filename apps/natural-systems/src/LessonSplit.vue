<script setup lang="ts">
import { ref } from 'vue';
const split = ref(46);
const workspace = ref<HTMLElement>();
function resize(value: number) {
    split.value = Math.round(Math.min(62, Math.max(34, value)));
}
function drag(event: PointerEvent) {
    const bar = event.currentTarget as HTMLElement;
    if (!bar.hasPointerCapture(event.pointerId)) return;
    const rect = workspace.value!.getBoundingClientRect();
    resize((100 * (event.clientX - rect.left)) / rect.width);
}
</script>
<template>
    <div ref="workspace" class="split" :style="{ '--split': split + '%' }">
        <slot name="specimen" />
        <div
            class="divider"
            role="separator"
            aria-label="Resize specimen"
            aria-orientation="vertical"
            tabindex="0"
            aria-valuemin="34"
            aria-valuemax="62"
            :aria-valuenow="split"
            @keydown.left.prevent="resize(split - 2)"
            @keydown.right.prevent="resize(split + 2)"
            @pointerdown="
                ($event.currentTarget as HTMLElement).setPointerCapture(
                    $event.pointerId,
                )
            "
            @pointermove="drag"
        ></div>
        <slot />
    </div>
</template>
<style scoped>
.split {
    display: grid;
    grid-template-columns: var(--split) 34px minmax(0, 1fr);
    margin-top: 22px;
}
.divider {
    cursor: col-resize;
    touch-action: none;
    display: grid;
    place-items: center;
}
.divider::before {
    content: '';
    height: 60px;
    width: 4px;
    border-inline: 1px solid #638580;
}
@media (max-width: 850px) {
    .split {
        display: flex;
        flex-direction: column;
        gap: 24px;
    }
    .divider {
        display: none;
    }
}
</style>
