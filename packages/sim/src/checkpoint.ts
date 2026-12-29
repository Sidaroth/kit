// Only the current field and agents (including their RNG words) feed the
// next tick. Counts, previous field and inspection history are rewritten.
export async function allocateCheckpoint(
    device: GPUDevice,
    agentBytes: number,
    fieldBytes: number,
) {
    const usage = GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST;
    device.pushErrorScope('out-of-memory');
    const agents = device.createBuffer({
        label: 'Checkpoint agents',
        size: agentBytes,
        usage,
    });
    const trails = device.createBuffer({
        label: 'Checkpoint trails',
        size: fieldBytes,
        usage,
    });
    function destroy() {
        agents.destroy();
        trails.destroy();
    }
    if (await device.popErrorScope()) {
        destroy();
        throw new Error(
            'Checkpoint needs more GPU memory. Try the 640 × 360 grid.',
        );
    }
    return {
        save(
            encoder: GPUCommandEncoder,
            population: GPUBuffer,
            field: GPUBuffer,
        ) {
            encoder.copyBufferToBuffer(population, 0, agents, 0, agentBytes);
            encoder.copyBufferToBuffer(field, 0, trails, 0, fieldBytes);
        },
        restore(
            encoder: GPUCommandEncoder,
            population: GPUBuffer,
            field: GPUBuffer,
        ) {
            encoder.copyBufferToBuffer(agents, 0, population, 0, agentBytes);
            encoder.copyBufferToBuffer(trails, 0, field, 0, fieldBytes);
        },
        destroy,
    };
}
