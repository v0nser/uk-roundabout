// Every texture is drawn on a canvas at start-up: nothing to download.

import * as THREE from 'three';

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return [canvas, canvas.getContext('2d')];
}

function toTexture(canvas, repeat = false) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// Fine grain plus soft patches. It gives tarmac and grass something for the
// eye to follow, which is what makes speed readable from the driver's seat.
export function speckleTexture([r, g, b], spread, patches) {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const image = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const noise = (random() - 0.5) * spread;
    image.data[i * 4] = r + noise;
    image.data[i * 4 + 1] = g + noise;
    image.data[i * 4 + 2] = b + noise;
    image.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);

  for (let i = 0; i < patches; i++) {
    const x = random() * size;
    const y = random() * size;
    const radius = 20 + random() * 50;
    const tone = random() < 0.5 ? '0,0,0' : '255,255,255';
    // Draw each patch nine times so the texture tiles without a seam.
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const gradient = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, radius);
        gradient.addColorStop(0, `rgba(${tone},0.06)`);
        gradient.addColorStop(1, `rgba(${tone},0)`);
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, size, size);
      }
    }
  }
  return toTexture(canvas, true);
}

// The black-and-white chevron board that faces each entry and points drivers left.
export function chevronTexture() {
  const [canvas, ctx] = makeCanvas(512, 128);
  ctx.fillStyle = '#111';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 506, 122);
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 4; i++) {
    const x = 50 + i * 112;
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 44, 16);
    ctx.lineTo(x + 78, 16);
    ctx.lineTo(x + 34, 64);
    ctx.lineTo(x + 78, 112);
    ctx.lineTo(x + 44, 112);
    ctx.closePath();
    ctx.fill();
  }
  return toTexture(canvas);
}

// UK number plate: white at the front, yellow at the back.
export function plateTexture(text, background) {
  const [canvas, ctx] = makeCanvas(256, 56);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 256, 56);
  ctx.fillStyle = '#111';
  ctx.font = 'bold 40px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 30);
  return toTexture(canvas);
}

// Instrument cluster: rev counter on the left, speedometer (mph) on the right.
// The needles are separate meshes so they can move.
export const CLUSTER = { width: 512, height: 192, radius: 78, revs: [128, 104], speed: [384, 104] };

export function clusterTexture() {
  const { width, height, radius, revs, speed } = CLUSTER;
  const [canvas, ctx] = makeCanvas(width, height);
  ctx.fillStyle = '#05070a';
  ctx.fillRect(0, 0, width, height);

  const dial = ([cx, cy], labels, unit) => {
    ctx.strokeStyle = '#3a4048';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#e8edf2';
    ctx.strokeStyle = '#e8edf2';
    ctx.font = 'bold 15px Arial, Helvetica, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const ticks = (labels.length - 1) * 2;
    for (let i = 0; i <= ticks; i++) {
      const angle = ((225 - (270 * i) / ticks) * Math.PI) / 180;
      const [dx, dy] = [Math.cos(angle), -Math.sin(angle)];
      ctx.lineWidth = i % 2 ? 1.5 : 3;
      ctx.beginPath();
      ctx.moveTo(cx + dx * (radius - 4), cy + dy * (radius - 4));
      ctx.lineTo(cx + dx * (radius - (i % 2 ? 11 : 16)), cy + dy * (radius - (i % 2 ? 11 : 16)));
      ctx.stroke();
      if (i % 2 === 0) ctx.fillText(labels[i / 2], cx + dx * (radius - 31), cy + dy * (radius - 31));
    }
    ctx.fillStyle = '#8b949e';
    ctx.font = '13px Arial, Helvetica, sans-serif';
    ctx.fillText(unit, cx, cy + 38);
  };

  dial(revs, ['0', '1', '2', '3', '4', '5', '6', '7'], 'x1000 rpm');
  dial(speed, ['0', '20', '40', '60', '80', '100', '120'], 'mph');
  return toTexture(canvas);
}
