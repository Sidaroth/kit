# Natural Systems roadmap

## Current state

The workspace builds four Kit packages and one private app. Classic Physarum runs on WebGPU with a fixed-step clock, live parameters, seeded restart, fullscreen, a [worked steering lesson](specs/natural-systems/learning-workspace.md#try-the-first-lesson) and an [interactive workgroup map](specs/natural-systems/learning-workspace.md#from-a-pixel-to-an-invocation) with source links and [individual inspection](specs/natural-systems/learning-workspace.md). Click to select or pin an ID, then inspect the actual sensor decision and diffusion inputs. The development GPU smoke page checks diffusion, mass and reset. The [diffusion lesson](specs/natural-systems/learning-workspace.md#where-does-a-trail-go) compares two periodic fields against the Classic rule. [Camera controls](specs/natural-systems/simulation-framework.md#camera-controls-in-classic) and independent output up to UHD are implemented. Independent [world and grid presets](specs/natural-systems/simulation-framework.md#world-and-grid) include a 3840 × 2160 compute grid. The [live profiler](specs/natural-systems/rendering-and-export.md#live-profiler) measures individual GPU passes where supported. Hardware benchmarks are pending. [Single-tick checkpoint replay](specs/natural-systems/learning-workspace.md#checkpoint-replay) supports sequential comparisons. The [fourth lesson](specs/natural-systems/learning-workspace.md#why-do-trails-emerge) compares steering from the same checkpoint over multiple ticks.

## Next work

1. Add [UHD capture](specs/natural-systems/rendering-and-export.md). Keep the [wider collection](specs/natural-systems/overview.md) as future work.

## Delivery order and gates

0. **Workspace in place, packed lesson imports verified. External GPU solver execution pending.** Verify the kit boundary. Inspect the workspace, test existing package exports and agree the minimal solver surface through a tiny standalone consumer. Add only the kit helpers the first tick needs.
1. **Read one tick (implemented in the lab).** Boot the browser lab against the packaged kit solver. Render a small seeded Physarum model using actual compute. Include pause, step, reset, a single agent trace, visible controls for range and turn, the shader reading path and a tiny CPU reference. Verify one tick by hand and with a test. No CPU production fallback.
2. **Make it an instrument.** Complete typed options, presets, camera, fullscreen, brush, glyphs, checkpoint replay, Learn and source links. Demonstrate the first four lessons. Add the static and field-only fixtures to verify isolation.
3. **Make it exportable.** True UHD grid and render, PNG, print, offline sequence, supported video path, device recovery and capacity errors. Run the first demonstration end to end.
4. **Measure and refine.** Finish performance lesson, stress tests, profiling and documentation. Optimise only measured bottlenecks. Keep future simulations out of this release.

**Required checks**

- Tiny CPU oracle versus GPU for one tick, all steering branches, seam samples, wrapped movement, many agents in one cell and non-multiple dispatch dimensions. Use exact integer counts and tolerances for floats. Compare invariants over long chaotic runs.
- Constant field stays constant without decay or sources. A single impulse diffuses symmetrically. Total mass follows decay plus deposits within tolerance. Verify substeps and odd/even buffer parity.
- Pause produces zero mutations. Single-step advances once. Camera, resize, fullscreen, UI edits to colour and still export leave state unchanged. Repeat a tick twice from the same checkpoint.
- Import valid and malformed recipes, test keyboard and touch controls, switch modules repeatedly, recover from unavailable WebGPU and a failed shader edit. Provide a readable explanation and access to static lessons on unsupported devices.
- Decode the exported image and video, verify dimensions, timing, first/last frames, aspect, colours, clean versus annotated layers and cancellation. Include one non-aligned width.
- Run formatting, lint, kit and app TypeScript tests, shader validation and browser integration. Document exact commands. Report skipped GPU or hardware tests explicitly. Include a reproducible sample preset, one traced decision and measured results with the handoff.

## Reading references

- [Jones, Characteristics of Pattern Formation and Evolution in Approximations of Physarum Transport Networks](https://pubmed.ncbi.nlm.nih.gov/20067403/)
- [The Nature of Code](https://natureofcode.com/) for the original collection’s teaching approach
- [WGSL](https://www.w3.org/TR/WGSL/) and [WebGPU](https://www.w3.org/TR/webgpu/) for binding layout, synchronisation and device limits
- [kit](https://github.com/Sidaroth/kit) and [WebCodecs](https://www.w3.org/TR/webcodecs/) for implementation checks against the versions selected
