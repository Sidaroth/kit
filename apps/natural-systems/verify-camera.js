import { cameraRect } from '@sidaroth/math';
import { startLab } from './src/lab';
import { world } from './src/camera';

// Run the same seed twice. Only the second run changes the presentation.
export async function verifyCamera() {
    const canvas = document.createElement('canvas');
    const errors = [];
    const lab = await startLab(canvas, (message) => errors.push(message));
    const fitted = {
        camera: cameraRect(world, 1),
        output: { width: 640, height: 360 },
        pixelsPerUnit: 0.5,
        smooth: false,
    };
    async function trajectory(changeView) {
        lab.reset();
        lab.view(fitted, 0, false, false);
        const samples = [];
        for (let tick = 1; tick <= 3; tick++) {
            lab.render(1);
            if (changeView && tick === 2) {
                lab.view(
                    {
                        camera: cameraRect(world, 4, { x: 320, y: 180 }),
                        output: { width: 1920, height: 1080 },
                        pixelsPerUnit: 2,
                        smooth: true,
                    },
                    0,
                    true,
                    true,
                );
                if (canvas.width !== 1920 || canvas.height !== 1080)
                    throw new Error('Output did not resize');
            }
            const { generation, ...sample } = await lab.inspect(42);
            if (sample.tick !== tick)
                throw new Error('Changing the view advanced the model');
            samples.push(sample);
        }
        return samples;
    }
    try {
        const original = await trajectory(false);
        const resized = await trajectory(true);
        if (JSON.stringify(original) !== JSON.stringify(resized))
            throw new Error('Camera altered the seeded trace');
        if (errors.length) throw new Error(errors.join('\n'));
    } finally {
        lab.destroy();
    }
}
