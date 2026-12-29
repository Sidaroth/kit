import { readFile, writeFile } from 'node:fs/promises';

// Keep source lines intact for GPU diagnostics and the lesson reader.
const sources = await Promise.all(
    ['move', 'diffuse', 'inspect'].map(async (name) => {
        const source = await readFile(
            new URL('./src/' + name + '.wgsl', import.meta.url),
            'utf8',
        );
        return (
            'export const ' +
            name +
            ': string = ' +
            JSON.stringify(source) +
            ';'
        );
    }),
);
await writeFile(
    new URL('./src/shaders.generated.ts', import.meta.url),
    sources.join('\n'),
);
