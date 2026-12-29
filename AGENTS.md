# Working in Kit

## Before changing code

Read [the docs index](docs/README.md), [package boundaries](docs/architecture/package-boundaries.md) and the specification for the affected feature or package. Check [the roadmap](docs/roadmap.md) for implementation status. Inspect the current code and tests before treating a target as implemented. Follow the current task when it changes a requirement and update its canonical spec in the same change.

## Keep responsibilities clear

- Use pnpm workspaces and public exports. Declare direct local dependencies with `workspace:*`. Keep Vue, the canvas, input, presentation and lessons in `apps/natural-systems`.
- Put pure numerical operations in math, reusable simulation primitives in core, WebGPU resource helpers in gpu and model logic in sim. Keep math and core independent of browser and GPU APIs. Kit libraries must remain usable without the lab.
- Let the caller own the device and submission. Keep the compute passes and model buffers with the solver. Avoid full-field or per-agent readbacks in normal rendering.
- Implement a concrete experiment before generalising. Extract shared code when a second use or a tested boundary justifies it. Keep legacy examples separate.

## Make the computation teachable

Use explicit names and units, small functions and comments that explain invariants. Edit the original WGSL beside the solver. The generated TypeScript shader module is build output. Keep the lesson reader tied to the compiled input. Explain changes to equations, ordering, bindings or coordinate conventions in the relevant spec. Preserve a readable reference when optimising and compare results before claiming a speedup.

## Verify and document

- Use the pinned pnpm version. For a fresh workspace run `pnpm install --frozen-lockfile` and `pnpm build` before checks that consume built exports. Run relevant tests, `pnpm check`, `pnpm test` and `pnpm lint` for code changes.
- For shader or dispatch changes run `pnpm lab` and open `/smoke.html` on the development server in a WebGPU browser. Check the affected interaction and numerical result. Distinguish software GPU verification from hardware measurements.
- For documentation changes verify relative links, paths, public names and examples. Keep status in the roadmap, behaviour in specs and significant trade-offs in [decision records](docs/architecture/decisions/README.md). Maintain links from the docs index.
- Report what changed, how to run it, what was verified and any remaining gaps. Keep publishing, deployment and migrations separate from ordinary implementation work.
