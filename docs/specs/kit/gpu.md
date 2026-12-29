# @sidaroth/gpu

[Public implementation](../../../packages/gpu/src/index.ts) · [WebGPU decision](../../architecture/decisions/0002-webgpu.md)

## Current contract

`createBufferPair(device, descriptor)` allocates two labelled buffers. Read the current handle, write to the other and swap after encoding all consumers of the current state. A swap exchanges roles without copying bytes. Two swaps restore the original roles. Destroy both buffers on disposal.

`checkedShader(device, label, code)` awaits compilation diagnostics and reports errors with the supplied label, line and position. Use the original filename as the label. Keep the device and submission under caller control.

## Extension criteria

Keep ordinary WebGPU handles visible. Add reusable allocation limits, dispatch sizing, staging reads, offscreen copies and timing helpers as consumers need them. Distinguish missing timing support from zero cost. Bound staging queues and discard stale probes. Test odd work sizes, validation errors, disposal and budget failures. Keep model rules and pass order in [Sim](sim.md).

## Shader readability

Keep editable WGSL files with small named functions, explicit units and comments explaining invariants. A reader should be able to follow an entry point top to bottom. Avoid minified literals, opaque macros and shader-generating graphs. Keep a straightforward reference when optimising a kernel and compare outputs and timing. Preserve source line mappings for the lesson reader.
