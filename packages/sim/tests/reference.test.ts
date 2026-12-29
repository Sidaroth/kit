import { expect, it } from 'vitest';
import { referenceTick, specimen } from '../src/reference';

it('wraps the forward ray and includes both arrivals before decay', () => {
    const trace = referenceTick(specimen());
    expect(trace.sensors.map((s) => [s.column, s.row, s.value])).toEqual([
        [8, 1, 2],
        [1, 3, 1],
        [8, 5, 5],
    ]);
    expect(trace).toMatchObject({
        x: 8.5,
        y: 4.5,
        heading: Math.PI / 2,
        count: 2,
        before: 0,
    });
    expect(trace.after).toBeCloseTo((7 / 9) * 0.945);
});
it.each([
    [1, 'Straight'],
    [2, 'Right'],
    [3, 'Left'],
] as const)('changes the choice at range %i', (range, decision) => {
    expect(referenceTick(specimen(range)).decision).toBe(decision);
});
it('matches both possible seeded tie outcomes and gives forward priority', () => {
    expect(referenceTick(specimen(2, [5, 1, 5], 1)).tieBit).toBe(0);
    expect(referenceTick(specimen(2, [5, 1, 5], 1000)).tieBit).toBe(1);
    expect(referenceTick(specimen(2, [5, 5, 5])).decision).toBe('Straight');
});
