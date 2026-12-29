# Architecture

Natural Systems runs a Vue application in [apps/natural-systems](../../apps/natural-systems). Its first experiment runs entirely in the browser. Kit provides the simulation libraries.

## Follow a Classic tick

1. [App.vue](../../apps/natural-systems/src/App.vue) uses the [fixed-step clock](../../packages/core/src/sim/fixedSteps.ts) to determine how many ticks fit the elapsed time. Pausing stops advancement. Step executes one tick.
2. [lab.ts](../../apps/natural-systems/src/lab.ts) encodes those ticks and draws the latest field in the same submission.
3. [The solver](../../packages/sim/src/index.ts) clears the count buffer, dispatches [movement](../../packages/sim/src/move.wgsl), dispatches [diffusion](../../packages/sim/src/diffuse.wgsl) and swaps field handles.
4. [The palette](../../apps/natural-systems/src/display.wgsl) converts concentration to colour without editing the simulation. Vue never receives the full field.

## Follow one control

Changing sensor distance updates the app's `range` value. The settings watcher calls `configure`, which validates the batch and writes the distance as an f32 at byte 8 after the two u32 grid dimensions. In movement bind group 0, binding 0, `sense` reads `settings.range` to place each sensor. The change affects the next tick. See the [model specification](../specs/natural-systems/physarum.md) for the target trace.

## Development

Keep packages/math, packages/core, packages/gpu, packages/sim and apps/natural-systems under one root. Keep the legacy Natural.Systems repository intact. Every project declares direct dependencies, with workspace:* for local libraries. No source aliases across package boundaries. A change to a kernel, its parameter controls and a lesson belongs in one review. Maintain one lockfile, pnpm pin, TypeScript, formatter, lint and test toolchain. Scope Vue and Vite to the app. Keep Lerna limited to packages/* and the existing versioning policy. App deployment and library publication remain independent. Before any release, check the package allowlist and confirm an app-only edit cannot bump libraries.

Use pnpm install --frozen-lockfile, pnpm build, pnpm check, pnpm test and pnpm lint, plus pnpm lab for interactive development. Keep a browser smoke test without Node globals and an isolated consumer test for built packages. Group maintenance PRs by compatible toolchain. Add dependency automation only after checking existing configuration. Keep breaking upgrades separate. Do not deploy from the setup task.

See [package boundaries](package-boundaries.md) and [decisions](decisions/README.md).
