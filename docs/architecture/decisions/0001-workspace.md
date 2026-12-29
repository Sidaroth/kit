# 0001 · One workspace for Kit and Natural Systems

**Accepted**

## Context

A sensor change can affect a solver, controls, tests and a lesson. Separate repositories would require coordinated releases or temporary dependency links for one change.

## Decision

[Sidaroth/kit](https://github.com/Sidaroth/kit) owns reusable mathematics, simulation, GPU compute and model implementations. Natural Systems is its first interactive consumer. A second application must be able to install the solver, provide a WebGPU device and advance Physarum without bringing in Vue, browser globals at import time, a canvas, a clock loop or lesson content.

Keep the lab private to the package manager under `apps/`. Use one pnpm lockfile and public package exports. Restrict Lerna release discovery to `packages/*`. Preserve the legacy experiments separately.

## Consequences

One review can cover a complete change. Workspace linking can conceal broken package contents, so verify packed exports outside the workspace before release. Private package flags prevent package publication but do not change repository visibility. Revisit a separate repository if the application needs distinct access controls or ownership.
