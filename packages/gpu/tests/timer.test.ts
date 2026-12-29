import { afterEach, expect, it, vi } from 'vitest';
import { createPassTimer } from '../src/timer';

afterEach(() => vi.unstubAllGlobals());
function fixture() {
    vi.stubGlobal('GPUBufferUsage', {
        MAP_READ: 1,
        QUERY_RESOLVE: 2,
        COPY_SRC: 4,
        COPY_DST: 8,
    });
    vi.stubGlobal('GPUMapMode', { READ: 1 });
    const origin = 2n ** 60n;
    const buffer = {
        mapAsync: vi.fn().mockResolvedValue(undefined),
        unmap: vi.fn(),
        destroy: vi.fn(),
        getMappedRange: () =>
            new BigUint64Array([origin, origin + 1234567n, 3n, 3n, 4n, 2n])
                .buffer,
    };
    const device = {
        features: new Set(['timestamp-query']),
        createBuffer: () => buffer,
        createQuerySet: () => ({ destroy: vi.fn() }),
    } as unknown as GPUDevice;
    const encoder = {
        resolveQuerySet: vi.fn(),
        copyBufferToBuffer: vi.fn(),
    } as unknown as GPUCommandEncoder;
    return { timer: createPassTimer(device, 3)!, encoder, buffer };
}
it('does not allocate without the optional device feature', () => {
    const device = { features: new Set() } as unknown as GPUDevice;
    expect(createPassTimer(device, 3)).toBeNull();
    expect(() => createPassTimer(device, 0)).toThrow(RangeError);
});
it('subtracts large clocks before conversion and distinguishes zero from invalid readings', async () => {
    const { timer, encoder } = fixture();
    const read = timer.encode(encoder);
    expect(timer.available).toBe(false);
    expect(() => timer.encode(encoder)).toThrow();
    expect(await read()).toEqual([1.234567, 0, null]);
    expect(timer.available).toBe(true);
    await expect(read()).rejects.toThrow();
});
it('recovers after a failed mapping and refuses work after disposal', async () => {
    const { timer, encoder, buffer } = fixture();
    buffer.mapAsync.mockRejectedValueOnce(new Error('lost'));
    await expect(timer.encode(encoder)()).rejects.toThrow('lost');
    expect(timer.available).toBe(true);
    timer.destroy();
    expect(timer.available).toBe(false);
    expect(() => timer.encode(encoder)).toThrow();
});
