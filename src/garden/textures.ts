import * as THREE from 'three';

export interface ProceduralTextures {
  daisyPetal: THREE.CanvasTexture;
  rosePetal: THREE.CanvasTexture;
  mosaicPetal: THREE.CanvasTexture;
  miniButterfly: THREE.CanvasTexture;
  mossGround: THREE.CanvasTexture;
  flowerAtlas: THREE.CanvasTexture[];
  butterflyWingLeft: THREE.CanvasTexture;
  butterflyWingRight: THREE.CanvasTexture;
  softGlow: THREE.CanvasTexture;
  sparkle: THREE.CanvasTexture;
  moonMap: THREE.CanvasTexture;
  cloudWisp: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

/** Delicate single elongated daisy/cosmos petal */
function createDaisyPetalCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);

  ctx.save();
  ctx.translate(64, 244);

  const grad = ctx.createLinearGradient(0, 0, 0, -230);
  grad.addColorStop(0, 'rgba(235, 224, 210, 0.96)');
  grad.addColorStop(0.28, 'rgba(255, 250, 244, 1.0)');
  grad.addColorStop(0.88, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(1, 'rgba(255, 252, 248, 0.92)');

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-22, -45, -34, -155, -16, -212);
  ctx.quadraticCurveTo(0, -236, 16, -212);
  ctx.bezierCurveTo(34, -155, 22, -45, 0, 0);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Subtle botanical striations along the petal
  ctx.strokeStyle = 'rgba(218, 200, 185, 0.25)';
  ctx.lineWidth = 1.4;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 2.2, -10);
    ctx.quadraticCurveTo(i * 7.5, -110, i * 4.2, -206);
    ctx.stroke();
  }

  ctx.restore();
  return c;
}

/** Cupped velvet rose petal with soft bright edge */
function createRosePetalCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 180;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);

  ctx.save();
  ctx.translate(80, 168);

  const grad = ctx.createRadialGradient(0, -28, 6, 0, -92, 128);
  grad.addColorStop(0, 'rgba(135, 92, 100, 1.0)');
  grad.addColorStop(0.42, 'rgba(224, 198, 200, 1.0)');
  grad.addColorStop(0.84, 'rgba(255, 245, 240, 1.0)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.96)');

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-56, -24, -76, -118, -32, -150);
  ctx.quadraticCurveTo(0, -166, 32, -150);
  ctx.bezierCurveTo(76, -118, 56, -24, 0, 0);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Gentle silk vein highlights
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1.2;
  for (let i = -4; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 3, -12);
    ctx.quadraticCurveTo(i * 12, -88, i * 8, -142);
    ctx.stroke();
  }

  ctx.restore();
  return c;
}

/**
 * Tiny organic glowing petal sprite used for Gauri's floating mosaic portrait.
 * Crisp translucent petal silhouette with bright silky core for luminous depth.
 */
function createMosaicPetalCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  ctx.save();
  ctx.translate(64, 68);

  // Soft luminous outer aura
  const aura = ctx.createRadialGradient(0, -4, 4, 0, -4, 58);
  aura.addColorStop(0, 'rgba(255,255,255,0.42)');
  aura.addColorStop(0.55, 'rgba(255,255,255,0.12)');
  aura.addColorStop(1, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -4, 58, 0, Math.PI * 2);
  ctx.fill();

  // Primary plump flower petal shape
  const grad = ctx.createRadialGradient(-4, -10, 4, 0, -4, 44);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.65, 'rgba(250,244,248,0.96)');
  grad.addColorStop(1, 'rgba(230,218,228,0.0)');

  ctx.beginPath();
  ctx.moveTo(0, 34);
  ctx.bezierCurveTo(-36, 18, -46, -24, -18, -46);
  ctx.quadraticCurveTo(0, -56, 18, -46);
  ctx.bezierCurveTo(46, -24, 36, 18, 0, 34);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Tiny center vein
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 22);
  ctx.lineTo(0, -32);
  ctx.stroke();

  ctx.restore();
  return c;
}

