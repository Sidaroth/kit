import { createPhysarum } from '@sidaroth/sim/physarum';
import { referenceTick, specimen } from '@sidaroth/sim/physarum/lesson';

export async function verifyInspection(device) {
    const { width, height, settings: options } = specimen();
    const model = await createPhysarum(device, {
        width,
        height,
        agentCount: 2,
        seed: 42,
        inspection: true,
    });
    function probe(selection) {
        const encoder = device.createCommandEncoder();
        const read = model.encodeInspection(encoder, selection);
        device.queue.submit([encoder.finish()]);
        return read();
    }
    try {
        for (const [left, forward, right, seed, range = 2] of [
            [0, 0, 0, 1],
            [5, 5, 1, 1],
            [5, 1, 2, 1],
            [2, 1, 5, 1, 1],
            [2, 1, 5, 1],
            [2, 1, 5, 1, 3],
            [5, 1, 5, 1],
            [5, 1, 5, 1000],
        ]) {
            model.reset();
            const input = specimen(range, [left, forward, right], seed);
            model.configure(input.settings);
            const { field, startX, startY } = input;
            const agents = new Float32Array([
                startX,
                startY,
                0,
                0,
                startX,
                startY,
                0,
                0,
            ]);
            const bits = new Uint32Array(agents.buffer);
            bits[3] = bits[7] = seed;
            device.queue.writeBuffer(model.agentBuffer, 0, agents);
            device.queue.writeBuffer(model.currentField(), 0, field);
            const encoder = device.createCommandEncoder();
            model.encodeTick(encoder);
            device.queue.submit([encoder.finish()]);
            model.configure({ ...options, range: 4 });

            const expected = referenceTick(input);
            const trace = await probe(1);
            if (
                trace.tick !== 1 ||
                trace.id !== 1 ||
                trace.count !== 2 ||
                trace.tieBit !== expected.tieBit ||
                trace.settings.range !== range ||
                trace.decision !== expected.decision ||
                trace.sensors.some(
                    (s, i) =>
                        s.value !== expected.sensors[i].value ||
                        s.column !== expected.sensors[i].column ||
                        s.row !== expected.sensors[i].row,
                ) ||
                trace.sensors[1].column !== range - 1 ||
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
            if (
                await probe({
                    x: expected.x,
                    y: expected.y,
                    radius: 1,
                    bounds: {
                        left: 0,
                        top: 0,
                        right: expected.x - 0.1,
                        bottom: height,
                    },
                })
            )
                throw new Error('Off-camera agent won a hit');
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
