import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

// The painted parts of the lorry are drawn on canvases, in the style of the
// hand-painted lorries on Indian roads, so there are no image files to download.
export const PAINT = {
  red: '#cf2e1c',
  blue: '#153a8a',
  green: '#0f7a4d',
  yellow: '#f7b718',
  white: '#fbfcf8',
  ink: '#16203a',
};

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return [canvas, canvas.getContext('2d')];
}

function toTexture(canvas) {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function diamond(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x - w, y);
  ctx.fill();
}

function flower(ctx, x, y, radius, petals, color, heart) {
  ctx.fillStyle = color;
  for (let i = 0; i < petals; i += 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((i / petals) * Math.PI * 2);
    ctx.beginPath();
    ctx.ellipse(0, -radius * 0.58, radius * 0.24, radius * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = heart;
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.24, 0, Math.PI * 2);
  ctx.fill();
}

function triangles(ctx, y, width, size, color, up) {
  ctx.fillStyle = color;
  for (let x = 0; x < width; x += size) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + size, y);
    ctx.lineTo(x + size / 2, up ? y - size * 0.8 : y + size * 0.8);
    ctx.fill();
  }
}

export function sidePanel() {
  const [canvas, ctx] = makeCanvas(2048, 256);
  ctx.fillStyle = PAINT.blue;
  ctx.fillRect(0, 0, 2048, 256);
  const cell = 2048 / 8;
  for (let i = 0; i < 8; i += 1) {
    const x = cell * (i + 0.5);
    diamond(ctx, x, 128, 118, 92, PAINT.yellow);
    diamond(ctx, x, 128, 96, 74, i % 2 ? PAINT.green : PAINT.red);
    flower(ctx, x, 128, 58, 8, PAINT.white, PAINT.yellow);
    ctx.fillStyle = PAINT.white;
    ctx.fillRect(cell * i - 5, 24, 10, 208);
  }
  triangles(ctx, 22, 2048, 32, PAINT.white, false);
  triangles(ctx, 234, 2048, 32, PAINT.white, true);
  ctx.fillStyle = PAINT.red;
  ctx.fillRect(0, 0, 2048, 22);
  ctx.fillRect(0, 234, 2048, 22);
  return toTexture(canvas);
}

export function nameBoard() {
  const [canvas, ctx] = makeCanvas(1024, 256);
  const texture = toTexture(canvas);
  const draw = () => {
    ctx.fillStyle = PAINT.red;
    ctx.fillRect(0, 0, 1024, 256);
    ctx.strokeStyle = PAINT.yellow;
    ctx.lineWidth = 14;
    ctx.strokeRect(18, 18, 988, 220);
    flower(ctx, 140, 128, 78, 10, PAINT.white, PAINT.yellow);
    flower(ctx, 884, 128, 78, 10, PAINT.white, PAINT.yellow);
    ctx.fillStyle = PAINT.yellow;
    ctx.font = '150px Ramabhadra, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('బండి', 512, 140);
    texture.needsUpdate = true;
  };
  draw();
  // The Telugu font may arrive after the first drawing.
  const ready = document.fonts.load('150px Ramabhadra', 'బండి').then(draw, () => {});
  return { texture, ready };
}

export function tailgate() {
  const [canvas, ctx] = makeCanvas(1024, 384);
  ctx.fillStyle = PAINT.green;
  ctx.fillRect(0, 0, 1024, 384);
  ctx.strokeStyle = PAINT.white;
  ctx.lineWidth = 12;
  ctx.strokeRect(24, 24, 976, 336);
  flower(ctx, 512, 192, 130, 12, PAINT.yellow, PAINT.red);
  flower(ctx, 190, 192, 80, 8, PAINT.white, PAINT.red);
  flower(ctx, 834, 192, 80, 8, PAINT.white, PAINT.red);
  return toTexture(canvas);
}

// White with dark slots: each crate multiplies this by its own colour.
export function crateSide() {
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#8d8d8d';
  for (const y of [34, 62, 90]) for (const x of [12, 48, 84]) ctx.fillRect(x, y, 32, 12);
  ctx.fillStyle = '#d6d6d6';
  ctx.fillRect(0, 14, 128, 6);
  const texture = toTexture(canvas);
  texture.wrapS = RepeatWrapping;
  return texture;
}
