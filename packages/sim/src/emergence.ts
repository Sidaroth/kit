import { createPhysarum, defaults } from './index.js';

export const experiment = {
    width: 320,
    height: 180,
    agentCount: 4800,
    seed: 42,
    warmup: 8,
    start: 'scatter',
} as const;

// Use raw concentrations. A display curve or clipped highlight would bias the result.
export function trailStats(field: Float32Array) {
    if (!field.length || field.length % 10)
        throw new RangeError('Expected ten equal groups of cells.');
    const sorted = field.toSorted();
    let mass = 0;
    let top = 0;
    for (let i = 0; i < sorted.length; i++) {
        const value = sorted[i];
        if (!Number.isFinite(value) || value < 0)
            throw new RangeError('Invalid trail concentration.');
        mass += value;
        if (i >= (sorted.length * 9) / 10) top += value;
    }
    return { mass, top, share: mass ? top / mass : 0 };
}

// A small, isolated solver. Only the two endpoints cross back to the CPU.
export async function compareSteering(
    device: GPUDevice,
    ticks: number,
    turn: number,
) {
    if (
        !Number.isInteger(ticks) ||
        ticks < 1 ||
        ticks > 192 ||
        !Number.isFinite(turn) ||
        turn < 0 ||
        turn > Math.PI / 2
    )
        throw new RangeError('Invalid comparison settings.');
    const model = await createPhysarum(device, experiment);
    const bytes = experiment.width * experiment.height * 4;
    const staging = device.createBuffer({
        label: 'Lesson endpoint',
        size: bytes,
        usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
    });
    function advance(count: number) {
        const encoder = device.createCommandEncoder();
        for (let i = 0; i < count; i++) model.encodeTick(encoder);
        device.queue.submit([encoder.finish()]);
    }
    async function run(angle: number) {
        // replayTick includes the first update. Wait for this branch before changing uniforms.
        const first = model.replayTick({ ...defaults, turn: angle });
        if (ticks > 1) advance(ticks - 1);
        const encoder = device.createCommandEncoder();
        encoder.copyBufferToBuffer(model.currentField(), 0, staging, 0, bytes);
        device.queue.submit([encoder.finish()]);
        await staging.mapAsync(GPUMapMode.READ);
        const field = new Float32Array(staging.getMappedRange()).slice();
        staging.unmap();
        return { field, tick: first + ticks - 1, ...trailStats(field) };
    }
    try {
        // Seed a faint shared trail without steering either population.
        model.configure({ ...defaults, turn: 0 });
        advance(experiment.warmup);
        await model.saveCheckpoint();
        return [await run(0), await run(turn)] as const;
    } finally {
        staging.destroy();
        model.destroy();
    }
}
