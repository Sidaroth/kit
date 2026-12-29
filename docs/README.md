# Kit documentation

These pages are the canonical specifications. Update them with the code when behaviour or intent changes. A standalone export is a snapshot.

Start with [the roadmap](roadmap.md) for delivery status, [architecture](architecture/overview.md) for the path of a tick, or [package boundaries](architecture/package-boundaries.md) to decide where a change belongs.

## Natural Systems

[Cloudflare deployment and verification](lab-deployment.md)

| Question | Specification |
| --- | --- |
| What should the lab teach? | [Overview and experiment catalogue](specs/natural-systems/overview.md) |
| What does an agent do? | [Physarum models and equations](specs/natural-systems/physarum.md) |
| How do experiments share a workspace? | [Lifecycle, controls, clock and coordinates](specs/natural-systems/simulation-framework.md) |
| How can a reader explain a decision? | [Learning workspace and inspection](specs/natural-systems/learning-workspace.md) |
| How do we render, record and measure? | [Rendering and export](specs/natural-systems/rendering-and-export.md) |

## Kit packages

- [Math](specs/kit/math.md) owns numerical and geometric operations.
- [Core](specs/kit/core.md) owns reusable simulation primitives.
- [GPU](specs/kit/gpu.md) owns WebGPU resource and shader helpers.
- [Sim](specs/kit/sim.md) owns the models and their computation.

## Decisions and contributions

Read [the decision log](architecture/decisions/README.md) for trade-offs and [the contributor instructions](../AGENTS.md) for the workflow. The [root README](../README.md) covers installation and launching the lab. Requirements describe target behaviour unless marked as implemented.
