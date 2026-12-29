import { checkedShader } from '@sidaroth/gpu';
import { inspect } from './shaders.generated.js';

export type Selection =
    | number
    | {
          x: number;
          y: number;
          radius: number;
          bounds?: { left: number; top: number; right: number; bottom: number };
      };
export type Trace = ReturnType<typeof decode>;

function decode(data: Float32Array, height: number) {
    const sensors = (['L', 'F', 'R'] as const).map((label, index) => {
        const base = 8 + index * 4;
        const column = data[base + 3];
        return {
            label,
            x: data[base],
            y: data[base + 1],
            value: data[base + 2],
            column,
            row: Math.floor(data[base + 1]) % height,
        };
    });
    const tied = data[7] !== 0 && sensors[0].value === sensors[2].value;

    return {
        id: data[0],
        x: data[1],
        y: data[2],
        heading: data[3],
        startX: data[4],
        startY: data[5],
        startHeading: data[6],
        decision: data[7] < 0 ? 'Left' : data[7] > 0 ? 'Right' : 'Straight',
        sensors,
        before: data[20],
        after: data[21],
        count: data[22],
        tieBit: tied ? data[23] : null,
        stencil: Array.from({ length: 9 }, (_, i) => {
            const base = 24 + i * 4;
            return {
                before: data[base],
                count: data[base + 1],
                x: data[base + 2],
                y: data[base + 3],
            };
        }),
    };
}

export async function createInspector(
    device: GPUDevice,
    width: number,
    height: number,
    agents: GPUBuffer,
    history: GPUBuffer,
    deposits: GPUBuffer,
) {
    const module = await checkedShader(device, 'inspect.wgsl', inspect);
    const pipeline = await device.createComputePipelineAsync({
        layout: 'auto',
        compute: { module, entryPoint: 'inspect' },
    });
    const request = device.createBuffer({
        size: 40,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    const size = 15 * 16;
    const result = device.createBuffer({
        size,
        usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC,
    });
    const staging = device.createBuffer({
        size,
        usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
    });
    let pending = false;

    function encode(
        encoder: GPUCommandEncoder,
        selection: Selection,
        previous: GPUBuffer,
        current: GPUBuffer,
    ) {
        if (pending)
            throw new Error(
                'Finish the previous inspection before recording another.',
            );
        const bytes = new ArrayBuffer(40);
        const direct = typeof selection === 'number';
        if (
            direct &&
            (!Number.isInteger(selection) ||
                selection < 0 ||
                selection >= agents.size / 16)
        ) {
            throw new RangeError('Invalid agent ID');
        }
        new Uint32Array(bytes).set([
            width,
            height,
            direct ? selection : 0xffffffff,
        ]);
        if (!direct)
            new Float32Array(bytes, 12).set([
                selection.radius,
                selection.x,
                selection.y,
                selection.bounds?.left ?? 0,
                selection.bounds?.top ?? 0,
                selection.bounds?.right ?? width,
                selection.bounds?.bottom ?? height,
            ]);
        device.queue.writeBuffer(request, 0, bytes);
        const buffers = [
            request,
            agents,
            history,
            previous,
            current,
            deposits,
            result,
        ];
        const pass = encoder.beginComputePass({ label: 'Inspect one agent' });
        pass.setPipeline(pipeline);
        pass.setBindGroup(
            0,
            device.createBindGroup({
                layout: pipeline.getBindGroupLayout(0),
                entries: buffers.map((buffer, binding) => ({
                    binding,
                    resource: { buffer },
                })),
            }),
        );
        pass.dispatchWorkgroups(1);
        pass.end();
        encoder.copyBufferToBuffer(result, 0, staging, 0, size);
        pending = true;

        // The caller submits the encoder before mapping this one bounded staging slot.
        return async () => {
            try {
                await staging.mapAsync(GPUMapMode.READ);
                const data = new Float32Array(staging.getMappedRange());
                return data[0] < 0 ? null : decode(data, height);
            } finally {
                staging.unmap();
                pending = false;
            }
        };
    }

    return {
        encode,
        destroy() {
            for (const buffer of [request, result, staging]) buffer.destroy();
        },
    };
}
