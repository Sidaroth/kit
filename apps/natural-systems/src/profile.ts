import { createPassTimer } from '@sidaroth/gpu';

export type Measurement = {
    cpuMs: number;
    ticks: number;
    gpuMs: (number | null)[] | null;
};
export function createProfiler(device: GPUDevice) {
    let timer: ReturnType<typeof createPassTimer> = null;
    let report: ((sample: Measurement) => void) | undefined;
    let revision = 0;
    let next = 0;
    function reset() {
        revision++;
        next = 0;
    }
    function observe(listener?: typeof report) {
        reset();
        report = listener;
        if (listener) timer ??= createPassTimer(device, 3);
        else {
            timer?.destroy();
            timer = null;
        }
    }
    function begin(ticks: number) {
        if (!report || !ticks) return;
        const start = performance.now();
        if (start < next || (timer && !timer.available)) return;
        next = start + 250;
        const token = revision;
        const active = timer;
        return {
            writes: active?.writes,
            resolve(encoder: GPUCommandEncoder) {
                const read = active?.encode(encoder);
                return async () => {
                    const cpuMs = performance.now() - start;
                    // Never wait for a GPU sample on the animation loop.
                    const gpuMs = read ? await read().catch(() => null) : null;
                    if (revision === token) report?.({ cpuMs, ticks, gpuMs });
                };
            },
        };
    }
    return { begin, reset, observe };
}
