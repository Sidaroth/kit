import { expect, it } from 'vitest';
import { diffusionGrid, anchors, host } from '../src/lesson';
import { shaderSource } from '../src/index';

it('tracks the compiled workgroup shape and dispatch', () => {
    const { size } = diffusionGrid(13, 11);
    expect(shaderSource.diffuse).toContain(`@workgroup_size(${size}, ${size})`);
    expect(host.split('\n')[anchors.grid - 1]).toContain(
        `Math.ceil(width / ${size}), Math.ceil(height / ${size})`,
    );
});
it.each([
    [1, 1],
    [8, 8],
    [9, 8],
    [13, 11],
    [16, 16],
])('covers every cell exactly once for %i by %i', (w, h) => {
    const grid = diffusionGrid(w, h);
    const written = [];
    for (let y = 0; y < grid.rows; y++)
        for (let x = 0; x < grid.columns; x++) {
            const lane = grid.invocation(x, y);
            expect(lane.groupX * grid.size + lane.localX).toBe(x);
            expect(lane.groupY * grid.size + lane.localY).toBe(y);
            if (lane.index !== null) written.push(lane.index);
        }
    expect(written).toEqual(Array.from({ length: w * h }, (_, i) => i));
});
it('guards spare lanes before computing the offset', () => {
    const grid = diffusionGrid(13, 11);
    expect(grid.invocation(12, 10).index).toBe(142);
    expect(grid.invocation(13, 0).index).toBeNull();
    expect(grid.invocation(0, 11).index).toBeNull();
    expect(() => grid.invocation(16, 0)).toThrow(RangeError);
    expect(() => diffusionGrid(0, 8)).toThrow(RangeError);
});
