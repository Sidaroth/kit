import { readFile, writeFile } from 'node:fs/promises';

// Read once so the lesson and the compiled kernel always share line numbers.
const read = (name) =>
    readFile(new URL('./src/' + name, import.meta.url), 'utf8');
const files = {
    move: await read('move.wgsl'),
    diffuse: await read('diffuse.wgsl'),
    inspect: await read('inspect.wgsl'),
    host: await read('index.ts'),
    reference: await read('reference.ts'),
    fieldSource: await read('field.ts'),
};
const sources = Object.entries(files).map(
    ([name, source]) =>
        'export const ' + name + ': string = ' + JSON.stringify(source) + ';',
);

// Fail the build if a source link goes stale or becomes ambiguous.
function line(file, needle) {
    const matches = files[file]
        .split('\n')
        .flatMap((text, i) => (text.includes(needle) ? [i + 1] : []));
    if (matches.length !== 1)
        throw new Error(file + ': expected one ' + needle);
    return matches[0];
}
const anchors = {
    sense: line('move', 'fn sense('),
    turn: line('move', 'if (forward.z'),
    move: line('move', 'agent.position = wrap('),
    deposit: line('move', 'atomicAdd('),
    diffuse: line('diffuse', 'fn diffuse('),
    guard: line('diffuse', 'if (any(id.xy >= settings.size))'),
    grid: line(
        'host',
        'pass.dispatchWorkgroups(Math.ceil(width / 8), Math.ceil(height / 8))',
    ),
    decay: line('diffuse', 'nextField['),
    inspect: line('inspect', 'fn inspect('),
    dispatch: line('host', 'function encodeTick('),
    configure: line('host', 'function configure('),
    reference: line('reference', 'function referenceTick('),
    fieldSource: line('fieldSource', 'function fieldStep('),
    sum: line('diffuse', 'total += previous[index]'),
};
line('move', 'fn moveAgent(');
sources.push('export const anchors = ' + JSON.stringify(anchors) + ';');
await writeFile(
    new URL('./src/shaders.generated.ts', import.meta.url),
    sources.join('\n'),
);
