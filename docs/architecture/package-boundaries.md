# Package boundaries

The table assigns responsibilities, including planned additions. The current app uses `src/App.vue` and `src/lab.ts`. The proposed module directories can wait until a second experiment needs them.

| Location | Responsibilities |
| --- | --- |
| kit · **@sidaroth/math** | Reuse Point, Vector, Rect, clamp, remap, degreesToRadians and related helpers where appropriate. Put missing pure maths, coordinate transforms and numerical tests here. Keep GPU and UI types out. |
| kit · **@sidaroth/core** | Already exposes Entity, IUpdatable, SpatialHash and Pool. Add the reusable fixed-step clock, seeded stream or integer mixer, grid indexing and state utilities where needed. Preserve existing public APIs. Do not allocate one Entity per GPU agent. SpatialHash can support a later CPU boids reference. |
| kit · **@sidaroth/gpu** | Small WebGPU helpers for limits, labelled allocation, paired buffers, dispatch sizing, shader diagnostics, optional timing, staging reads and offscreen copies. Use ordinary GPUDevice, GPUBuffer and GPUCommandEncoder handles. No model names or automatic pass scheduling. |
| kit · **@sidaroth/sim** (entry `./physarum`) | Model parameters, physical defaults and validation, seeded initialisation, layout, compute pipelines, WGSL, pass order, state, checkpoint and probe contracts. Include a tiny reference step for testing and teaching via a separate entry. Keep each solver independently importable. |
| Natural.Systems · **src/lab/** | Device and session lifetime, animation loop, transport, canvas sizing, camera interaction, selection, presentation targets, recording, gallery and workspace. Consume kit clock, transforms and GPU utilities. |
| Natural.Systems · **src/experiments/physarum/** | Thin adapter, controls, teaching presets, lessons, trail colour shader, diagnostic glyphs and rendering. Bind read-only solver outputs. Send validated edits and brush commands through the kit API. Never reimplement steering, diffusion or reset logic. |

The app consumes kit public entry points. sim may depend on gpu, core and math. Keep math and core usable without WebGPU. Kit never imports app code, no framework dependency in kit and no reverse dependency from gpu to sim. Keep model-specific kernels together in sim until a second solver demonstrates a shared need. Avoid a local engine mirror, deep source imports and application wrappers that just rename kit methods.

## Keep the source readable across packages

- Keep editable .wgsl files beside the solver. Package the same text used for compilation as a browser-safe module plus a source manifest with path, hash and function names. No runtime file-system reads. Preserve original line numbers or provide a mapping. Link Learn to the installed kit version, its TypeScript dispatch and the exact WGSL. Include app-owned display shaders too.
- The solver defines units, bounds, defaults, validation and restart effects once. The app adds labels, grouping, slider suggestions and lesson links using typed keys. Keep Vue reactivity away from GPU handles. Batch edits at tick boundaries.
- Show the complete path in the docs, from sensor-distance slider through kit validation, parameter buffer offset, bind group and invocation to the probe and inspector. Explain why CPU helpers cannot be called from WGSL. Test equivalent formulas with shared fixtures.
- Preserve explicit pass order in the solver. A reader must be able to follow encodeTick to a named shader file without tracing a framework. Maintain a one-page source map for contributors.

See the [solver API](../specs/kit/sim.md) and [workspace decision](decisions/0001-workspace.md).
