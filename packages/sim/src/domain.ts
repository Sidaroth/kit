export type Extent = { width: number; height: number };

// Classic uses square cells. The field and the world need not have the same size.
export function classicDomain(grid: Extent, world: Extent = grid) {
    const dimensions = [grid.width, grid.height, world.width, world.height];
    if (
        !dimensions.every(
            (value) =>
                Number.isSafeInteger(value) && value > 0 && value <= 2 ** 24,
        )
    )
        throw new RangeError(
            'Use positive integer extents representable in f32.',
        );
    if (grid.width * world.height !== grid.height * world.width)
        throw new RangeError(
            'World and grid aspect ratios must match for square cells.',
        );
    const cells = grid.width * grid.height;
    return {
        world: { ...world },
        grid: { ...grid },
        cellSize: world.width / grid.width,
        cells,
        fieldBytes: cells * Float32Array.BYTES_PER_ELEMENT * 3,
    };
}
export type Domain = ReturnType<typeof classicDomain>;
