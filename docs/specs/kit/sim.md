# @sidaroth/sim

The [Physarum entry point](../../../packages/sim/src/index.ts) is exported as `@sidaroth/sim/physarum`. The solver owns buffers, bindings and pipelines. The caller owns the device, encoder, submission and presentation. See [model rules and equations](../natural-systems/physarum.md).

## Teaching entry point

Import `specimen` and `referenceTick` from `@sidaroth/sim/physarum/lesson`. Call `referenceTick(specimen(2))` to compute the [worked example](../natural-systems/learning-workspace.md#try-the-first-lesson) without a GPU. The reference computes one decision and destination cell for two identical agents. It does not evolve a full field. The same entry exports `anchors`, `host` and `reference` for the source reader. Line numbers start at one. Rebuild sim after editing solver or reference source.

The same entry exports [diffusionGrid](../../../packages/sim/src/invocations.ts). Call `diffusionGrid(13, 11).invocation(12, 10)` for the final valid cell. Its index is 142. Surplus invocations return a null index. Inputs outside the launched grid throw a range error.

The [field reference](../../../packages/sim/src/field.ts) exports `trailImpulse` and `fieldStep` through the lesson entry. Use `fieldStep(trailImpulse(5), 0.9, 0)` to get the next grid, input neighbourhoods and measured totals. The last argument adds a fresh deposit at the centre before averaging. The reference keeps the original grid unchanged.

The lesson entry also exports [compareSteering](../../../packages/sim/src/emergence.ts) and `experiment`. Call `await compareSteering(device, 96, Math.PI / 8)` with a dedicated WebGPU device. The lesson uses the optional `start: 'scatter'` initialisation to distribute positions uniformly with independent headings. The default remains the inward-facing ring. It runs a 320 × 180 seeded solver from one checkpoint twice, first with zero turn and then with the supplied angle in radians. Choose 1–192 ticks and an angle from 0 to π/2. The first tick is included in replay. A single reusable staging buffer reads each final field once. Results include tick, field, total mass, mass in the top tenth and its share. Ranking a copy preserves spatial order. The caller owns device disposal.

## World coordinates

Pass grid dimensions as `width` and `height` and optionally set `world` to an object with its own width and height. Omitting it preserves one unit per cell. [classicDomain](../../../packages/sim/src/domain.ts) validates positive integer dimensions and matching aspect ratios. It reports square cell spacing and the bytes required for two trail fields and one count field. Positions, range, stride, camera bounds and picking use world units. Sensor columns, rows and the nine stencil entries retain integer cell coordinates. Each inspection includes its domain.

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

### Sampling a tick

With timestamp writes supplied to `encodeTick`, movement and diffusion use separate compute passes so each has a measurable interval. Ordinary ticks keep both dispatches in one pass. Clearing counts, dispatch order and the trail swap stay the same. The caller owns query resolution and submission.

## Current layout

| Resource | Representation | Lifetime |
| --- | --- | --- |
| Agents | 16 bytes each, two f32 coordinates, f32 heading, u32 random state | Updated in place, reinitialised by reset |
| Trails | Two row-major f32 fields | Swap after diffusion |
| Counts | Atomic u32 during movement, u32 during diffusion | Cleared before each tick |
| Steering | Width and height as u32, then range, sensor angle, turn, stride and world dimensions as f32 | Updated by configure |
| Chemistry | Width and height as u32, retention and deposit as f32 | Updated by configure |

Group 0 uses bindings 0–3 in both dispatches. Movement also writes decision history at binding 4. Movement binds steering, agents, current trail and counts. Diffusion binds chemistry, current trail, counts and next trail. [The build script](../../../packages/sim/shaders.mjs) embeds the three source files for compilation and the reader. Rebuild after WGSL edits.

## Last-tick inspection

Pass `inspection: true` to createPhysarum. The lab opts in so that a click after pausing can inspect any agent without advancing. The movement shader writes four vec4 records per agent (64 bytes, about 4.88 MiB for 80,000 agents) every tick, even with the panel closed. Other consumers use a single 16-byte placeholder by default. Treat the borrowed agent and deposit buffers as read-only during normal use.

After at least one tick, call `const read = simulation.encodeInspection(encoder, selection)` with an ID or `{ x, y, radius }` in world coordinates. Submit the encoder, then await `read()` exactly once before recording another inspection. Submit tick encoders in order. The [inspection kernel](../../../packages/sim/src/inspect.wgsl) reduces nearest candidates or bypasses selection for a direct ID. It gathers readings recorded during movement and the two field buffers from the last tick. No steering is recomputed.

Point selections accept optional `bounds` in world units. Left and top are inclusive, right and bottom exclusive. The 48-byte inspection uniform appends two vec2f corners and a vec2f world extent after the pointer. The nearest-agent reduction skips hidden positions. Direct ID lookup remains valid outside the view.

Only 240 bytes cross to the CPU per request. The lab limits live probes to ten per second and queues the newest request while a read is pending. Each record includes ID, tick, generation and settings in effect. A miss or reset during readback returns null. The app discards replies after a selection change. The [reference check](../../../apps/natural-systems/verify-inspection.js) verifies three steering branches, tie bits, wrapping, shared deposits, paused edits, nearest-ID ties and reset.

## Checkpoint replay

Await `saveCheckpoint()` between submitted ticks with the simulation paused. It returns the saved tick. One reusable [GPU slot](../../../packages/sim/src/checkpoint.ts) stores the active trail and all agent words, including random state. Budget 4 bytes per cell plus 16 per agent. The solver retains the configured settings for the next tick. Seed and domain are fixed for this solver. Classic has no brush queue yet.

`replayTick(settings?)` submits restoration followed by one tick and returns its number. An override changes the current configuration while retaining the original snapshot. Restoring into the current read side works for either buffer parity. The normal tick clears deposits and overwrites the other field and decision history before inspection. Generation changes invalidate old probes. Reset, destruction or `clearCheckpoint()` releases the slot.

The [smoke check](../../../apps/natural-systems/verify-checkpoint.js) compares exact state and traces over three ticks on one device. Floating point trajectories may vary across devices.

## Planned contract

Expose dimensions, spacing and generation without copying the field. Keep a small CPU oracle in a separate import for lessons and tests. Validate the packed solver from an external consumer without Vue. Retain the [development GPU check](../../../apps/natural-systems/smoke.html) as an integration test.
