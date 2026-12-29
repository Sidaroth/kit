# Physarum

**Current scope.** [Classic](../../../packages/sim/src/index.ts) runs 80,000 agents in the lab with seed 42. Defaults are a sensor range of 12 world units, 36° sensor offset, 22.5° turn, 1.5 world units per tick, one unit deposited and 94.5% retained. The [agent inspector](learning-workspace.md) follows Classic. Physical diffusion remains planned.

## Model assumptions

Use [Jeff Jones, 2010](https://doi.org/10.1162/artl.2010.16.2.16202) as inspiration. Describe the differences explicitly. This is a simultaneous, continuous-position approximation with overlapping agents, point sensors and additive deposits. It does not reproduce occupancy exclusion or claim biological accuracy. Start with one species and periodic boundaries. Add reflect mode only when field and sensor boundary tests exist.

## Two explicit model variants

Start with **Classic**. The six stages are Sense → Rotate → Move → Deposit → Diffuse → Decay. In Learn, let the reader walk these stages for one tick, with the data and trail maps shown separately. Multiple stages can share a real dispatch. The classic rule uses the mean of the centre and eight neighbours after deposition, then multiplies by the retention fraction. For example a single deposit of 9 in a blank periodic 5 × 5 field yields nine values of 0.9 with retention 0.9. A constant field with no deposits decays uniformly. Show retention per tick separately from loss per second.

Add **Physical diffusion** as a second, selectable approximation. The four-neighbour equation and post-diffusion source below apply to that variant only. Keep variant, tick duration, boundary and source order in every preset. Never switch variants to improve frame rate. Compare both with the same seeded initial state and exposure.

Extend the controls with sensor footprint, step length, rotation per step, deposit footprint and diffusion kernel width. Define whether a footprint is measured in cells or world units. Keep the total deposited amount fixed when varying its area. Sample from the immutable previous field. Support point sensors and deposits first. Teach tie rules using an equal-sides case and an optional random turn when forward is weakest.

Later experiments include single occupancy and an abstract colour-spreading trail. Occupancy needs explicit conflict resolution for simultaneous moves. Test two contenders for one destination, with deterministic tie breaking, and document how blocked moves behave. Track competing coloured trails separately and visualise their coupling. Keep both features off by default and outside the first kernel.

## Classic implementation

The [movement pass](../../../packages/sim/src/move.wgsl) wraps positions in world space, maps samples and destinations to cells by flooring the wrapped position times grid extent divided by world extent, stays straight when forward ties or beats both sides, and uses an agent-local seeded state if the sides tie above forward. The [field pass](../../../packages/sim/src/diffuse.wgsl) uses a periodic 3 × 3 neighbourhood. Each output equals the retention fraction times the mean of old concentration plus fresh deposits in those nine cells.

The [GPU smoke test](../../../apps/natural-systems/smoke.html) uses one agent and a deposit of 9 on a 5 × 5 field. With retention 0.9 the expected total is 8.1 after one step and (8.1 + 9) × 0.9 = 15.39 after two. The reset must reproduce the first tick.

## Physical diffusion variant, in reading order

1. Clear a u32 atomic deposit grid. Read trail A, immutable for this tick. Each invocation owns one agent and can update it in place because it never reads another agent. Seed per-agent randomness from seed, agent index, tick and purpose using a documented integer mixer. Do not depend on invocation order.
2. Sense at heading minus sensor angle, heading, heading plus sensor angle. In a y-down world with positive clockwise angles these are left, forward and right. Sample the containing cell after wrapping. If forward ties or beats both sides, go straight. Otherwise turn towards the stronger side. If both sides tie above forward, use the seeded bit. Apply optional jitter separately. Move along the new heading by speed × dt and wrap before depositing.
3. Each agent atomically increments the count at its destination. Keep this in the movement dispatch. A distinct deposit pass is useful for teaching only if it earns its cost. End the dispatch before any grid-wide consumption. Workgroup barriers cannot synchronise the whole grid.
4. One invocation per cell reads A and its four wrapped neighbours. Write B using the equation below. Deposits first affect steering on the following tick. Swap A and B once per tick. Present the newest field, then optional markers and diagnostic glyphs in separate layers.

Use two row-major f32 storage buffers for trails and one atomic u32 grid initially. Render via explicit indexed loads and optional manual bilinear interpolation. Check bounds on rounded-up dispatches. Start with 128 threads for agents and 8 × 8 for cells. Profile alternatives later. Label every buffer, pipeline and pass. Keep an explicit table of binding index, access, stride, lifetime and owner in the model docs.

## The maths the reader should see

Let h be cell width, D diffusion in world units²/s, λ decay in 1/s, q deposited mass per agent per second, C concentration and n destination count. With r = D Δt / h²,

    next = exp(−λ Δt) × [centre + r × (north + east + south + west − 4 × centre)]
           + n × q × Δt / h²

Limit r to [0, 0.25] for this stencil. For a single step reject unsafe edits with a computed maximum D and explanation. For finer grids support m = max(1, ceil(4 D Δt / h²)) diffusion substeps, each with Δt/m and ping-pong swap. Deposit once on the final substep using the full tick duration. Show the added cost before applying. Never silently reduce D. Grid refinement can change a trajectory even with consistent physical units. Changing only display resolution must not.

**Worked cell** — With centre 8, four neighbours of 2, r = 0.125 and decay disabled, the diffused concentration is 5. Add two deposits contributing 0.5 each and the new value is 6. Make this a runnable lesson and a test.

**Physical diffusion starting preset for tuning** — 100,000 agents on a seeded annulus facing inward with slight heading variation, 60 units/s, sensor distance 9 units, sensor angle 35°, turn rate 900°/s, D = 6, λ = 0.6, q = 60, h = 1. These are trial values. Check actual pattern formation before shipping. Save a sparse teaching preset, a dense branching preset and a million-agent benchmark separately. Include a nonuniform seed field or jitter to break perfect symmetry.

## Worked sensor geometry

This example shows the world-unit convention for the planned variant. Classic uses the live shader linked above. The 15° result below uses the proposed 900°/s rate at 60 ticks/s.

```wgsl
fn sensor_position(
    position_world: vec2<f32>,
    heading_rad: f32,
    offset_rad: f32,
    distance_world: f32,
) -> vec2<f32> {
    let angle_rad = heading_rad + offset_rad;
    let direction = vec2<f32>(cos(angle_rad), sin(angle_rad));

    // The caller wraps the result before converting world units to grid cells.
    return position_world + direction * distance_world;
}
```

At (100, 60), heading 0, distance 10 and offsets ±30°, the left sensor is near (108.66, 55), forward at (110, 60), right near (108.66, 65). Readings (2, 1, 5) yield a clockwise turn of 15° at that rate. Render these numbers beside the actual probe. Explain degrees → radians at the UI boundary, work item IDs, storage alignment, bounds checks, atomics, pass ordering and why two fields are needed. Include one diagram of a single tick and one annotated host-to-shader binding example in the implementation docs.

See [Sim](../kit/sim.md) for the host API and [Learn](learning-workspace.md) for the lesson sequence.
