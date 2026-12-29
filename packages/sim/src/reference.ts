import { defaults, type Settings } from './index.js';

// Two identical agents face east at the right edge of a 9 × 7 torus.
// Keep samples off cell boundaries so small trig errors don't change the cell.
export function specimen(range = 2, readings = [2, 1, 5], randomState = 1) {
    const width = 9,
        height = 7;
    const settings: Settings = {
        ...defaults,
        range,
        sensorAngle: Math.PI / 2,
        turn: Math.PI / 2,
        stride: 1,
    };
    const field = new Float32Array(width * height);
    // At range 2 the forward ray wraps around to column 1.
    field[1 * width + 8] = readings[0];
    field[3 * width + 1] = readings[1];
    field[5 * width + 8] = readings[2];
    field[8] = 4;
    return {
        width,
        height,
        settings,
        field,
        randomState,
        startX: 8.5,
        startY: 3.5,
    };
}

// A single destination is sufficient here because both agents move together.
// Use JS numbers for the working, so compare to GPU floats with a tolerance.
export function referenceTick(input: ReturnType<typeof specimen>) {
    const { width, height, settings, field, randomState, startX, startY } =
        input;
    function point(angle: number, distance: number) {
        return {
            x: wrap(startX + distance * Math.cos(angle), width),
            y: wrap(startY + distance * Math.sin(angle), height),
        };
    }
    function sense(label: 'L' | 'F' | 'R', angle: number) {
        const { x, y } = point(angle, settings.range);
        const column = Math.floor(x),
            row = Math.floor(y);
        return { label, x, y, column, row, value: field[row * width + column] };
    }
    const sensors = [
        sense('L', -settings.sensorAngle),
        sense('F', 0),
        sense('R', settings.sensorAngle),
    ];
    const [left, forward, right] = sensors.map((sensor) => sensor.value);
    const bit = (Math.imul(randomState, 1664525) + 1013904223) >>> 31;
    const tieBit = left === right && left > forward ? bit : null;
    let sign = 0;
    if (left > forward || right > forward)
        sign = right > left || tieBit === 1 ? 1 : -1;
    const heading = sign * settings.turn;
    const { x, y } = point(heading, settings.stride);

    const stencil = Array.from({ length: 9 }, (_, i) => {
        const column = wrap(Math.floor(x) + (i % 3) - 1, width);
        const row = wrap(Math.floor(y) + Math.floor(i / 3) - 1, height);
        return {
            x: column,
            y: row,
            before: field[row * width + column],
            count: i === 4 ? 2 : 0,
        };
    });
    const sum = stencil.reduce(
        (total, cell) => total + cell.before + cell.count * settings.deposit,
        0,
    );
    return {
        startX,
        startY,
        startHeading: 0,
        x,
        y,
        heading,
        settings,
        sensors,
        tieBit,
        decision: sign === 0 ? 'Straight' : sign > 0 ? 'Right' : 'Left',
        stencil,
        count: stencil[4].count,
        before: stencil[4].before,
        after: (sum / 9) * settings.retention,
    };
}

const wrap = (value: number, size: number) => ((value % size) + size) % size;
