# Simulation framework

**Current scope.** One experiment runs with a configurable world and trail grid, four live sliders, pause, step, restart and canvas fullscreen. [Camera controls](../../../apps/natural-systems/src/camera.ts) and canvas resolution are independent of the solver. The following contract describes the target framework. Keep the first implementation small until another model exercises it.

## World and grid

[World & grid](../../../apps/natural-systems/src/DomainControls.vue) has separate 16:9 presets for the world (640 × 360 through 7680 × 4320 units) and simulation grid (640 × 360 through 3840 × 2160 cells). Both default to 1280 × 720. Changing a selection previews cell spacing and field memory. **Apply and restart** pauses, allocates the replacement, fits the camera and restarts from seed 42 with the same agent count, pin, live settings and playback state. The output setting stays independent. The old buffers remain allocated during replacement, so peak memory can exceed the displayed field estimate. A rejected allocation preserves the previous model when the device remains available.

At a fixed world size the initial positions and distance travelled per tick stay fixed across grids. Changing the world scales the seeded ring, while stride and sensor distance stay in world units. The Classic diffusion neighbourhood remains three cells wide. Finer cells therefore change both the sampled field and how far trail spreads per tick.

## Camera controls in Classic

Zoom from 1× to 16× with the wheel at the pointer or the buttons about the centre. Drag to pan within the world. With the canvas focused, use + and − to zoom, arrows to pan by 10% of the current view and 0 to fit. Touch users can zoom with the buttons and drag while zoomed. Click or tap to inspect. A drag of four CSS pixels or more suppresses picking. Agent picking excludes letterboxing and off-camera candidates. The 16 CSS pixel radius is converted to world units at the current zoom.

The camera rectangle uses world units. Cell width equals world width divided by grid width. The fitted CSS viewport and backing store share the same aspect ratio, so pointer conversion can invert the fitted CSS scale directly. The display pass transforms backing pixel centres into the same camera rectangle. Learn preserves the camera and leaves the run paused. The [smoke test](../../../apps/natural-systems/verify-camera.js) compares seeded agent traces with and without a view change.

## Natural Systems experiment adapter

Start with a registry of factories and a small instance contract. The following is a responsibility list, not a requirement to create a trait for each row.

| Operation | Responsibility |
| --- | --- |
| describe / create | Stable model ID, version, controls, presets, lessons and optional capabilities. Allocate only after checking adapter limits. |
| apply / reset | Validate an edit batch atomically. Report live, redraw, restart or reallocate impact before committing. Reset from a seed. |
| encodeTick | Optional. Record one fixed step into the supplied encoder. Kit solver chooses pass order and swaps. Host submits. |
| encodeView | Draw any camera to a supplied target, including offscreen export. Never advance state here. |
| inspect | Optional bounded asynchronous probe with tick, model generation and selection ID. Discard stale replies. |
| release | Drop resources, invalidate pending work, disconnect handlers. Handle device loss with a clear recovery offer. |

Only the app adapter participates in the gallery lifecycle. No central switch on model names outside registration. No universal particle struct, ECS, node editor or general render graph in v1. Add a test-only static Mandelbrot view with no tick or agent buffer and a tiny field-only diffusion fixture. They must use the same controls, camera and capture without edits to the host. This is the extensibility check.

## Four independent quantities

| Quantity | Starting example | What changing it means |
| --- | --- | --- |
| World extent | 1920 × 1080 world units | Physical space, density and distances. Explicit reset. Offer larger worlds independently. |
| Trail grid | 1920 × 1080 cells, also true 3840 × 2160 | Numerical resolution. Show cell spacing and memory cost. Explicit restart in v1. |
| Camera and viewport | Fit world, pan, zoom, reset | Only which region is seen. Preserve aspect ratio and letterbox by default. |
| Output | Window device pixels, 4K UHD or custom offscreen | Sampling and drawing only. Independent of layout, browser zoom and device pixel ratio. |

Store positions, speed, sensor range and future boid perception in world units. A boid moving at 60 units/s crosses a 1920-unit world in 32 seconds at both 480p and 4K. Provide a separate minimum marker size in screen pixels for legibility. Marker size never changes collision radius. Resizing, docking, fullscreen and capture must leave the tick, RNG, grid, agent count and trajectories alone.

Map pointer → canvas backing pixels → inverse camera → world. Reject letterbox clicks. Map world to cell with floor(position / cellSpacing), after applying the boundary rule. Use cell centres for display. Support square cells first, validate matching aspect ratios. Label a 4K render of a smaller field accurately. Offer nearest-cell and smooth viewing. Rendering cannot recover missing field detail.

