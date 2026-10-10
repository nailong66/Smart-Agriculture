import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
await mkdir('public/images/diagnosis', { recursive:true });
const source = 'C:/Users/Y/Desktop/0e2a2b7abec90f875a96edf3c15fb657.png';
const parts = {
  anthracnose:[764,134,350,246], location:[774,429,150,120],
  segmentation:[954,429,150,120], heatmap:[1135,429,151,120],
  healthy:[216,443,86,91], spots:[316,443,86,91],
  blight:[415,443,86,91], leafhopper:[516,443,86,91], worm:[627,443,86,91],
};
for (const [name,[left,top,width,height]] of Object.entries(parts)) {
  await sharp(source).extract({left,top,width,height}).png().toFile(`public/images/diagnosis/${name}.png`);
}
console.log('Saved cropped diagnosis photos without interface text.');
