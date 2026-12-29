import { createPhysarum } from '@sidaroth/sim/physarum';
import display from './display.wgsl?raw';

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
    const { width, height } = canvas;
    const model = await createPhysarum(device, {
        width,
        height,
        seed: 42,
        agentCount: 80_000,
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
        size: 8,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(dimensions, 0, new Uint32Array([width, height]));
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
        pass.end();
        device.queue.submit([encoder.finish()]);
    }

    return {
        render,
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
