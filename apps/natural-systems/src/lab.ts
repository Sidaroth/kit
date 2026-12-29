import { createPhysarum, type Selection } from '@sidaroth/sim/physarum';
import display from './display.wgsl?raw';

export const population = 80_000;
export const width = 1280;
export const height = 720;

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

    const device = await adapter.requestDevice();
    device.onuncapturederror = (event) => fail(event.error.message);
    void device.lost.then((info) => {
        if (info.reason !== 'destroyed')
            fail('GPU connection lost. Reload to restart.');
    });

    const format = navigator.gpu.getPreferredCanvasFormat();
    context.configure({ device, format });

    const model = await createPhysarum(device, {
        width,
        height,
        seed: 42,
        agentCount: population,
        inspection: true,
    });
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
        size: 16,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(dimensions, 0, new Uint32Array([width, height]));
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
        const encoder = device.createCommandEncoder();
        for (let i = 0; i < steps; i++) model.encodeTick(encoder);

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
        device.queue.submit([encoder.finish()]);
    }

    return {
        render,
        view(mode: number, grid: boolean, agents: boolean) {
            showAgents = agents;
            device.queue.writeBuffer(
                dimensions,
                0,
                new Uint32Array([width, height, mode, Number(grid)]),
            );
            render(0);
        },
        inspect(selection: Selection) {
            const encoder = device.createCommandEncoder();
            const read = model.encodeInspection(encoder, selection);
            device.queue.submit([encoder.finish()]);
            return read();
        },
        reset: model.reset,
        configure: model.configure,
        destroy() {
            model.destroy();
            dimensions.destroy();
            context.unconfigure();
            device.destroy();
        },
    };
}
