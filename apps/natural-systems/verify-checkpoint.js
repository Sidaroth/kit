import { createPhysarum, defaults } from '@sidaroth/sim/physarum';

export async function verifyCheckpoint(device) {
    const model = await createPhysarum(device, {
        width: 31,
        height: 17,
        agentCount: 129,
        seed: 17,
        inspection: true,
    });
    function advance() {
        const encoder = device.createCommandEncoder();
        model.encodeTick(encoder);
        device.queue.submit([encoder.finish()]);
    }
    async function state() {
        const buffers = [model.agentBuffer, model.currentField(), model.counts];
        const staging = device.createBuffer({
            size: buffers.reduce((size, buffer) => size + buffer.size, 0),
            usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
        });
        const encoder = device.createCommandEncoder();
        let offset = 0;
        for (const buffer of buffers) {
            encoder.copyBufferToBuffer(buffer, 0, staging, offset, buffer.size);
            offset += buffer.size;
        }
        const read = model.encodeInspection(encoder, 42);
        device.queue.submit([encoder.finish()]);
        const { generation, ...trace } = await read();
        await staging.mapAsync(GPUMapMode.READ);
        const words = new Uint32Array(staging.getMappedRange()).slice();
        staging.destroy();
        return JSON.stringify([words, trace]);
    }
    try {
        advance();
        model.configure({ ...defaults, range: 4 });
        if ((await model.saveCheckpoint()) !== 1)
            throw new Error('Unexpected checkpoint tick');
        const expected = [];
        for (let i = 0; i < 3; i++) {
            advance();
            expected.push(await state());
        }
        for (let run = 0; run < 2; run++) {
            if (
                model.replayTick({ ...defaults, deposit: 0 }) !== 2 ||
                (await state()) === expected[0]
            )
                throw new Error('Replay ignored alternative settings');
            model.replayTick();
            for (const original of expected) {
                if ((await state()) !== original)
                    throw new Error('Replayed state or trace diverged');
                advance();
            }
        }
        if ((await model.saveCheckpoint()) !== 5 || model.replayTick() !== 6)
            throw new Error('Checkpoint replacement failed');
        model.reset();
        try {
            model.replayTick();
        } catch (error) {
            if (error.message.includes('Save a checkpoint')) return;
            throw error;
        }
        throw new Error('Reset retained checkpoint');
    } finally {
        model.destroy();
    }
}
