import { createPhysarum, defaults } from '@sidaroth/sim/physarum';

// Development only. A constant input makes every missing write detectable.
// Place one deposit at the final cell to exercise both wrap seams.
export async function verifyGrid(device) {
    const width = 3840,
        height = 2160;
    const world = { width: 1280, height: 720 };
    const model = await createPhysarum(device, {
        width,
        height,
        world,
        seed: 42,
        agentCount: 1,
        inspection: true,
    });
    const bytes = width * height * 4;
    const staging = device.createBuffer({
        size: bytes,
        usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
    });
    try {
        model.configure({
            ...defaults,
            range: 1,
            stride: 1.5,
            deposit: 9,
            retention: 0.5,
        });
        device.queue.writeBuffer(
            model.currentField(),
            0,
            new Float32Array(width * height).fill(1),
        );
        device.queue.writeBuffer(
            model.agentBuffer,
            0,
            new Float32Array([1278.375, 719.875, 0, 0]),
        );
        const encoder = device.createCommandEncoder();
        model.encodeTick(encoder);
        encoder.copyBufferToBuffer(model.currentField(), 0, staging, 0, bytes);
        const read = model.encodeInspection(encoder, 0);
        device.queue.submit([encoder.finish()]);
        const sample = await read();
        if (
            sample.x !== 1279.875 ||
            sample.y !== 719.875 ||
            sample.count !== 1 ||
            sample.stencil[4].x !== width - 1 ||
            sample.stencil[4].y !== height - 1 ||
            sample.sensors[1].column !== 3838 ||
            sample.sensors[1].row !== 2159
        )
            throw new Error('World-space movement or UHD lookup failed');
        await staging.mapAsync(GPUMapMode.READ);
        const field = new Float32Array(staging.getMappedRange());
        for (let y = 0; y < height; y++)
            for (let x = 0; x < width; x++) {
                const adjacent =
                    (x === 0 || x >= width - 2) && (y === 0 || y >= height - 2);
                if (field[y * width + x] !== (adjacent ? 1 : 0.5))
                    throw new Error('Incorrect UHD field at ' + x + ', ' + y);
            }
        console.info('Verified ' + field.length + ' UHD cells');
    } finally {
        staging.destroy();
        model.destroy();
    }
}