/** Rich painterly top-down flower sprites (4 distinct species) */
function createFlowerSpriteCanvas(species: number): HTMLCanvasElement {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;

  const drawPetalLayer = (
    count: number,
    outerR: number,
    widthR: number,
    angleOffset: number,
    innerTint: string,
    outerTint: string
  ) => {
    for (let i = 0; i < count; i++) {
      const a = angleOffset + (i / count) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);

      const g = ctx.createRadialGradient(0, -outerR * 0.25, 4, 0, -outerR * 0.5, outerR * 0.72);
      g.addColorStop(0, innerTint);
      g.addColorStop(0.7, outerTint);
      g.addColorStop(1, outerTint);

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-widthR, -outerR * 0.35, -widthR * 1.15, -outerR * 0.88, 0, -outerR);
      ctx.bezierCurveTo(widthR * 1.15, -outerR * 0.88, widthR, -outerR * 0.35, 0, 0);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }
  };

  if (species === 0) {
    // Lush layered daisy
    drawPetalLayer(16, 114, 17, 0.0, 'rgba(218,210,205,1)', 'rgba(255,255,255,0.98)');
    drawPetalLayer(14, 96, 14, 0.22, 'rgba(232,226,220,1)', 'rgba(255,255,255,1)');
    const center = ctx.createRadialGradient(cx, cy, 4, cx, cy, 34);
    center.addColorStop(0, '#ffe878');
    center.addColorStop(0.65, '#f4a825');
    center.addColorStop(1, '#c86e12');
    ctx.fillStyle = center;
    ctx.beginPath();
    ctx.arc(cx, cy, 33, 0, Math.PI * 2);
    ctx.fill();
  } else if (species === 1) {
    // Velvet spiral rose
    drawPetalLayer(8, 112, 46, 0.1, 'rgba(155,135,140,1)', 'rgba(255,248,248,0.98)');
    drawPetalLayer(7, 86, 38, 0.55, 'rgba(175,152,158,1)', 'rgba(255,250,250,1)');
    drawPetalLayer(6, 58, 28, 1.05, 'rgba(195,172,175,1)', 'rgba(255,252,250,1)');
    drawPetalLayer(5, 34, 18, 1.6, 'rgba(220,200,192,1)', 'rgba(255,255,255,1)');
    const core = ctx.createRadialGradient(cx, cy, 2, cx, cy, 20);
    core.addColorStop(0, 'rgba(255,235,205,0.95)');
    core.addColorStop(1, 'rgba(180,145,145,0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.fill();
  } else if (species === 2) {
    // Radiant dahlia / peony
    drawPetalLayer(14, 116, 26, 0.0, 'rgba(165,155,165,1)', 'rgba(255,252,255,0.98)');
    drawPetalLayer(12, 94, 22, 0.25, 'rgba(192,182,192,1)', 'rgba(255,255,255,1)');
    drawPetalLayer(10, 70, 18, 0.52, 'rgba(218,208,215,1)', 'rgba(255,255,255,1)');
    drawPetalLayer(8, 46, 13, 0.8, 'rgba(242,232,230,1)', 'rgba(255,255,255,1)');
    const stamen = ctx.createRadialGradient(cx, cy, 2, cx, cy, 20);
    stamen.addColorStop(0, '#fff4b8');
    stamen.addColorStop(0.7, '#f8b941');
    stamen.addColorStop(1, 'rgba(248,185,65,0)');
    ctx.fillStyle = stamen;
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Delicate 6-petal lily / cosmos
    drawPetalLayer(6, 114, 34, 0.0, 'rgba(180,175,185,1)', 'rgba(255,255,255,0.98)');
    drawPetalLayer(6, 76, 20, Math.PI / 6, 'rgba(220,215,222,1)', 'rgba(255,255,255,0.95)');
    const dot = ctx.createRadialGradient(cx, cy, 2, cx, cy, 24);
    dot.addColorStop(0, '#fff3a8');
    dot.addColorStop(0.65, '#ffc857');
    dot.addColorStop(1, 'rgba(255,200,87,0)');
    ctx.fillStyle = dot;
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();
  }

  return c;
}

