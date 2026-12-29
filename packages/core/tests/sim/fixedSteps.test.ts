import { expect, it } from 'vitest';
import { fixedSteps } from '@sim/fixedSteps';

it.each([30, 60, 144])('takes sixty ticks per second at %i Hz', (hz) => {
    const clock = fixedSteps();
    let count = 0;
    for (let frame = 0; frame < hz; frame++) count += clock.advance(1 / hz);
    expect(count).toBe(60);
});

it('drops time after a stall and clears partial ticks on reset', () => {
    const clock = fixedSteps();
    expect(clock.advance(5)).toBe(4);
    expect(clock.advance(1 / 120)).toBe(0);
    clock.reset();
    expect(clock.advance(1 / 120)).toBe(0);
});
