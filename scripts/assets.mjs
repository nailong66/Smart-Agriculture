import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
await mkdir('public/images', { recursive: true });
const source = 'C:/Users/Y/Desktop/165cdbdac37a1c6a1b4e9e6357bd66f7.png';
const parts = {
  garden: [337, 119, 798, 438],
  healthy: [1159, 453, 65, 63], disease: [1235, 453, 64, 63],
  blight: [1316, 453, 66, 63], insect: [1397, 453, 65, 63], worm: [1484, 453, 65, 63],
  before: [350, 910, 176, 84], day7: [537, 910, 130, 84],
  day14: [680, 910, 141, 84], day28: [835, 910, 134, 84],
};
for (const [name, [left, top, width, height]] of Object.entries(parts)) {
  await sharp(source).extract({ left, top, width, height }).png().toFile(`public/images/${name}.png`);
}
await import('./clean-map.mjs');
