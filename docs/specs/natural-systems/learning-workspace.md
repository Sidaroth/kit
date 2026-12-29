# Learning workspace and inspection

## Inspect a decision

Click the canvas to pause and pick an agent within 16 CSS pixels, or choose **Inspect agent** to start with #42. Enter a stable ID and press **Pin** to change it. The nearest visible position wins, then the lowest ID on an exact tie. Clicks in letterboxing are ignored. **Play** follows the selection in a magnified, local view. **Pause** and **Step** retrieve the last completed decision. Restart keeps the pinned ID, clears the sample history and runs the first tick from the seed.

The [overlay](../../../apps/natural-systems/src/AgentGlyph.vue) marks the old position in white and the new position with a pink cross. Dashed rays end at L, F and R. The arrow shows the new heading, the gold arc shows rotation and blue cells show the diffusion neighbourhood. Wrapped rays reappear on the opposite edge. The magnifier keeps the initial position centred and rescales with sensor range. Use the checkboxes to isolate layers.

Read the three sensor values and the decision reason. Expand sensor positions for fractional coordinates. The 3 × 3 table shows old concentration plus fresh deposits before averaging. Its centre is the destination. Changing controls while paused leaves this record intact until the next tick. The latest ten arrows represent sampled decisions, not every tick during playback.

Switch among trails, latest deposit counts and local density (the sum of 5 × 5 counts scaled for display). Optional layers show a 32-cell grid and every 64th agent as a triangle. View changes render without taking a step. Closing the inspector restores clean output. The [readback contract](../kit/sim.md) explains how samples stay aligned with ticks.

The current lab also has an inline lesson and the actual movement, diffusion and inspection shaders. A dedicated reading workspace and checkpoint replay remain planned.

## Learn and Inspect

**Learn is its own page in the workspace.** Use a readable article beside a synchronised specimen view, with a source tab and a draggable divider. Provide full-page reading on mobile. No lesson text painted into the artwork. Keep the original run paused and intact while experimenting. Use a small isolated teaching fixture when memory is tight. Ask explicitly before replacing the original run with lesson settings.

Each lesson starts with a prediction, exposes the smallest useful example, substitutes measured values into an equation, links the actual WGSL and its TypeScript dispatch in kit, and ends with one change to test. Support keyboard navigation, selectable equations with text alternatives and copyable code. Resolve symbols from the exact bundled shader at build time. A missing symbol or outdated lesson fixture fails CI. No separately maintained pseudocode passed off as executing source.

1. **From a pixel to an invocation.** Colour cells by workgroup, inspect global ID, derive the linear index and explain surplus threads on an odd-sized grid.
2. **Why did it turn?** Use the worked sensor example. Increase range so the probe samples a different cell. Predict left, straight or right. Compare predicted and observed headings.
3. **Where does a trail go?** Step the worked cell. Disable decay and deposits. Watch total mass and compare coarse and fine grids.
4. **Why do trails emerge?** Run from a checkpoint with one variable changed. Compare identical tick counts and camera, with locked colour scale. Explain local reinforcement, diffusion and loss. Separate observations from hypotheses.
5. **What makes it fast?** Compare sparse and concentrated deposits. Show why atomic contention and memory traffic matter. Explain how colouring a field differs from changing its values.

**Diagnostic symbols.** Select by stable ID or nearest agent within a screen-space radius using a GPU reduction with deterministic tie-breaking. Pin and follow. Draw a heading arrow, dashed sensor rays, labelled L/F/R sample circles, turn arc, destination cross and highlighted cell stencil. Use distinct shapes and a collapsible legend. Split rays at wrap seams. Offer field, deposit-count, density and grid views. Show a sampled subset for population glyphs. Keep all diagnostics independently switchable and excluded from clean output.

**Trace contract.** For a chosen tick record pre-move position, heading, wrapped sensor coordinates and cell indices, three sampled values, tie bit, chosen branch, new heading, destination, count and concentration before and after. Capture agent data inside the actual movement path, then gather cell data after the relevant dispatch. Tag every reply with tick and generation. While running, throttle readback through a bounded staging buffer. While paused, Step waits for a coherent trace. Keep a short history of scalars. Never read the entire field per frame for inspection.

**Repeat this tick.** Before a teaching step, copy agents, current field, tick, settings, seed and pending inputs to one GPU checkpoint. Restore before each alternative. The other trail buffer and deposit counts are scratch and must be fully overwritten. Reuse memory for sequential A/B when dual runs are expensive. Keep a reference image and both traces. If memory is insufficient offer the small fixture explicitly.

**Developer tools.** Include TypeScript source maps for kit and the app, original WGSL paths and line numbers, GPU object labels, shader compile errors with file and line context, validation scopes and a developer panel with pass order, dispatch dimensions, memory estimates, CPU time, GPU timestamps when supported and actual steps/s. Mark unavailable readings. Add development shader reload with last valid pipeline retained on errors. Never require an in-browser shader editor for v1.