**Clock** — Fixed 1/60 s model ticks, independent presentation cadence, speed multiplier, pause and exact single step. Bound interactive catch-up and show any lost wall time. Reset wall-time accumulation after tab suspension. Never enlarge dt to hide a slow GPU. Batch multiple ticks with distinct per-tick uniform offsets or separate submissions. A queued buffer write must not overwrite parameters for earlier encoded ticks.

## The workspace

Open directly into the last valid experiment or a beautiful running default. A slim transport bar holds model, preset, play/pause, step, reset, speed, current tick and fullscreen. Keep the canvas central. Use one resizable side dock with Controls, Inspect and Capture. Learn opens a dedicated reading workspace. Narrow screens switch between views with the same live session. Restore scroll, camera and selection on return. Avoid permanent floating cards covering the field.

**Controls.** Group by Behaviour, Population, Field, Appearance and Advanced. Use sliders paired with exact numeric inputs, units, keyboard steps, value reset, a changed indicator and an explanation link. Allow typing beyond the suggested slider range inside hard safety limits. Collapse advanced controls by default. Use progressive previews when dragging, one undo record per gesture, and one Apply action for pending restart edits. Never restart during a drag. Show the effective value and dependent cost, including grid memory and substeps.

| Control | Suggested interaction | Effect |
| --- | --- | --- |
| Sensor angle, range, turn rate, speed, jitter | Degrees, world units, degrees/s, units/s, degrees/tick | Next tick |
| Diffusion, decay, deposit | Show r, half-life and mass per tick alongside inputs | Next tick |
| Seed, spawn shape, population, extent, grid | Exact input, reseed, lock, cost preview | Explicit restart |
| Exposure, gradient stops, gamma, glow, marker size | Live preview even while paused | Display only |
| Trail brush, eraser, probe, pan | Exclusive tools, visible brush radius in world units | Logged world edits or view actions |

Each descriptor needs stable ID, type, label, default, units, valid range, UI step, group, impact, help ID and optional shader symbol. Example — sensor.distance maps to sensor_distance_world in the GPU parameter block and to sensor_position in the lesson. Test that each exposed control changes its intended value. Show a reason for disabled controls. A model may supply bespoke editors for curves, gradients or matrices.

Save named presets locally and import/export validated JSON containing schema version, model version, seed, world, grid, settings and appearance. Give unknown or incompatible IDs a readable error. Distinguish a **recipe** (restart), a **replay** (recipe plus tick-stamped edits and brush samples) and a **checkpoint** (exact live state). Undoing a live parameter edit restores a value going forward. Rewinding history requires restoring a checkpoint or replaying. Promise reproducibility within tested tolerances, never cross-device bit identity for floating-point trajectories.

**Fullscreen.** F toggles fullscreen, H hides chrome independently, Space pauses, period steps, Home fits, Escape exits cleanly. Ignore shortcuts during text input. Include touch controls and an accessible reveal handle. Use browser fullscreen from a user action, with in-window focus mode if denied. Restore the original dock and focus on exit. Honour reduced motion in UI, provide a start-paused setting and never rely on colour alone.

## How the next experiments fit

| Candidate | What it adds locally | What stays shared |
| --- | --- | --- |
| Boids | Separate old/new state, GPU cell counts, prefix sum, scatter, neighbour search, wrap-aware distances and force arrows. Track worst bucket, candidate counts and dense worst cases. | World, camera, tick, pinning, lessons, capture |
| Reaction–diffusion / cellular automata | Two-channel or integer fields, stencils and model-specific boundaries | Grid helpers, swaps, brushes and field views |
| Mandelbrot / Julia / fractal trees | On-demand fragment evaluation or generated geometry. Treat deep zoom precision as a separate problem. | View transforms, controls, export and source reader |
| Flow, weather and erosion | Multiple fields, iterative pressure solves or stability-limited substeps. Document units, conservation checks and limitations. Start with an idealised 2D flow. | Clock, pass timing, probes, field displays |
| Optional 3D | A height-field or extruded trail view first. Use a separate camera and renderer. Evaluate Three.js in a browser-only spike using a bounded, downsampled snapshot if needed. | Same model and tick. No 3D dependencies loaded by the 2D path. |

Do not assume Three.js can directly consume a kit-managed WebGPU buffer. Prove shared resource ownership or measure transfer cost before deciding. A direct WebGPU mesh view may be simpler. Keep 3D projection distinct from a 3D solver. Any future nacreous-cloud forecast needs observed atmospheric data and validation. A pretty flow simulation alone cannot provide that.

See [Core](../kit/core.md) for timing and [rendering](rendering-and-export.md) for output requirements.
