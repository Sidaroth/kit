import { expect, it } from 'vitest';
import { trailStats } from '../src/emergence';

it('measures the top tenth without rearranging the displayed field', () => {
    const field = new Float32Array(20).fill(1);
    field[1] = 12;
    field[7] = 6;
    expect(trailStats(field)).toEqual({ mass: 36, top: 18, share: 0.5 });
    expect(field[1]).toBe(12);
});
it('distinguishes a uniform trail from an empty grid', () => {
    expect(trailStats(new Float32Array(10).fill(3)).share).toBe(0.1);
    expect(trailStats(new Float32Array(10)).share).toBe(0);
});
it('rejects invalid fields', () => {
    expect(() => trailStats(new Float32Array(9))).toThrow();
    expect(() => trailStats(new Float32Array(10).fill(NaN))).toThrow();
});
