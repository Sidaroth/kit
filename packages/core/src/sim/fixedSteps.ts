/** Consume elapsed seconds in fixed ticks. Discard excess wall time after a stall. */
export function fixedSteps(ticksPerSecond = 60, maxCatchUp = 4) {
    if (
        !Number.isFinite(ticksPerSecond) ||
        ticksPerSecond <= 0 ||
        !Number.isSafeInteger(maxCatchUp) ||
        maxCatchUp <= 0
    ) {
        throw new RangeError(
            'Expected a positive rate and a positive integer tick limit.',
        );
    }

    let remainder = 0;

    return {
        advance(seconds: number) {
            if (!Number.isFinite(seconds) || seconds < 0)
                throw new RangeError('Invalid elapsed time.');
            const ticks = Math.min(
                maxCatchUp,
                remainder + seconds * ticksPerSecond,
            );
            const whole = Math.floor(ticks + 1e-10);
            remainder = Math.max(0, ticks - whole);
            return whole;
        },

        reset() {
            remainder = 0;
        },
    };
}
