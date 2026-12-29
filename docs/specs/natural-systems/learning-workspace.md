# Learning workspace and inspection

## Inspect a decision

Click the canvas to pause and pick an agent within 16 CSS pixels, or choose **Inspect agent** to start with #42. Enter a stable ID and press **Pin** to change it. The nearest visible position wins, then the lowest ID on an exact tie. Clicks in letterboxing are ignored. **Play** follows the selection in a magnified, local view. **Pause** and **Step** retrieve the last completed decision. Restart keeps the pinned ID, clears the sample history and runs the first tick from the seed.

The [overlay](../../../apps/natural-systems/src/AgentGlyph.vue) marks the old position in white and the new position with a pink cross. Dashed rays end at L, F and R. The arrow shows the new heading, the gold arc shows rotation and blue cells show the diffusion neighbourhood. Wrapped rays reappear on the opposite edge. The magnifier keeps the initial position centred and rescales with sensor range. Use the checkboxes to isolate layers.

Read the three sensor values and the decision reason. Expand sensor positions for fractional coordinates. The 3 × 3 table shows old concentration plus fresh deposits before averaging. Its centre is the destination. Changing controls while paused leaves this record intact until the next tick. The latest ten arrows represent sampled decisions, not every tick during playback.

Switch among trails, latest deposit counts and local density (the sum of 5 × 5 counts scaled for display). Optional layers show a 32-cell grid and every 64th agent as a triangle. View changes render without taking a step. Closing the inspector restores clean output. The [readback contract](../kit/sim.md) explains how samples stay aligned with ticks.

## Where does a trail go?

Choose **Learn → Diffusion and decay**. The [field lesson](../../../apps/natural-systems/src/FieldLesson.vue) starts two periodic grids (5 × 5 and 11 × 11) with a single impulse of 9. Both advance together. Select a cell to see the nine inputs for its next value, including any fresh deposit. The maps show current values with a shared square-root brightness scale that saturates at 2. The smaller field fills sooner because the Classic averaging window spans a larger fraction of its width. These are distinct discrete grids with no physical length calibration.

Predict the total, then step once at 90% retention. Each of nine cells receives 0.9, leaving 8.1 in each field. Enable repeated deposits of 9 and step again for (8.1 + 9) × 0.9 = 15.39. Disable decay and deposits, reset and check that each field keeps its original mass through several steps. The one-second loss uses 60 ticks of compounded retention on the original trail. Reset preserves the settings. The isolated TypeScript example works without WebGPU. The development smoke test compares every cell against the real shader using a stationary agent.

## From a pixel to an invocation

Choose **Learn → GPU invocations**. The [interactive grid](../../../apps/natural-systems/src/InvocationLesson.vue) illustrates the diffusion dispatch without running a second simulation. Each colour represents one 8 × 8 workgroup. Arrow keys and clicks select a global ID. Predict whether it writes, then follow **Dispatch**, **Bounds check** and **Write** to the exact TypeScript and WGSL lines.

The 13 × 11 field starts with 143 cells and 256 invocations. Select (13, 10) and increase the width to 14. The global ID stays fixed, but the invocation now writes index 153 at byte offset 612. Striped squares return before accessing storage. Change both dimensions to 16 to remove all surplus invocations.

## Try the first lesson

**Learn →** pauses the simulation. Choose **Worked example** or **Explain this tick** from the inspector for the selected agent. **Back to lab** leaves the original run paused, with the same controls and selection. Lab shortcuts are inactive during the lesson. Drag the vertical divider or focus it and use the arrow keys. Narrow screens stack the field and text.

**Why did it turn?** starts with two coincident agents at (8.5, 3.5) facing east. The 9 × 7 field wraps. At range 2 the left, forward and right readings are 2, 1 and 5. Predict right. Both agents turn 90° and reach (8.5, 4.5). The old neighbourhood contains 5 units, and both agents add 1. The destination receives 7 / 9 × 0.945 = 0.735. Try range 1 for straight and range 3 for left. The [reference](../../../packages/sim/src/reference.ts) starts over from the same field each time. It also works without WebGPU. A pinned agent uses its saved GPU trace and applied settings instead.

Select a stage and **Source** to see the relevant line in the shader. The file buttons include the TypeScript dispatch, inspection shader and CPU example. [Build-time anchors](../../../packages/sim/shaders.mjs) check the source used by the solver. Run `pnpm lab` and open `/smoke.html` to compare all three ranges and seeded ties against WebGPU.

## Why do trails emerge?

Choose **Learn → Trail emergence**. Predict which field will concentrate a larger fraction of its trail in its densest tenth of cells. The [experiment](../../../apps/natural-systems/src/EmergenceLesson.vue) runs on WebGPU in isolation. It leaves your paused lab and its checkpoint intact. Both runs use the same full-world view and colour scale.

The solver scatters agents with seeded random headings, lets them travel straight for eight ticks and saves a checkpoint. A continues straight and B changes only the magnitude of each turn. Try 0° as a control, then 22.5° after 1, 32, 96 and 192 additional ticks. Compare the spatial patterns and follow **View turn**, **View deposit** and **View decay** to the executed WGSL.

The periodic average preserves total mass before decay. Each tick therefore leaves approximately 0.945 × (previous total + 4,800) units regardless of the paths taken. The bars show how much of that total resides in the 5,760 cells with highest concentration, ranked separately for each field. A difference below one percentage point counts as about equal for this prediction. Inspect the pictures too. Concentration alone cannot distinguish a network from a single dense patch.

## Checkpoint replay

**Save & step** pauses, saves the state before the next tick and runs that tick. Each replay starts from the same GPU checkpoint. The lab keeps the reference and latest result, including 480 × 270 thumbnails, settings and traces for the pinned agent (default 42). It recalls the camera and display settings. Auto output can still adapt to a resized window.

Try changing only **Trail retained**. Predict which sensor values will change. Choose **Replay with edits** and expand both traces. The agent senses the previous field, so its decision and destination stay the same on this tick. Retention scales the new concentration after movement. A later tick can sense that difference. **Replay original** restores the saved settings. Step or play to continue from either result.

**Replace & step** starts a new comparison. Discard, restart, a successful domain change or leaving the page releases the checkpoint. It lasts for one session. There is no timeline of edits or portable save file. See the [solver contract](../kit/sim.md#checkpoint-replay).

## Future lessons and tools

The remaining lessons and full developer panel below are planned.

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

**Developer tools.** Include TypeScript source maps for kit and the app, original WGSL paths and line numbers, GPU object labels, shader compile errors with file and line context, validation scopes and a developer panel with pass order, dispatch dimensions, memory estimates, CPU time, GPU timestamps when supported and actual steps/s. Mark unavailable readings. Add development shader reload with last valid pipeline retained on errors. Never require an in-browser shader editor for v1.
