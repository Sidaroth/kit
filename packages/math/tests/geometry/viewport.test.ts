import { expect, it } from 'vitest';
import { cameraRect, fitViewport, zoomAt } from '@geometry/viewport';
const world = { width: 1280, height: 720 };
const fit = cameraRect(world, 1);
it('rejects bars and excludes the right and bottom boundaries', () => {
    const tall = fitViewport(fit, { width: 640, height: 640 });
    expect(tall.toWorld(0, 139)).toBeNull();
    expect(tall.toWorld(0, 140)).toEqual({ x: 0, y: 0 });
    expect(tall.toWorld(0, 500)).toBeNull();
    const wide = fitViewport(fit, { width: 1800, height: 720 });
    expect(wide.toWorld(259, 0)).toBeNull();
    expect(wide.toWorld(1540, 0)).toBeNull();
});
it('preserves the pointed cell across zoom and UHD resize', () => {
    const anchor = fitViewport(fit, world).toWorld(320, 540)!;
    const camera = zoomAt(world, fit, 4, anchor);
    expect(
        fitViewport(camera, { width: 3840, height: 2160 }).toWorld(960, 1620),
    ).toEqual(anchor);
    expect(zoomAt(world, camera, 1, anchor)).toEqual(fit);
});
it('clamps panning to the world', () => {
    expect(cameraRect(world, 2, { x: -50, y: 500 })).toMatchObject({
        x: 0,
        y: 360,
    });
});
it('rejects invalid dimensions and zoom', () => {
    expect(() => cameraRect(world, NaN)).toThrow(RangeError);
    expect(() => fitViewport(fit, { width: 0, height: 5 })).toThrow(RangeError);
});
