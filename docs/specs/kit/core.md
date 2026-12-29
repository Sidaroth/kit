# @sidaroth/core

[Public exports](../../../packages/core/src/index.ts) · [Tests](../../../packages/core/tests)

## Fixed time

[fixedSteps](../../../packages/core/src/sim/fixedSteps.ts) accepts a positive rate and positive integer catch-up limit. The defaults are 60 ticks per second and four ticks per call. Pass elapsed seconds to `advance`. It returns whole ticks and retains fractional time up to the cap. Excess time is discarded after a stall. `reset()` clears the remainder.

The host owns pause, manual steps and scheduling. Paused time must never create a backlog. At 30, 60 or 144 frames per second, one uninterrupted second should yield 60 ticks at the defaults. A five-second stall returns four. See [clock tests](../../../packages/core/tests/sim/fixedSteps.test.ts).

## Existing utilities

`Pool` supports `initialSize` and the legacy spelling `intialSize`. The corrected option takes precedence. `SpatialHash` returns broad-phase candidates. Apply precise distance checks in the caller. Packed keys can alias cells separated by 65,536 cells along an axis. Check coordinate limits and duplicate insertion semantics before using this as a boids reference. The exported `Entity.update` is a stub. Avoid allocating an entity per GPU agent.

## Planned shared primitives

When needed, index a cell (x, y) as y × width + x after applying the boundary rule. Test seams, odd grids and inverse mapping. Share seeded sampling keyed by seed, index, tick and purpose when required by multiple consumers. Compare CPU and WGSL integer fixtures. Current per-agent random state belongs to [Sim](sim.md).
