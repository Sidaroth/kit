import { createPhysarum, defaults } from '@sidaroth/sim/physarum';

// Small CPU reference for one simultaneous Classic step. Input positions are
// cell-centred so trig rounding cannot decide a boundary case.
function reference(field, width, height, settings, randomState) {
    const wrap = (value, size) => ((value % size) + size) % size;
    const read = (x, y) =>
        field[wrap(Math.floor(y), height) * width + wrap(Math.floor(x), width)];
    const offset = (angle, length) => [
        wrap(8.5 + length * Math.cos(angle), width),
        wrap(3.5 + length * Math.sin(angle), height),
    ];
    const samples = [-settings.sensorAngle, 0, settings.sensorAngle].map(
        (angle) => read(...offset(angle, settings.range)),
    );
    const [left, forward, right] = samples;
    const bit = (Math.imul(randomState, 1664525) + 1013904223) >>> 31;
    const tieBit = left === right && left > forward ? bit : null;
    let sign = 0;
    if (left > forward || right > forward)
        sign = right > left || tieBit === 1 ? 1 : -1;
    const heading = sign * settings.turn;
    const [x, y] = offset(heading, settings.stride);
    // Both agents start at the same point and use the same seed.
    let sum = 2 * settings.deposit;
    for (let row = -1; row <= 1; row++) {
        for (let column = -1; column <= 1; column++)
            sum += read(x + column, y + row);
    }
    return {
        x,
        y,
        heading,
        tieBit,
        samples,
        before: read(x, y),
        after: (sum / 9) * settings.retention,
    };
}

export async function verifyInspection(device) {
    const width = 9,
        height = 7;
    const model = await createPhysarum(device, {
        width,
        height,
        agentCount: 2,
        seed: 42,
        inspection: true,
    });
    const options = {
        ...defaults,
        range: 2,
        sensorAngle: Math.PI / 2,
        turn: Math.PI / 2,
        stride: 1,
    };
    function probe(selection) {
        const encoder = device.createCommandEncoder();
        const read = model.encodeInspection(encoder, selection);
        device.queue.submit([encoder.finish()]);
        return read();
    }
    try {
        for (const [left, forward, right, seed] of [
            [0, 0, 0, 1],
            [5, 5, 1, 1],
            [5, 1, 2, 1],
            [2, 1, 5, 1],
            [5, 1, 5, 1],
            [5, 1, 5, 1000],
        ]) {
            model.reset();
            model.configure(options);
            const field = new Float32Array(width * height);
            field[width + 8] = left;
            field[3 * width + 1] = forward;
            field[5 * width + 8] = right;
            const agents = new Float32Array([8.5, 3.5, 0, 0, 8.5, 3.5, 0, 0]);
            const bits = new Uint32Array(agents.buffer);
            bits[3] = bits[7] = seed;
            device.queue.writeBuffer(model.agentBuffer, 0, agents);
            device.queue.writeBuffer(model.currentField(), 0, field);
            const encoder = device.createCommandEncoder();
            model.encodeTick(encoder);
            device.queue.submit([encoder.finish()]);
            model.configure({ ...options, range: 4 });

            const expected = reference(field, width, height, options, seed);
            const trace = await probe(1);
            if (
                trace.tick !== 1 ||
                trace.id !== 1 ||
                trace.count !== 2 ||
                trace.tieBit !== expected.tieBit ||
                trace.settings.range !== 2 ||
                trace.sensors.some((s, i) => s.value !== expected.samples[i]) ||
                trace.sensors[1].column !== 1 ||
                trace.stencil[4].count !== 2
            ) {
                throw new Error(
                    'Incorrect inspection metadata: ' + JSON.stringify(trace),
                );
            }
            for (const key of ['x', 'y', 'heading', 'before', 'after']) {
                if (!(Math.abs(expected[key] - trace[key]) < 1e-5))
                    throw new Error('Mismatch: ' + key);
            }
            const nearest = await probe({
                x: expected.x,
                y: expected.y,
                radius: 0.1,
            });
            if (nearest?.id !== 0)
                throw new Error('Nearest tie did not choose lowest ID');
            if (await probe({ x: 4, y: 0, radius: 0.1 }))
                throw new Error('Miss selected an agent');
        }
        const stale = probe(0);
        model.reset();
        if ((await stale) !== null) throw new Error('Stale generation escaped');
    } finally {
        model.destroy();
    }
}
