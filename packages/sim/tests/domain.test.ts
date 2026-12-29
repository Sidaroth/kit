import { it, expect } from 'vitest';
import { classicDomain } from '../src/domain';
const hd = { width: 1280, height: 720 };
const uhd = { width: 3840, height: 2160 };
it('defaults to one unit per cell', () =>
    expect(classicDomain(hd).cellSize).toBe(1));
it('separates travel distance from grid memory', () => {
    expect(classicDomain(uhd, hd)).toMatchObject({
        cellSize: 1 / 3,
        cells: 8294400,
        fieldBytes: 99532800,
    });
    expect(classicDomain(hd, uhd)).toMatchObject({
        cellSize: 3,
        fieldBytes: 11059200,
    });
});
it.each([
    { width: 0, height: 0 },
    { width: 12.5, height: 9 },
    { width: 1920, height: 1200 },
])('rejects invalid geometry %j', (world) => {
    expect(() => classicDomain(hd, world)).toThrow(RangeError);
});
