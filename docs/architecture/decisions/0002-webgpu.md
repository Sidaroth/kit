# 0002 · TypeScript and direct WebGPU

**Accepted**

## Context

The earlier CPU simulations became expensive at large populations. The lab must make the GPU work visible to a reader while reusing the TypeScript libraries.

## Decision

Use strict TypeScript, direct WebGPU and handwritten WGSL. Use Vue and Vite in Natural Systems only. This supersedes the proposed Rust/wgpu host to avoid maintaining parallel maths and simulation libraries. Keep a desktop shell or native backend as a later decision. Preserve GPU compute from the first working slice. TypeScript coordinates dispatches, edits and small reads. It never iterates the live population or field per frame.

## Consequences

The browser needs a compatible GPU adapter. Keep explanatory material available when compute is unavailable. A small CPU reference can verify equations. It must stay outside the production tick loop. Reconsider Rust or Wasm if profiling identifies a CPU bottleneck or a native requirement. Measure GPU work separately before changing the host language.
