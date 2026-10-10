import sharp from 'sharp';

// Remove interface elements baked into the reference image using nearby tea/foliage texture.
// Leave the original crop untouched; map buttons, legend and labels are rendered by Vue.
const input = 'public/images/garden.png';
const { data, info } = await sharp(input).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const output = Buffer.from(data);
const patches = [
  // [destination x, y, width, height, source x, y, width, height]
  [4, 2, 329, 43, 465, 0, 329, 43],
  [273, 130, 81, 60, 299, 190, 34, 28],
  [373, 69, 78, 57, 429, 128, 42, 26],
  [359, 254, 86, 56, 401, 218, 33, 31],
  [566, 154, 80, 56, 598, 122, 33, 28],
  [482, 217, 80, 54, 493, 273, 25, 20],
  [8, 296, 124, 133, 624, 302, 124, 133],
  [745, 310, 43, 117, 678, 311, 43, 117],
];
for (const [x, y, width, height, sx, sy, sw, sh] of patches) {
  const patch = await sharp(input).extract({ left:sx, top:sy, width:sw, height:sh }).resize(width,height).removeAlpha().raw().toBuffer();
  for (let py=0; py<height; py++) for (let px=0; px<width; px++) {
    const edge=Math.min(px,py,width-1-px,height-1-py);
    const alpha=Math.min(1,edge/4);
    const target=((y+py)*info.width+x+px)*3, source=(py*width+px)*3;
    for(let c=0;c<3;c++) output[target+c]=Math.round(output[target+c]*(1-alpha)+patch[source+c]*alpha);
  }
}
await sharp(output,{ raw:{ width:info.width,height:info.height,channels:3 } }).png().toFile('public/images/garden-clean.png');
console.log('Saved public/images/garden-clean.png without embedded map controls or plot labels.');
