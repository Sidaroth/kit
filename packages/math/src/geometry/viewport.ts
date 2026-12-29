import { clamp } from '../utils/scalar';

type Extent = { width: number; height: number };
type Position = { x: number; y: number };

// A camera is the visible rectangle in world units. Zoom 1 fits the world.
export function cameraRect(
    world: Extent,
    zoom: number,
    origin: Position = { x: 0, y: 0 },
) {
    if (
        ![world.width, world.height, zoom, origin.x, origin.y].every(
            Number.isFinite,
        ) ||
        world.width <= 0 ||
        world.height <= 0 ||
        zoom < 1
    )
        throw new RangeError('Invalid camera geometry');
    const width = world.width / zoom,
        height = world.height / zoom;
    return {
        x: clamp(origin.x, 0, world.width - width),
        y: clamp(origin.y, 0, world.height - height),
        width,
        height,
        zoom,
    };
}

export function zoomAt(
    world: Extent,
    camera: ReturnType<typeof cameraRect>,
    zoom: number,
    anchor: Position,
) {
    // Preserve the pointer's fractional position within the new rectangle.
    return cameraRect(world, zoom, {
        x: anchor.x - ((anchor.x - camera.x) * camera.zoom) / zoom,
        y: anchor.y - ((anchor.y - camera.y) * camera.zoom) / zoom,
    });
}

export function fitViewport(
    camera: ReturnType<typeof cameraRect>,
    viewport: Extent,
) {
    if (
        ![viewport.width, viewport.height].every(
            (n) => Number.isFinite(n) && n > 0,
        )
    )
        throw new RangeError('Invalid viewport size');
    const scale = Math.min(
        viewport.width / camera.width,
        viewport.height / camera.height,
    );
    const left = (viewport.width - camera.width * scale) / 2;
    const top = (viewport.height - camera.height * scale) / 2;
    function toWorld(x: number, y: number) {
        if (
            x < left ||
            y < top ||
            x >= left + camera.width * scale ||
            y >= top + camera.height * scale
        )
            return null;
        return {
            x: camera.x + (x - left) / scale,
            y: camera.y + (y - top) / scale,
        };
    }
    return { scale, left, top, toWorld };
}
