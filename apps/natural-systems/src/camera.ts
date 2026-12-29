import type { Selection } from '@sidaroth/sim/physarum';
import { computed, onMounted, onUnmounted, ref, type Ref } from 'vue';
import { cameraRect, clamp, fitViewport, zoomAt } from '@sidaroth/math';

// Classic uses one world unit per cell. Only the renderer sees output pixels.
export const world = { width: 1280, height: 720 };
export const gridSize = { width: 1280, height: 720 };
export const cellSize = world.width / gridSize.width;

export function useCamera(
    canvas: Ref<HTMLCanvasElement | undefined>,
    pick: (hit: Exclude<Selection, number>) => void,
) {
    const camera = ref(cameraRect(world, 1));
    const outputMode = ref(0);
    const smooth = ref(false);
    const viewport = ref({ ...world });
    const ratio = ref(window.devicePixelRatio);
    const fit = computed(() => fitViewport(camera.value, viewport.value));
    const overlayStyle = computed(() => ({
        width: camera.value.width * fit.value.scale + 'px',
        height: camera.value.height * fit.value.scale + 'px',
        left: fit.value.left + 'px',
        top: fit.value.top + 'px',
    }));
    // Integer multiples of 16:9 preserve the same fit in the canvas and SVG.
    const output = computed(() => {
        const fittedWidth = fit.value.scale * camera.value.width;
        const units =
            outputMode.value ||
            clamp(Math.round((fittedWidth * ratio.value) / 16), 1, 240);
        return { width: units * 16, height: units * 9 };
    });
    const view = computed(() => ({
        camera: camera.value,
        output: output.value,
        pixelsPerUnit: fit.value.scale,
        smooth: smooth.value,
    }));
    function measure() {
        const rect = canvas.value?.getBoundingClientRect();
        if (rect?.width && rect.height)
            viewport.value = { width: rect.width, height: rect.height };
        ratio.value = window.devicePixelRatio;
    }
    const observer = new ResizeObserver(measure);
    onMounted(() => {
        observer.observe(canvas.value!);
        window.addEventListener('resize', measure);
        measure();
    });
    onUnmounted(() => {
        observer.disconnect();
        window.removeEventListener('resize', measure);
    });
    function under(event: Pick<MouseEvent, 'clientX' | 'clientY'>) {
        const rect = canvas.value!.getBoundingClientRect();
        return fit.value.toWorld(
            event.clientX - rect.left,
            event.clientY - rect.top,
        );
    }
    function zoom(factor: number, anchor?: { x: number; y: number }) {
        const c = camera.value;
        camera.value = zoomAt(
            world,
            c,
            clamp(c.zoom * factor, 1, 16),
            anchor ?? { x: c.x + c.width / 2, y: c.y + c.height / 2 },
        );
    }
    function reset() {
        camera.value = cameraRect(world, 1);
    }
    let pointer: { clientX: number; clientY: number } | undefined;
    function wheel(event: WheelEvent) {
        // Chromium rounds wheel coordinates to CSS pixels. Keep the fractional
        // pointer anchor when both events refer to the same screen pixel.
        const anchor = under(
            pointer &&
                Math.abs(event.clientX - pointer.clientX) < 1 &&
                Math.abs(event.clientY - pointer.clientY) < 1
                ? pointer
                : event,
        );
        if (!anchor || event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        zoom(
            Math.exp(-event.deltaY * (event.deltaMode === 0 ? 0.002 : 0.08)),
            anchor,
        );
    }
    const dragging = ref(false);
    let start:
        | {
              id: number;
              x: number;
              y: number;
              camera: ReturnType<typeof cameraRect>;
          }
        | undefined;
    function down(event: PointerEvent) {
        if (!event.isPrimary || event.button !== 0 || !under(event)) return;
        canvas.value!.setPointerCapture(event.pointerId);
        start = {
            id: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            camera: camera.value,
        };
        dragging.value = false;
    }
    function move(event: PointerEvent) {
        if (event.isPrimary && event.pointerType === 'mouse')
            pointer = { clientX: event.clientX, clientY: event.clientY };
        if (start?.id !== event.pointerId) return;
        const dx = event.clientX - start.x,
            dy = event.clientY - start.y;
        if (!dragging.value && Math.hypot(dx, dy) < 4) return;
        dragging.value = true;
        const c = start.camera;
        camera.value = cameraRect(world, c.zoom, {
            x: c.x - dx / fit.value.scale,
            y: c.y - dy / fit.value.scale,
        });
    }
    function end(event: PointerEvent) {
        if (start?.id !== event.pointerId) return;
        if (event.type === 'pointerup') {
            move(event);
            const point = under(event);
            if (!dragging.value && point)
                pick({
                    x: point.x / cellSize,
                    y: point.y / cellSize,
                    radius: 16 / (fit.value.scale * cellSize),
                    bounds: {
                        left: camera.value.x / cellSize,
                        top: camera.value.y / cellSize,
                        right: (camera.value.x + camera.value.width) / cellSize,
                        bottom:
                            (camera.value.y + camera.value.height) / cellSize,
                    },
                });
        }
        start = undefined;
        dragging.value = false;
    }
    function keys(event: KeyboardEvent) {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        const c = camera.value;
        const dx =
            Number(event.key === 'ArrowRight') -
            Number(event.key === 'ArrowLeft');
        const dy =
            Number(event.key === 'ArrowDown') - Number(event.key === 'ArrowUp');
        if (dx || dy)
            camera.value = cameraRect(world, c.zoom, {
                x: c.x + (dx * c.width) / 10,
                y: c.y + (dy * c.height) / 10,
            });
        else if (event.key === '+' || event.key === '=') zoom(2);
        else if (event.key === '-') zoom(0.5);
        else if (event.key === '0') reset();
        else return;
        event.preventDefault();
    }
    return {
        camera,
        view,
        overlayStyle,
        outputMode,
        smooth,
        dragging,
        zoom,
        reset,
        wheel,
        down,
        move,
        end,
        keys,
    };
}
export type CameraView = ReturnType<typeof useCamera>['view']['value'];
