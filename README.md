# @sidaroth/kit

[Documentation](docs/README.md) · [Roadmap](docs/roadmap.md) · [Contributing with agents](AGENTS.md)

A lightweight, dependency-free toolkit for **math**, **simulation**, and **rendering** workflows — designed for projects that need raw performance without the bloat of a full engine.

The core idea behind this repo is to create a collection of low-level primitives for simulations and rendering — things you can build on top of, not frameworks that make choices for you.

---

## Overview

`@sidaroth/kit` is a **monorepo** built around modular packages that share a common design philosophy:
- **No dependencies** in core packages
- **Clean TypeScript design**, strict typing, and small bundles
- **Predictable, not magical** - all functions behave transparently with no hidden side effects.
- **Data-oriented where possible** - easy to interop with WebGL, Pixi, or compute pipelines.
- **Balance clarity and performance** - readable code that’s still fast enough for real-time use
- **Protect users from pitfalls** - immutable or read-only outputs where mutation is unsafe.
- **Testable** - built with repeatability and isolation in mind so results are consistent and verifiable by tests. Aims for 100% coverage.
- **Lazy** - internal state (like area, centroid, or length) is recalculated only when accessed, avoiding unnecessary work while maintaining correctness.
- **Easy to integrate** into game engines, graphics pipelines, or compute workloads

## Workspace

| Package | Role |
| --- | --- |
| [@sidaroth/math](docs/specs/kit/math.md) | Geometry, vectors, scalar and angle helpers |
| [@sidaroth/core](docs/specs/kit/core.md) | Fixed-step timing, spatial indexing and pooling |
| [@sidaroth/gpu](docs/specs/kit/gpu.md) | WebGPU buffers and shader diagnostics |
| [@sidaroth/sim](docs/specs/kit/sim.md) | Physarum solver and compute shaders |
| [Natural Systems](docs/specs/natural-systems/overview.md) | Interactive lab and shader lessons |

---

## Development

### Requirements
- **Node.js 22.12+ or 24**
- **pnpm** 10.28.2
- **TypeScript 5.9+**

### Commands

Run from the root:
```bash
# install all workspaces
pnpm install

# build all packages
pnpm build

# run tests for all packages
pnpm test

# watch + rebuild during development
pnpm dev
```

Each package defines its own build, test, and bench scripts, but they can also be orchestrated through Lerna.

## Tooling
* TypeScript
* Bundler: tsup
* Testing: vitest
* Linting: oxlint
* Formatting: prettier

## License

MIT © Christian Holt (@sidaroth)
## Natural Systems

The private Vue lab in [apps/natural-systems](apps/natural-systems) uses Kit's public package exports.
Use Node 22.12+ or Node 24 and pnpm 10.28.2 for workspace development.

```sh
pnpm install --frozen-lockfile
pnpm lab
```

Open the printed localhost address with WebGPU enabled. The Classic example starts with
80,000 seeded agents and a 1280 × 720 field. Space toggles play, period steps once and F
opens the canvas fullscreen when focus is outside the controls. Changing the viewport
does not resize the field. Restart reuses the seed and current parameters.

Choose **World & grid** to set world dimensions and simulation resolution separately.
For UHD computation select **3840 × 2160** under **Simulation grid** and apply the restart.
You can leave **Output** on Auto. Run `pnpm lab` and open `/smoke.html?uhd` for the
[full-grid check](apps/natural-systems/verify-grid.js). This development test reads all
8,294,400 output cells once and needs extra staging memory. Normal rendering stays on the GPU.

### Inspect an agent

Click a trail to pause and select the nearest agent, or choose **Inspect agent** and pin a numeric ID.
Press **Step** to see a single decision or **Play** to follow it. Compare the sensor readings
and the 3 × 3 concentration calculation. Toggle deposits, density, grid and sampled agents independently.
See the [inspector guide](docs/specs/natural-systems/learning-workspace.md).

### Repeat a tick

Open **Checkpoint replay** and choose **Save & step**. Reduce **Trail retained** to 50%,
then choose **Replay with edits**. Compare the two trail concentrations under **Agent trace**.
**Replay original** restores the saved sliders and repeats the same tick. See the
[replay guide](docs/specs/natural-systems/learning-workspace.md#checkpoint-replay).

Choose **Learn → Trail emergence** to compare straight travel and trail following
over up to 192 ticks. The [fourth lesson](docs/specs/natural-systems/learning-workspace.md#why-do-trails-emerge)
uses a separate WebGPU checkpoint.

### Read a tick

1. [The clock](packages/core/src/sim/fixedSteps.ts) converts elapsed seconds into 60 Hz ticks.
2. [The lab](apps/natural-systems/src/lab.ts) owns the device, encoder, submission and display.
3. [The solver](packages/sim/src/index.ts) clears counts and dispatches [movement](packages/sim/src/move.wgsl)
   and [diffusion](packages/sim/src/diffuse.wgsl), then swaps the field buffers.
   Positions are in cells in this first example. The agent stride is 16 bytes
   (two f32 coordinates, f32 heading, u32 random state). Angles use radians, positive clockwise.
4. [The palette](apps/natural-systems/src/display.wgsl) reads the latest field without advancing it.

The GPU and simulation packages are private while their APIs evolve. Re-run pnpm lab
after library or WGSL changes to regenerate packaged shader strings and rebuild dependencies.
Vue edits use Vite hot reload. The shader reader displays the compiled input text.

For a clean verification run pnpm build, pnpm check, pnpm test and pnpm lint in that order.
With the development server running, open /smoke.html to verify the 5 × 5 GPU impulse,
second-tick mass, seeded reset and inspection against CPU fixtures. This page is a development-only test.