/** Ornate stained-glass / iridescent butterfly wing (mirrorable left/right) */
function createButterflyWingCanvas(mirror: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  ctx.save();
  if (mirror) {
    ctx.translate(256, 0);
    ctx.scale(-1, 1);
  }

  // Hinge sits near x=16, y=132
  const drawWingShape = () => {
    // Upper forewing
    ctx.beginPath();
    ctx.moveTo(16, 128);
    ctx.bezierCurveTo(38, 42, 165, 8, 232, 46);
    ctx.bezierCurveTo(256, 62, 232, 116, 178, 134);
    ctx.bezierCurveTo(132, 148, 56, 136, 16, 128);
    ctx.closePath();
    ctx.fill();

    // Lower hindwing
    ctx.beginPath();
    ctx.moveTo(16, 130);
    ctx.bezierCurveTo(72, 132, 152, 142, 172, 174);
    ctx.bezierCurveTo(188, 204, 150, 242, 102, 238);
    ctx.bezierCurveTo(58, 234, 24, 188, 16, 130);
    ctx.closePath();
    ctx.fill();
  };

  // Base glowing translucent white (tinted per instance in shader!)
  const bodyGrad = ctx.createLinearGradient(16, 128, 234, 52);
  bodyGrad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  bodyGrad.addColorStop(0.55, 'rgba(244, 238, 255, 0.96)');
  bodyGrad.addColorStop(0.88, 'rgba(255, 255, 255, 0.98)');
  bodyGrad.addColorStop(1, 'rgba(220, 210, 235, 0.92)');
  ctx.fillStyle = bodyGrad;
  drawWingShape();

  // Delicate dark lace border along wing outer edge
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';

  ctx.strokeStyle = 'rgba(25, 18, 42, 0.72)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(16, 128);
  ctx.bezierCurveTo(38, 42, 165, 8, 232, 46);
  ctx.bezierCurveTo(256, 62, 232, 116, 178, 134);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(152, 142);
  ctx.bezierCurveTo(188, 204, 150, 242, 102, 238);
  ctx.bezierCurveTo(58, 234, 24, 188, 16, 130);
  ctx.stroke();

  // Fine iridescent venation lines radiating from thorax hinge
  ctx.strokeStyle = 'rgba(30, 22, 48, 0.45)';
  ctx.lineWidth = 2.6;
  const foreRays = [
    [214, 54],
    [226, 78],
    [210, 104],
    [176, 126],
  ];
  for (const [rx, ry] of foreRays) {
    ctx.beginPath();
    ctx.moveTo(22, 126);
    ctx.quadraticCurveTo(105, 78, rx, ry);
    ctx.stroke();
  }
  const hindRays = [
    [164, 178],
    [152, 206],
    [122, 228],
    [82, 222],
    [52, 192],
  ];
  for (const [rx, ry] of hindRays) {
    ctx.beginPath();
    ctx.moveTo(22, 132);
    ctx.quadraticCurveTo(85, 165, rx, ry);
    ctx.stroke();
  }

  // Luminous opalescent jewel dots along the outer wing margin
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  const dots: Array<[number, number, number]> = [
    [206, 48, 6.5],
    [224, 68, 7],
    [218, 92, 6],
    [198, 114, 5],
    [162, 188, 5.5],
    [146, 212, 6],
    [118, 228, 5.5],
    [84, 222, 4.5],
  ];
  for (const [dx, dy, dr] of dots) {
    ctx.beginPath();
    ctx.arc(dx, dy, dr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Inner luminous highlight sheen
  const sheen = ctx.createRadialGradient(112, 92, 10, 112, 92, 85);
  sheen.addColorStop(0, 'rgba(255,255,255,0.65)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.arc(112, 92, 85, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
  return c;
}

function createSoftGlowCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.22, 'rgba(255, 248, 240, 0.72)');
  g.addColorStop(0.55, 'rgba(255, 232, 248, 0.2)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return c;
}

function createSparkleCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  const g = ctx.createRadialGradient(64, 64, 1, 64, 64, 52);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.3, 'rgba(255,244,225,0.6)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);

  // Delicate 4-point star flare
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.moveTo(64, 6);
  ctx.quadraticCurveTo(67, 61, 122, 64);
  ctx.quadraticCurveTo(67, 67, 64, 122);
  ctx.quadraticCurveTo(61, 67, 6, 64);
  ctx.quadraticCurveTo(61, 61, 64, 6);
  ctx.closePath();
  ctx.fill();

  return c;
}

/** Radiant pearl full moon surface with gentle maria shading */
function createMoonCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  const cx = 256;
  const cy = 256;
  const r = 210;

  // Soft outer corona
  const corona = ctx.createRadialGradient(cx, cy, r * 0.72, cx, cy, 256);
  corona.addColorStop(0, 'rgba(248, 245, 255, 0.95)');
  corona.addColorStop(0.45, 'rgba(216, 224, 255, 0.38)');
  corona.addColorStop(1, 'rgba(160, 180, 255, 0)');
  ctx.fillStyle = corona;
  ctx.fillRect(0, 0, 512, 512);

  // Clipped moon disc
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  const base = ctx.createRadialGradient(cx - 48, cy - 52, 20, cx, cy, r * 1.15);
  base.addColorStop(0, '#fffdf9');
  base.addColorStop(0.6, '#eceaf7');
  base.addColorStop(1, '#c5c7df');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle lunar maria patches
  const maria: Array<[number, number, number, number]> = [
    [195, 198, 72, 0.14],
    [298, 232, 64, 0.11],
    [232, 312, 84, 0.1],
    [332, 168, 48, 0.09],
    [152, 278, 52, 0.12],
    [262, 145, 42, 0.08],
  ];
  for (const [mx, my, mr, alpha] of maria) {
    const mg = ctx.createRadialGradient(mx, my, mr * 0.1, mx, my, mr);
    mg.addColorStop(0, `rgba(118, 122, 152, ${alpha})`);
    mg.addColorStop(1, 'rgba(118, 122, 152, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  return c;
}

/** Dreamy wispy nocturnal cloud texture */
function createCloudWispCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 256);

  const puffs: Array<[number, number, number, number]> = [
    [130, 145, 92, 0.24],
    [215, 118, 110, 0.34],
    [300, 132, 102, 0.30],
    [382, 152, 86, 0.22],
    [256, 146, 118, 0.20],
  ];
  for (const [px, py, pr, a] of puffs) {
    const g = ctx.createRadialGradient(px, py, pr * 0.08, px, py, pr);
    g.addColorStop(0, `rgba(215, 222, 255, ${a})`);
    g.addColorStop(0.55, `rgba(155, 168, 228, ${a * 0.45})`);
    g.addColorStop(1, 'rgba(120, 130, 198, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(px, py, pr * 1.15, pr * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

/** Full open-wing miniature glowing butterfly sprite for Palak's butterfly portrait mosaic */
function createMiniButterflyCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 160, 160);

  const drawSide = (mirror: boolean) => {
    ctx.save();
    ctx.translate(80, 82);
    if (mirror) ctx.scale(-1, 1);

    const g = ctx.createLinearGradient(0, -10, 62, -38);
    g.addColorStop(0, 'rgba(255,255,255,1.0)');
    g.addColorStop(0.65, 'rgba(248,242,255,0.96)');
    g.addColorStop(1, 'rgba(235,222,248,0.88)');

    // Forewing
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(2, -4);
    ctx.bezierCurveTo(16, -48, 62, -56, 70, -24);
    ctx.bezierCurveTo(74, -4, 46, 8, 6, 4);
    ctx.closePath();
    ctx.fill();

    // Hindwing
    ctx.beginPath();
    ctx.moveTo(4, 2);
    ctx.bezierCurveTo(32, 6, 56, 18, 48, 42);
    ctx.bezierCurveTo(40, 58, 12, 46, 3, 12);
    ctx.closePath();
    ctx.fill();

    // Delicate wing vein highlights
    ctx.strokeStyle = 'rgba(42, 24, 58, 0.34)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(4, -2);
    ctx.quadraticCurveTo(38, -22, 62, -26);
    ctx.moveTo(4, 4);
    ctx.quadraticCurveTo(28, 20, 42, 36);
    ctx.stroke();

    // Tiny luminous border spots
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.arc(58, -22, 3.2, 0, Math.PI * 2);
    ctx.arc(40, 32, 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  };

  // Soft radiant aura behind the miniature butterfly
  const aura = ctx.createRadialGradient(80, 82, 4, 80, 82, 74);
  aura.addColorStop(0, 'rgba(255,255,255,0.34)');
  aura.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, 160, 160);

  drawSide(false);
  drawSide(true);

  // Delicate center body
  ctx.fillStyle = 'rgba(48, 30, 62, 0.85)';
  ctx.beginPath();
  ctx.ellipse(80, 84, 3.6, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

/** Rich organic mossy grass & fallen-petal ground texture for the realistic flower garden */
function createMossGroundCanvas(): HTMLCanvasElement {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#0d1a12';
  ctx.fillRect(0, 0, size, size);

  let s = 1234567;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  // Layered velvety moss tufts & rich dark earth patches
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 12 + rand() * 38;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const tone = rand();
    if (tone < 0.52) {
      g.addColorStop(0, 'rgba(26, 58, 34, 0.42)');
      g.addColorStop(1, 'rgba(14, 32, 20, 0)');
    } else if (tone < 0.82) {
      g.addColorStop(0, 'rgba(38, 72, 38, 0.34)');
      g.addColorStop(1, 'rgba(18, 38, 22, 0)');
    } else {
      g.addColorStop(0, 'rgba(24, 18, 16, 0.42)');
      g.addColorStop(1, 'rgba(14, 12, 12, 0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine grass blade strokes
  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 5 + rand() * 11;
    const ang = -Math.PI / 2 + (rand() - 0.5) * 1.1;
    ctx.strokeStyle =
      rand() > 0.4
        ? `rgba(${34 + Math.floor(rand() * 28)}, ${78 + Math.floor(rand() * 44)}, ${40 + Math.floor(rand() * 24)}, 0.48)`
        : 'rgba(18, 42, 26, 0.5)';
    ctx.lineWidth = 1 + rand() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  // Tiny scattered fallen petals nestled in the moss
  const fallen = [
    'rgba(255,140,185,0.45)',
    'rgba(255,215,150,0.40)',
    'rgba(255,244,236,0.45)',
    'rgba(205,135,255,0.38)',
  ];
  for (let i = 0; i < 140; i++) {
    ctx.fillStyle = fallen[Math.floor(rand() * fallen.length)];
    ctx.beginPath();
    ctx.ellipse(
      rand() * size,
      rand() * size,
      1.8 + rand() * 2.5,
      1.0 + rand() * 1.5,
      rand() * Math.PI,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  return c;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const daisyPetal = finalizeTexture(createDaisyPetalCanvas(), maxAnisotropy);
  const rosePetal = finalizeTexture(createRosePetalCanvas(), maxAnisotropy);
  const mosaicPetal = finalizeTexture(createMosaicPetalCanvas(), maxAnisotropy);
  const miniButterfly = finalizeTexture(createMiniButterflyCanvas(), maxAnisotropy);
  const mossGround = finalizeTexture(createMossGroundCanvas(), maxAnisotropy);
  mossGround.wrapS = THREE.RepeatWrapping;
  mossGround.wrapT = THREE.RepeatWrapping;
  mossGround.repeat.set(8, 8);
  const flowerAtlas = [0, 1, 2, 3].map((s) =>
    finalizeTexture(createFlowerSpriteCanvas(s), maxAnisotropy)
  );
  const butterflyWingLeft = finalizeTexture(
    createButterflyWingCanvas(false),
    maxAnisotropy
  );
  const butterflyWingRight = finalizeTexture(
    createButterflyWingCanvas(true),
    maxAnisotropy
  );
  const softGlow = finalizeTexture(createSoftGlowCanvas(), maxAnisotropy);
  const sparkle = finalizeTexture(createSparkleCanvas(), maxAnisotropy);
  const moonMap = finalizeTexture(createMoonCanvas(), maxAnisotropy);
  const cloudWisp = finalizeTexture(createCloudWispCanvas(), maxAnisotropy);

  return {
    daisyPetal,
    rosePetal,
    mosaicPetal,
    miniButterfly,
    mossGround,
    flowerAtlas,
    butterflyWingLeft,
    butterflyWingRight,
    softGlow,
    sparkle,
    moonMap,
    cloudWisp,
    dispose: () => {
      daisyPetal.dispose();
      rosePetal.dispose();
      mosaicPetal.dispose();
      miniButterfly.dispose();
      mossGround.dispose();
      flowerAtlas.forEach((t) => t.dispose());
      butterflyWingLeft.dispose();
      butterflyWingRight.dispose();
      softGlow.dispose();
      sparkle.dispose();
      moonMap.dispose();
      cloudWisp.dispose();
    },
  };
}
