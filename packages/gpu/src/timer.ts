// Only one readback may be in flight. Skip busy samples rather than waiting
// on the GPU or growing a queue of staging buffers.
export function createPassTimer(device: GPUDevice, passes: number) {
    if (!Number.isInteger(passes) || passes < 1 || passes > 4096)
        throw new RangeError('Invalid pass count');
    if (!device.features.has('timestamp-query')) return null;
    const count = 2 * passes;
    const bytes = count * BigUint64Array.BYTES_PER_ELEMENT;
    const querySet = device.createQuerySet({
        label: 'Pass timestamps',
        type: 'timestamp',
        count,
    });
    const resolve = device.createBuffer({
        label: 'Resolved timestamps',
        size: bytes,
        usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC,
    });
    const staging = device.createBuffer({
        label: 'Timestamp readback',
        size: bytes,
        usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    });
    const writes = Array.from({ length: passes }, (_, i) => ({
        querySet,
        beginningOfPassWriteIndex: i * 2,
        endOfPassWriteIndex: i * 2 + 1,
    }));
    let busy = false;
    let disposed = false;
    return {
        get available() {
            return !busy && !disposed;
        },
        writes,
        // Record after the last timed pass. Invoke the returned reader after submission.
        encode(encoder: GPUCommandEncoder) {
            if (busy || disposed) throw new Error('Timer unavailable');
            encoder.resolveQuerySet(querySet, 0, count, resolve, 0);
            encoder.copyBufferToBuffer(resolve, 0, staging, 0, bytes);
            busy = true;
            let started = false;
            return async () => {
                if (started || disposed)
                    throw new Error('Invalid timestamp read');
                started = true;
                try {
                    await staging.mapAsync(GPUMapMode.READ);
                    const times = new BigUint64Array(staging.getMappedRange());
                    // Subtract before conversion to retain precision for large GPU clocks.
                    return writes.map((_, i) => {
                        const delta = times[i * 2 + 1] - times[i * 2];
                        return delta < 0n ? null : Number(delta) / 1_000_000;
                    });
                } finally {
                    if (!disposed) staging.unmap();
                    busy = false;
                }
            };
        },
        destroy() {
            disposed = true;
            querySet.destroy();
            resolve.destroy();
            staging.destroy();
        },
    };
}
