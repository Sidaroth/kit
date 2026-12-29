import { createProfiler } from './profile';
import {
    createPhysarum,
    classicDomain,
    type Domain,
    type Selection,
} from '@sidaroth/sim/physarum';
import display from './display.wgsl?raw';

import type { CameraView } from './camera';
export const population = 80_000;
export const defaultDomain = classicDomain({ width: 1280, height: 720 });

export async function startLab(
    canvas: HTMLCanvasElement,
    fail: (message: string) => void,
) {
    const adapter = await navigator.gpu?.requestAdapter();
    const context = canvas.getContext('webgpu');
    if (!adapter || !context)
        throw new Error(
            'WebGPU is unavailable. Use a WebGPU browser on HTTPS or localhost.',
        );

    const device = await adapter.requestDevice({
        requiredFeatures: adapter.features.has('timestamp-query')
            ? ['timestamp-query']
            : [],
    });
    const profiler = createProfiler(device);
    device.onuncapturederror = (event) => fail(event.error.message);
    void device.lost.then((info) => {
        if (info.reason !== 'destroyed')
            fail('GPU connection lost. Reload to restart.');
    });

    const format = navigator.gpu.getPreferredCanvasFormat();
    context.configure({ device, format });

    let domain = defaultDomain;
    async function allocate(next: Domain) {
        // Hold the current run until validation and allocation both succeed.
        device.pushErrorScope('out-of-memory');
        device.pushErrorScope('validation');
        let candidate: Awaited<ReturnType<typeof createPhysarum>>;
        let validation: GPUError | null, memory: GPUError | null;
        try {
            candidate = await createPhysarum(device, {
                ...next.grid,
                world: next.world,
                seed: 42,
                agentCount: population,
                inspection: true,
            });
        } finally {
            [validation, memory] = await Promise.all([
                device.popErrorScope(),
                device.popErrorScope(),
            ]);
        }
        if (validation || memory) {
            candidate.destroy();
            throw new Error(
                memory
                    ? 'Insufficient GPU memory. Try a smaller grid.'
                    : validation!.message,
            );
        }
        return candidate;
    }
    let model = await allocate(domain);
    const module = device.createShaderModule({
        label: 'display.wgsl',
        code: display,
    });
    const palette = await device.createRenderPipelineAsync({
        layout: 'auto',
        vertex: { module, entryPoint: 'vertex' },
        fragment: { module, entryPoint: 'fragment', targets: [{ format }] },
    });
    const dimensions = device.createBuffer({
        size: 56,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    const markers = await device.createRenderPipelineAsync({
        layout: 'auto',
        vertex: {
            module,
            entryPoint: 'marker',
            buffers: [
                {
                    arrayStride: 16 * 64,
                    stepMode: 'instance',
                    attributes: [
                        { shaderLocation: 0, format: 'float32x2', offset: 0 },
                        { shaderLocation: 1, format: 'float32', offset: 8 },
                    ],
                },
            ],
        },
        fragment: { module, entryPoint: 'markerColour', targets: [{ format }] },
    });
    const markerGroup = device.createBindGroup({
        layout: markers.getBindGroupLayout(0),
        entries: [{ binding: 1, resource: { buffer: dimensions } }],
    });
    let showAgents = false;
    const bindings = new Map<GPUBuffer, GPUBindGroup>();

    function render(steps: number) {
        const sample = profiler.begin(steps);
        const writes = sample?.writes;
        const encoder = device.createCommandEncoder();
        for (let i = 0; i < steps; i++) {
            model.encodeTick(
                encoder,
                i === 0 && writes
                    ? { movement: writes[0], diffusion: writes[1] }
                    : undefined,
            );
        }

        const field = model.currentField();
        if (!bindings.has(field)) {
            bindings.set(
                field,
                device.createBindGroup({
                    layout: palette.getBindGroupLayout(0),
                    entries: [
                        { binding: 0, resource: { buffer: field } },
                        { binding: 1, resource: { buffer: dimensions } },
                        { binding: 2, resource: { buffer: model.counts } },
                    ],
                }),
            );
        }

        const pass = encoder.beginRenderPass({
            timestampWrites: writes?.[2],
            colorAttachments: [
                {
                    view: context!.getCurrentTexture().createView(),
                    loadOp: 'clear',
                    storeOp: 'store',
                    clearValue: [0, 0, 0, 1],
                },
            ],
        });
        pass.setPipeline(palette);
        pass.setBindGroup(0, bindings.get(field)!);
        pass.draw(3);
        if (showAgents) {
            pass.setPipeline(markers);
            pass.setBindGroup(0, markerGroup);
            pass.setVertexBuffer(0, model.agentBuffer);
            pass.draw(3, Math.floor(population / 64));
        }
        pass.end();
        const collect = sample?.resolve(encoder);
        device.queue.submit([encoder.finish()]);
        void collect?.();
    }

    return {
        render,
        saveCheckpoint: () => model.saveCheckpoint(),
        clearCheckpoint: () => model.clearCheckpoint(),
        replayTick(settings?: Parameters<typeof model.configure>[0]) {
            profiler.reset();
            const tick = model.replayTick(settings);
            render(0);
            return tick;
        },
        observe: profiler.observe,
        timestamps: device.features.has('timestamp-query'),
        async replace(next: Domain) {
            const replacement = await allocate(next);
            profiler.reset();
            const previous = model;
            model = replacement;
            domain = next;
            bindings.clear();
            previous.destroy();
        },
        view(view: CameraView, mode: number, grid: boolean, agents: boolean) {
            const { width, height } = domain.grid;
            const { camera, output, pixelsPerUnit, smooth } = view;
            if (canvas.width !== output.width) canvas.width = output.width;
            if (canvas.height !== output.height) canvas.height = output.height;
            showAgents = agents;
            device.queue.writeBuffer(
                dimensions,
                0,
                new Uint32Array([width, height, mode, Number(grid)]),
            );
            // Camera and marker positions share world units. Only the field lookup scales to cells.
            device.queue.writeBuffer(
                dimensions,
                16,
                new Float32Array([
                    camera.x,
                    camera.y,
                    camera.width,
                    camera.height,
                    output.width,
                    output.height,
                    1 / pixelsPerUnit,
                    Number(smooth),
                    domain.world.width,
                    domain.world.height,
                ]),
            );
            render(0);
        },
        inspect(selection: Selection) {
            const encoder = device.createCommandEncoder();
            const read = model.encodeInspection(encoder, selection);
            device.queue.submit([encoder.finish()]);
            return read();
        },
        reset: () => {
            profiler.reset();
            model.reset();
        },
        configure: (settings: Parameters<typeof model.configure>[0]) =>
            model.configure(settings),
        destroy() {
            profiler.observe();
            model.destroy();
            dimensions.destroy();
            context.unconfigure();
            device.destroy();
        },
    };
}
