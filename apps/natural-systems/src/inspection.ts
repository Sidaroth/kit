import { ref, shallowRef } from 'vue';
import type { Selection } from '@sidaroth/sim/physarum';
import { width, height, type startLab } from './lab';

type Lab = Awaited<ReturnType<typeof startLab>>;
export type Sample = NonNullable<Awaited<ReturnType<Lab['inspect']>>>;

export function pointerSelection(event: MouseEvent, element: HTMLElement) {
    const rect = element.getBoundingClientRect();
    const scale = Math.min(rect.width / width, rect.height / height);
    const x = (event.clientX - rect.left - rect.width / 2) / scale + width / 2;
    const y = (event.clientY - rect.top - rect.height / 2) / scale + height / 2;
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    return { x, y, radius: 16 / scale };
}

export function useInspection(
    getLab: () => Lab | undefined,
    fail: (message: string) => void,
) {
    const selected = ref<number | null>(null);
    const trace = shallowRef<Sample | null>(null);
    const pending = ref(false);
    const notice = ref('');
    const history = ref<string[]>([]);
    let revision = 0;
    let queued: Selection | undefined;
    let lastSample = -Infinity;

    // At most one mapped slot and one replacement request. Pause and Step always
    // queue a final read, even if a live sample from an earlier tick is in flight.
    async function request(selection: Selection) {
        const lab = getLab();
        if (!lab) return;
        if (pending.value) {
            queued = selection;
            return;
        }
        const token = revision;
        pending.value = true;
        try {
            const result = await lab.inspect(selection);
            if (token !== revision) return;
            if (!result) {
                notice.value =
                    'No agent within 16 pixels. Try a brighter trail or enter an ID.';
                return;
            }
            selected.value = result.id;
            if (trace.value?.tick !== result.tick) {
                history.value = [...history.value.slice(-9), result.decision];
            }
            trace.value = result;
        } catch (error) {
            if (token === revision) fail(String(error));
        } finally {
            pending.value = false;
            const next = queued;
            queued = undefined;
            if (next !== undefined) void request(next);
        }
    }

    function select(selection: Selection | null) {
        revision++;
        queued = undefined;
        trace.value = null;
        history.value = [];
        notice.value = '';
        selected.value = typeof selection === 'number' ? selection : null;
        if (selection !== null) void request(selection);
    }

    function refresh(force = false) {
        const now = performance.now();
        if (
            selected.value === null ||
            (!force && (pending.value || now - lastSample < 100))
        )
            return;
        lastSample = now;
        void request(selected.value);
    }

    return { trace, pending, history, selected, notice, select, refresh };
}
