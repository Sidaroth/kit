// A tiny Classic field with a single stationary source at the centre.
// Both grids use the same per-cell rule, with no physical length scale.
export function trailImpulse(size: 5 | 11) {
    const values = new Float64Array(size * size);
    values[Math.floor(values.length / 2)] = 9;
    return { size, values };
}

export function fieldStep(
    field: ReturnType<typeof trailImpulse>,
    retention: number,
    deposit: number,
) {
    if (
        !(retention >= 0 && retention <= 1) ||
        !Number.isFinite(deposit) ||
        deposit < 0
    )
        throw new RangeError('Invalid retention or deposit');
    const { size, values } = field;
    const centre = Math.floor(values.length / 2);
    // Keep the nine contributions in row order so the reader can inspect
    // exactly what the shader sums, even across a periodic boundary.
    function neighbourhood(index: number) {
        const x = index % size;
        const y = Math.floor(index / size);
        return Array.from({ length: 9 }, (_, i) => {
            const column = (x + (i % 3) - 1 + size) % size;
            const row = (y + Math.floor(i / 3) - 1 + size) % size;
            const cell = row * size + column;
            return {
                cell,
                amount: values[cell] + (cell === centre ? deposit : 0),
            };
        });
    }
    const next = values.map((_, index) => {
        const total = neighbourhood(index).reduce(
            (sum, input) => sum + input.amount,
            0,
        );
        return (total / 9) * retention;
    });
    return {
        next: { size, values: next },
        neighbourhood,
        before: values.reduce((sum, value) => sum + value, 0),
        after: next.reduce((sum, value) => sum + value, 0),
    };
}
