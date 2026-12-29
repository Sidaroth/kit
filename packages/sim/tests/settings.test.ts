import { expect, it } from 'vitest';
import { defaults, validate } from '../src/index';

it('accepts defaults without requiring a GPU', () => {
    expect(() => validate(defaults)).not.toThrow();
});

it.each([{ range: -1 }, { deposit: NaN }, { retention: 1.1 }])(
    'rejects invalid edits %j',
    (edit) => {
        expect(() => validate({ ...defaults, ...edit })).toThrow(RangeError);
    },
);
