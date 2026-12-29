# @sidaroth/sim

The [Physarum entry point](../../../packages/sim/src/index.ts) is exported as `@sidaroth/sim/physarum`. The solver owns buffers, bindings and pipelines. The caller owns the device, encoder, submission and presentation. See [model rules and equations](../natural-systems/physarum.md).

## Encode a tick

This example submits one tick without a canvas. The caller must call `simulation.destroy()` after use.

```ts
import { degreesToRadians } from '@sidaroth/math';
import { createPhysarum, defaults } from '@sidaroth/sim/physarum';

export async function firstTick(device: GPUDevice) {
    const simulation = await createPhysarum(device, {
        width: 1280,
        height: 720,
        seed: 42,
        agentCount: 100_000,
    });

    simulation.configure({ ...defaults, sensorAngle: degreesToRadians(35) });

    const encoder = device.createCommandEncoder();
    simulation.encodeTick(encoder);
    const field = simulation.currentField();
    device.queue.submit([encoder.finish()]);

    return { simulation, field };
}
```

`currentField()` returns a borrowed GPUBuffer. Treat it as read-only and reacquire it after a swap or reset. Configure before encoding. Use distinct uniform offsets or separate submissions if settings vary across ticks in one frame.

## Current layout

| Resource | Representation | Lifetime |
| --- | --- | --- |
| Agents | 16 bytes each, two f32 coordinates, f32 heading, u32 random state | Updated in place, reinitialised by reset |
| Trails | Two row-major f32 fields | Swap after diffusion |
| Counts | Atomic u32 during movement, u32 during diffusion | Cleared before each tick |
| Steering | Width and height as u32, then range, sensor angle, turn and stride as f32 | Updated by configure |
| Chemistry | Width and height as u32, retention and deposit as f32 | Updated by configure |

Group 0 uses bindings 0–3 in both dispatches. Movement binds steering, agents, current trail and counts. Diffusion binds chemistry, current trail, counts and next trail. [The build script](../../../packages/sim/shaders.mjs) embeds the two source files for compilation and the reader. Rebuild after WGSL edits.

## Planned contract

Expose dimensions, spacing and generation without copying the field. Add checkpoint restore, bounded inspection and disposal of pending reads. Record probes before submission and resolve them asynchronously after submission. Keep a small CPU oracle in a separate import for lessons and tests. Validate the packed solver from an external consumer without Vue. Retain the [development GPU check](../../../apps/natural-systems/smoke.html) as an integration test.
