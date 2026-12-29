import { expect, it } from 'vitest';
import { fieldStep, trailImpulse } from '../src/field';

it('spreads one impulse over nine cells and leaves the input intact', () => {
    const start = trailImpulse(5);
    const step = fieldStep(start, 0.9, 0);
    expect(start.values[12]).toBe(9);
    expect([...step.next.values].filter(Boolean)).toEqual(Array(9).fill(0.9));
    expect(step.after).toBeCloseTo(8.1);
    expect(fieldStep(step.next, 0.9, 9).after).toBeCloseTo(15.39);
});
it.each([5, 11] as const)(
    'conserves mass across periodic edges on a %i-cell side',
    (size) => {
        let field = trailImpulse(size);
        field.values.fill(0);
        field.values[0] = 9;
        const first = fieldStep(field, 1, 0);
        expect(first.next.values.at(-1)).toBe(1);
        expect(first.neighbourhood(0)[0].cell).toBe(size * size - 1);
        for (let i = 0; i < 40; i++) {
            const step = fieldStep(field, 1, 0);
            expect(step.after).toBeCloseTo(9, 10);
            field = step.next;
        }
    },
);
it('adds before averaging, then applies retention once', () => {
    const start = trailImpulse(5);
    expect(fieldStep(start, 0.5, 9).next.values[12]).toBe(1);
    expect(fieldStep(start, 0, 9).after).toBe(0);
    expect(() => fieldStep(start, NaN, 0)).toThrow(RangeError);
    expect(() => fieldStep(start, 1, -1)).toThrow(RangeError);
});
