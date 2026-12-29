/** Two independently allocated buffers. Swap handles only after every reader has finished encoding. */
export function createBufferPair(
    device: GPUDevice,
    descriptor: GPUBufferDescriptor,
) {
    const buffers = ['A', 'B'].map((side) =>
        device.createBuffer({
            ...descriptor,
            label: (descriptor.label ?? 'field') + ' ' + side,
        }),
    );
    let current = 0;

    return {
        get read() {
            return buffers[current];
        },
        get write() {
            return buffers[1 - current];
        },
        swap() {
            current = 1 - current;
        },
        destroy() {
            buffers.forEach((buffer) => buffer.destroy());
        },
    };
}

export async function checkedShader(
    device: GPUDevice,
    label: string,
    code: string,
) {
    const module = device.createShaderModule({ label, code });
    const diagnostics = await module.getCompilationInfo();
    const errors = diagnostics.messages.filter(
        (message) => message.type === 'error',
    );

    if (errors.length) {
        throw new Error(
            errors
                .map(
                    (error) =>
                        label +
                        ':' +
                        error.lineNum +
                        ':' +
                        error.linePos +
                        ' ' +
                        error.message,
                )
                .join('\n'),
        );
    }

    return module;
}
export { createPassTimer } from './timer.js';
