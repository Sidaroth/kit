import { classicDomain, type Extent } from './domain.js';
export { classicDomain, type Extent, type Domain } from './domain.js';
import { checkedShader, createBufferPair } from '@sidaroth/gpu';
import { move, diffuse, inspect } from './shaders.generated.js';

import { createInspector, type Selection } from './inspection.js';
export type { Trace, Selection } from './inspection.js';

export const shaderSource = { move, diffuse, inspect };

export const defaults = {
    range: 12,
    sensorAngle: Math.PI / 5,
    turn: Math.PI / 8,
    stride: 1.5,
    retention: 0.945,
    deposit: 1,
};

export type Settings = typeof defaults;

export function validate(settings: Settings) {
    for (const key of Object.keys(defaults) as (keyof Settings)[]) {
        const value = settings[key];
        if (!Number.isFinite(value) || value < 0 || value > 10_000)
            throw new RangeError(key);
    }
    if (settings.retention > 1) throw new RangeError('retention');
}

export async function createPhysarum(
    device: GPUDevice,
    options: {
        width: number;
        height: number;
        agentCount: number;
        seed: number;
        world?: Extent;
        inspection?: boolean;
    },
) {
    const { width, height, agentCount, seed } = options;
    const domain = classicDomain({ width, height }, options.world);
    const { world } = domain;
    const limit = Math.min(
        device.limits.maxBufferSize,
        device.limits.maxStorageBufferBindingSize,
    );
    const groups = device.limits.maxComputeWorkgroupsPerDimension;
    const fieldBytes = width * height * 4;

    if (
        ![width, height, agentCount].every(
            (n) => Number.isSafeInteger(n) && n > 0,
        ) ||
        Math.max(width, height) > groups * 8 ||
        agentCount > groups * 128 ||
        Math.max(fieldBytes, agentCount * (options.inspection ? 64 : 16)) >
            limit
    ) {
        throw new RangeError('Grid or population outside device limits.');
    }

    async function pipeline(file: string, code: string, entryPoint: string) {
        const module = await checkedShader(device, file, code);
        return device.createComputePipelineAsync({
            label: file,
            layout: 'auto',
            compute: { module, entryPoint },
        });
    }

    const movement = await pipeline('move.wgsl', move, 'moveAgent');
    const diffusion = await pipeline('diffuse.wgsl', diffuse, 'diffuse');
    const usage =
        GPUBufferUsage.STORAGE |
        GPUBufferUsage.COPY_DST |
        GPUBufferUsage.COPY_SRC;
    const uniform = GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST;
    const field = createBufferPair(device, {
        label: 'Trails',
        size: fieldBytes,
        usage,
    });
    const deposits = device.createBuffer({
        label: 'Counts',
        size: fieldBytes,
        usage,
    });
    const agents = device.createBuffer({
        label: 'Agents',
        size: agentCount * 16,
        usage: usage | GPUBufferUsage.VERTEX,
    });
    const history = device.createBuffer({
        label: 'Last decisions',
        size: options.inspection ? agentCount * 64 : 16,
        usage,
    });
    const inspector = options.inspection
        ? await createInspector(
              device,
              width,
              height,
              agents,
              history,
              deposits,
              world,
          )
        : undefined;
    let tick = 0;
    let generation = 0;
    let configured = defaults;
    let applied = defaults;

    const steering = device.createBuffer({
        label: 'Steering',
        size: 32,
        usage: uniform,
    });
    const chemistry = device.createBuffer({
        label: 'Field settings',
        size: 16,
        usage: uniform,
    });

    function bind(pipeline: GPUComputePipeline, buffers: GPUBuffer[]) {
        return device.createBindGroup({
            layout: pipeline.getBindGroupLayout(0),
            entries: buffers.map((buffer, binding) => ({
                binding,
                resource: { buffer },
            })),
        });
    }

    const bindings = new Map<
        GPUBuffer,
        { move: GPUBindGroup; diffuse: GPUBindGroup }
    >();
    for (let side = 0; side < 2; side++) {
        bindings.set(field.read, {
            move: bind(movement, [
                steering,
                agents,
                field.read,
                deposits,
                history,
            ]),
            diffuse: bind(diffusion, [
                chemistry,
                field.read,
                deposits,
                field.write,
            ]),
        });
        field.swap();
    }

    function configure(settings: Settings) {
        validate(settings);
        configured = { ...settings };
        // Both uniform blocks start with two u32 dimensions, then scalar f32 values.
        const parameters = new ArrayBuffer(32);
        new Uint32Array(parameters).set([width, height]);
        const values = new Float32Array(parameters, 8);
        values.set([
            settings.range,
            settings.sensorAngle,
            settings.turn,
            settings.stride,
            world.width,
            world.height,
        ]);
        device.queue.writeBuffer(steering, 0, parameters);
        values.set([settings.retention, settings.deposit]);
        device.queue.writeBuffer(chemistry, 0, parameters, 0, 16);
    }

    function reset() {
        generation++;
        tick = 0;
        const data = new ArrayBuffer(agentCount * 16);
        const floats = new Float32Array(data);
        const integers = new Uint32Array(data);
        let state = seed >>> 0;
        function random() {
            state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
            return state / 4294967296;
        }

        for (let i = 0; i < agentCount; i++) {
            const angle = 2 * Math.PI * random();
            const radius =
                (0.28 + 0.08 * random()) * Math.min(world.width, world.height);
            floats[i * 4] = world.width / 2 + radius * Math.cos(angle);
            floats[i * 4 + 1] = world.height / 2 + radius * Math.sin(angle);
            floats[i * 4 + 2] = angle + Math.PI + (random() - 0.5) * 1.6;
            integers[i * 4 + 3] = state;
        }

        device.queue.writeBuffer(agents, 0, data);
        const encoder = device.createCommandEncoder();
        encoder.clearBuffer(field.read);
        encoder.clearBuffer(field.write);
        device.queue.submit([encoder.finish()]);
    }

    function encodeTick(
        encoder: GPUCommandEncoder,
        timing?: {
            movement: GPUComputePassTimestampWrites;
            diffusion: GPUComputePassTimestampWrites;
        },
    ) {
        tick++;
        applied = configured;
        encoder.clearBuffer(deposits);
        const groups = bindings.get(field.read)!;
        let pass = encoder.beginComputePass({
            label: timing ? 'Movement and deposits' : 'Physarum step',
            timestampWrites: timing?.movement,
        });
        pass.setPipeline(movement);
        pass.setBindGroup(0, groups.move);
        pass.dispatchWorkgroups(Math.ceil(agentCount / 128));
        // WebGPU timestamps bracket passes. Split only the sampled tick.
        if (timing) {
            pass.end();
            pass = encoder.beginComputePass({
                label: 'Diffusion and decay',
                timestampWrites: timing.diffusion,
            });
        }
        pass.setPipeline(diffusion);
        pass.setBindGroup(0, groups.diffuse);
        pass.dispatchWorkgroups(Math.ceil(width / 8), Math.ceil(height / 8));
        pass.end();
        field.swap();
    }

    configure(defaults);
    reset();

    return {
        configure,
        reset,
        encodeTick,
        counts: deposits,
        agentBuffer: agents,
        encodeInspection(encoder: GPUCommandEncoder, selection: Selection) {
            if (!inspector || !tick)
                throw new Error('Enable inspection and run a tick first.');
            const read = inspector.encode(
                encoder,
                selection,
                field.write,
                field.read,
            );
            const stamp = {
                tick,
                generation,
                domain,
                settings: { ...applied },
            };
            return async () => {
                const trace = await read();
                return trace && generation === stamp.generation
                    ? { ...trace, ...stamp }
                    : null;
            };
        },
        currentField: () => field.read,
        destroy() {
            inspector?.destroy();
            history.destroy();
            field.destroy();
            for (const buffer of [deposits, agents, steering, chemistry])
                buffer.destroy();
        },
    };
}
