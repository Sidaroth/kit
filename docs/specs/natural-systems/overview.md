# Natural Systems

A 2D-first computational science and graphics lab.

Build a place where a reader can discover a pattern, stop time, follow one decision through the maths and the actual shader, then change the rule and see the result. A clean, full-screen artwork and a readable scientific instrument must be two views of the same running experiment.

## Target demonstration

**The first demonstration** — Load a seeded ring. Pause at a branching trail. Pick agent 42. Show exactly where its three sensors landed, what they read, why it turned, which cell received the deposit and how that cell changes next tick. Jump to the responsible WGSL function. Change sensor distance, repeat the same tick from the same state, then export a clean 4K still. This is the test of the design.

## What to carry forward

Reviewed [Natural.Systems at 192de29](https://github.com/Sidaroth/Natural.Systems/tree/192de29e31943e5f78abcad43184c726f1b6ad15). These observations concern that snapshot. The implementation choices below are proposals.

| Existing code | Decision for the successor |
| --- | --- |
| README points to The Nature of Code. src/system.ts registers ten experiments including random walks, noise, snow, flocking, roses, fractal trees and raycasting. | Keep the browsable collection and hands-on explanations. List only working modules. Load one lazily. |
| src/Modules/Module.ts has setup, update, render and destroy, with a Pixi stage. | Retain the lifecycle. Let kit solvers own GPU resources and encode work without depending on a UI or scene graph. |
| src/modules/IModule.ts and src/components/vue/Sidebar.vue use strings for options. Boids and FractalTrees return empty arrays despite editable properties. | Replace these with typed, tested bindings. Keep the catalogue separate from the controls of the active experiment. Use consistent filename casing on Linux. |
| src/Modules/Boids.ts rebuilds a quadtree each update. src/components/Boid.ts has neighbour lines and wraps against shared world bounds. Spawn coordinates use store dimensions. | Preserve the visual explanations. Make observations selective and separate model bounds from drawing size. Profile clustered flocks before choosing a GPU index. |
| src/Modules/FractalTrees.ts offers random branches, leaves and sway. | Preserve playful randomisation with a visible seed, parameter locks and undo. Allow static, redraw-on-change modules. |

[Teaching Differential Equations](https://github.com/Sidaroth/teaching.differential.equations) gives context for the educational aim. Use guided experiments with immediate feedback.

## The wider collection

The lab is a place to explain algorithms through experiments. Give each lesson a question, a controllable model, a measured quantity, the corresponding source and a reproducible challenge. Ship only usable experiments. These are directions for future additions, in no prescribed release order.

| Area | Example | Teaching question |
| --- | --- | --- |
| Emergence | Physarum, flocking, cellular automata | How does a local choice change a global pattern? |
| Mathematics | Monte Carlo π, numerical integration, fractals | How do sample count, precision and step size affect error? |
| Physics | Gravity, flow, waves, Coulomb fields and Maxwell equations | Which quantities are conserved and when does the approximation break down? |
| Procedural generation | Noise, terrain, hydraulic erosion | Which changes are caused by the seed versus the rules? |
| Graphics | Clip space, ray tracing, anti-aliasing and shader passes | What does each sample contribute to the final pixel? |
| Computer science | Quadtrees, spatial hashing, pathfinding, parallel work | When does partitioning help, and where does it break down? |

Monte Carlo π is a good first maths module. Plot uniform samples in a unit square, count hits inside the quarter circle, chart 4 × hits / samples against π and compare multiple seeds. For a later worker lesson, measure a CPU reference on the main thread and in a Web Worker against WebGPU, including transfer cost and input latency. Keep workers optional. Only introduce a multi-argument pipeline helper if repeated examples reveal a real need.

Use the [roadmap](../../roadmap.md) to distinguish working examples from planned ones. The [framework](simulation-framework.md) describes how new experiments fit.
