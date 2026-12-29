# @sidaroth/math

[Public exports](../../../packages/math/src/index.ts) · [Tests](../../../packages/math/tests)

## Current responsibilities

Provide scalar, angle, vector and geometry operations without browser or GPU dependencies. Use `clamp`, `remap`, `Point`, `Vector` and `Rect` where they express the calculation clearly. Document mutating methods. Avoid allocating geometry objects for live agents each frame.

The lab accepts degrees. Call `degreesToRadians` once at the settings boundary. A 36° sensor offset becomes π/5 radians before f32 rounding. See [angle helpers](../../../packages/math/src/utils/angle.ts).

The [viewport helpers](../../../packages/math/src/geometry/viewport.ts) use a top-left origin. `cameraRect` clamps the visible rectangle to the world. `zoomAt` keeps a world point at its fractional position unless clamping intervenes. `fitViewport` returns the uniform scale, letterbox offsets and a `toWorld` inverse that returns null outside the half-open visible rectangle.

## Planned numerical helpers

When needed, wrap coordinates for positive extent L with `x − floor(x / L) × L`. Test negative positions, exact boundaries, signed zero and multiple crossings. For L = 10, −1 wraps to 9, 10 to 0 and 23 to 3. Keep row-major indexing in [Core](core.md) and camera interaction in the app.

Compare CPU and WGSL equivalents using shared fixtures and explicit tolerances. Document axis orientation and units before extracting reusable transforms.
