// Match the 2D diffusion dispatch. Z is always zero in this lesson.
const size = 8;

export function diffusionGrid(width: number, height: number) {
    if (![width, height].every((n) => Number.isInteger(n) && n > 0))
        throw new RangeError('Expected positive integer cell dimensions');
    const groupsX = Math.ceil(width / size);
    const groupsY = Math.ceil(height / size);
    const columns = groupsX * size;
    const rows = groupsY * size;

    function invocation(x: number, y: number) {
        if (
            !Number.isInteger(x) ||
            !Number.isInteger(y) ||
            x < 0 ||
            y < 0 ||
            x >= columns ||
            y >= rows
        )
            throw new RangeError('Outside the dispatch');
        // The shader tests both coordinates before flattening. A spare lane
        // past the right edge could otherwise alias a cell on the next row.
        const index = x < width && y < height ? y * width + x : null;
        return {
            x,
            y,
            groupX: Math.floor(x / size),
            groupY: Math.floor(y / size),
            localX: x % size,
            localY: y % size,
            index,
        };
    }
    return { size, groupsX, groupsY, columns, rows, invocation };
}
