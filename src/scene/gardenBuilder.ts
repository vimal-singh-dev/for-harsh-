import * as THREE from 'three';
import {
  FLOWER_PALETTE,
  createSeededRandom,
  sampleHeartContour,
} from './constants';
import type { ProceduralTextures } from './textures';

export interface GardenSystem {
  group: THREE.Group;
  update: (
    elapsed: number,
    timelineT: number,
    rippleTime: number,
    rippleOrigin: THREE.Vector2
  ) => void;
  dispose: () => void;
}

/** Cupped bloom disc so instanced flowers catch soft natural light from all angles */
function createCuppedBloomGeometry(radius = 0.72): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2, 5, 5);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.min(1, Math.hypot(x, z) / radius);
    const cup = r * r * 0.28 - Math.pow(r, 4) * 0.09;
    pos.setY(i, cup);
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** Gently arching botanical grass blade / meadow leaf */
function createBladeGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(0.11, 1.05, 1, 5);
  geo.translate(0, 0.525, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const v = Math.max(0, Math.min(1, y / 1.05));
    pos.setX(i, x * (1.0 - Math.pow(v, 1.35) * 0.92));
    pos.setZ(i, Math.pow(v, 2.0) * 0.30);
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** Curved matte velvet petal geometry for hero 3D roses & daisies */
function createCurvedPetalGeometry(
  width: number,
  length: number,
  cupDepth: number,
  arch: number
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, length, 5, 7);
  geo.translate(0, length * 0.5, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const u = x / (width * 0.5);
    const v = Math.max(0, Math.min(1, y / length));
    const curl = u * u * cupDepth * Math.sin(v * Math.PI);
    const bend = -Math.pow(v, 1.8) * arch + Math.sin(v * Math.PI) * arch * 0.45;
    pos.setZ(i, curl + bend);
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** Multi-part 3D realistic matte garden daisy with warm golden-ochre pollen dome */
function buildHeroDaisy(
  textures: ProceduralTextures,
  scale = 1.0
): THREE.Group {
  const group = new THREE.Group();

  const centerMat = new THREE.MeshStandardMaterial({
    color: 0xcf8c26,
    emissive: 0x3b2205,
    emissiveIntensity: 0.08,
    roughness: 0.95,
    metalness: 0.0,
  });
  const centerDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
    centerMat
  );
  centerDome.scale.set(1, 0.56, 1);
  centerDome.position.y = 0.06;
  group.add(centerDome);

  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xdca53e,
    roughness: 0.96,
    metalness: 0.0,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.072, 10, 24), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.08;
  group.add(ring);

  const petalGeo = createCurvedPetalGeometry(0.42, 1.54, 0.09, 0.24);
  const petalMat = new THREE.MeshStandardMaterial({
    map: textures.daisyPetal,
    color: 0xede5dc,
    emissive: 0x261e18,
    emissiveIntensity: 0.04,
    alphaTest: 0.18,
    transparent: true,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  for (let layer = 0; layer < 2; layer++) {
    const count = layer === 0 ? 18 : 14;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + layer * 0.19;
      const pivot = new THREE.Group();
      pivot.rotation.y = a;
      const petal = new THREE.Mesh(petalGeo, petalMat);
      petal.position.set(0, 0.06 + layer * 0.04, 0.26);
      petal.rotation.x = Math.PI / 2 - (layer === 0 ? 0.16 : 0.32);
      const s = layer === 0 ? 1.0 : 0.84;
      petal.scale.set(s, s, s);
      pivot.add(petal);
      group.add(pivot);
    }
  }

  const stemMat = new THREE.MeshStandardMaterial({
    color: 0x204d2f,
    roughness: 0.92,
    metalness: 0.0,
  });
  const calyx = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.42, 12), stemMat);
  calyx.rotation.x = Math.PI;
  calyx.position.y = -0.18;
  group.add(calyx);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 2.4, 8), stemMat);
  stem.position.y = -1.3;
  group.add(stem);

  const leafGeo = createCurvedPetalGeometry(0.42, 0.92, 0.12, 0.32);
  for (let s = 0; s < 2; s++) {
    const leaf = new THREE.Mesh(leafGeo, stemMat);
    leaf.position.set(s === 0 ? 0.06 : -0.06, -0.95 - s * 0.25, 0);
    leaf.rotation.set(0.95, s === 0 ? 1.4 : -1.4, 0.2);
    group.add(leaf);
  }

  group.scale.setScalar(scale);
  return group;
}

/** Multi-part 3D realistic velvet garden rose with soft matte petals and zero plastic gloss */
function buildHeroRose(
  textures: ProceduralTextures,
  colorHex: number,
  emissiveHex: number,
  scale = 1.0
): THREE.Group {
  const group = new THREE.Group();
  const petalGeo = createCurvedPetalGeometry(1.18, 1.4, 0.38, 0.44);
  const petalMat = new THREE.MeshStandardMaterial({
    map: textures.rosePetal,
    color: colorHex,
    emissive: emissiveHex,
    emissiveIntensity: 0.06,
    alphaTest: 0.15,
    transparent: true,
    roughness: 0.86,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const goldenAngle = 2.3999632;
  const petalCount = 30;
  for (let i = 0; i < petalCount; i++) {
    const t = i / (petalCount - 1);
    const pivot = new THREE.Group();
    pivot.rotation.y = i * goldenAngle;

    const petal = new THREE.Mesh(petalGeo, petalMat);
    const radius = 0.07 + t * 0.49;
    const tilt = 0.22 + Math.pow(t, 0.85) * 1.15;
    const s = 0.38 + t * 0.80;

    petal.position.set(0, 0.2 - t * 0.14, radius);
    petal.rotation.x = tilt;
    petal.scale.set(s, s * 0.94, s);
    pivot.add(petal);
    group.add(pivot);
  }

  const stemMat = new THREE.MeshStandardMaterial({
    color: 0x1b4228,
    roughness: 0.92,
    metalness: 0.0,
  });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.12, 2.3, 8), stemMat);
  stem.position.y = -1.15;
  group.add(stem);

  const leafGeo = createCurvedPetalGeometry(0.45, 0.96, 0.14, 0.36);
  for (let s = 0; s < 3; s++) {
    const leaf = new THREE.Mesh(leafGeo, stemMat);
    leaf.rotation.set(1.05, s * 2.1, 0.15);
    leaf.position.y = -0.58 - s * 0.22;
    group.add(leaf);
  }

  group.scale.setScalar(scale);
  return group;
}

/** Natural matte shader material for instanced botanical flowers (soft natural light, gentle ripple) */
function createFlowerShaderMaterial(
  map: THREE.CanvasTexture,
  isBorderDaisy: boolean
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: map },
      uTime: { value: 0 },
      uTimeline: { value: 0 },
      uRippleTime: { value: -10 },
      uRippleOrigin: { value: new THREE.Vector2(0, 0) },
      uFade: { value: 1 },
      uIsBorder: { value: isBorderDaisy ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      attribute vec3 aColor;
      attribute float aHeight;

      uniform float uTime;
      uniform float uRippleTime;
      uniform vec2 uRippleOrigin;

      varying vec2 vUv;
      varying vec3 vColor;
      varying float vShade;
      varying float vRipple;

      void main() {
        vUv = uv;
        vColor = aColor;

        vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vec2 centerXZ = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;

        // Soft natural breeze sway
        float breeze = sin(uTime * 1.05 + aSeed * 19.3 + centerXZ.x * 0.35) * 0.065;
        float swayY = cos(uTime * 1.3 + aSeed * 13.7 + centerXZ.y * 0.25) * 0.032;

        // Subtle organic dappled light variation instead of bright LED twinkle
        float dappled = sin(uTime * (0.9 + aSeed * 1.4) + aSeed * 21.4 + centerXZ.x * 0.2);
        // Slightly richer shading lower in the canopy for real botanical depth
        float heightShade = clamp(0.72 + aHeight * 0.24, 0.68, 0.96);
        vShade = heightShade * (0.88 + 0.08 * (dappled * 0.5 + 0.5));

        // Gentle radial breeze/bloom ripple when clicked
        float dist = length(centerXZ - uRippleOrigin);
        float age = uTime - uRippleTime;
        float waveFront = age * 10.5;
        float ripple = 0.0;
        if (age > 0.0 && age < 4.2) {
          ripple = exp(-pow((dist - waveFront) * 0.45, 2.0)) * exp(-age * 0.65);
        }
        vRipple = ripple;

        worldPos.x += breeze;
        worldPos.y += swayY + ripple * 0.55;

        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uFade;
      uniform float uIsBorder;

      varying vec2 vUv;
      varying vec3 vColor;
      varying float vShade;
      varying float vRipple;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.14) discard;

        // Soft velvety natural flower shading without over-saturated blowout
        vec3 baseCol = tex.rgb * vColor;
        // Soft radial shadow toward center of bloom for crisp layered petals
        float petalDist = length(vUv - 0.5) * 2.0;
        float ambientOcc = 0.78 + 0.22 * smoothstep(0.0, 0.65, petalDist);
        vec3 col = baseCol * ambientOcc * (vShade + vRipple * 0.24);
        col += mix(vec3(0.95, 0.86, 0.74), vColor, 0.55) * vRipple * 0.12;

        if (uIsBorder > 0.5) {
          col *= 0.93;
        }

        gl_FragColor = vec4(col, tex.a * uFade);
      }
    `,
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
  });
}

// Slightly more natural, realistic botanical tones blended with our jewel hues
const NATURAL_FLOWER_PALETTE = [
  0xd95f8b, // velvety garden rose
  0xe695b3, // soft blush peony
  0xd9874a, // warm apricot marigold
  0xdfb454, // buttercup ochre gold
  0xe8d08e, // pale cream chamomile
  0x9b6bc7, // lavender aster
  0x7c62b8, // twilight iris
  0xc4485c, // deep crimson damask rose
  0x6ca4cc, // cornflower blue
  0x89bba9, // sage eucalyptus blossom
  0xeae0d5, // natural ivory daisy
  0xd97383, // dusty coral ranunculus
];

export function buildHeartGarden(textures: ProceduralTextures): GardenSystem {
  const group = new THREE.Group();
  const rand = createSeededRandom(20261224);

  // Lush matte mossy meadow ground extending naturally into the dusk fog
  const groundGeo = new THREE.CircleGeometry(84, 72);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshStandardMaterial({
    map: textures.mossGround,
    color: 0x3a5c41,
    roughness: 0.98,
    metalness: 0.0,
  });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.position.y = -0.35;
  group.add(groundMesh);

  // Raised heart-shaped botanical soil & moss garden bed
  const heartShape = new THREE.Shape();
  const shapeSteps = 120;
  for (let i = 0; i <= shapeSteps; i++) {
    const u = (i / shapeSteps) * Math.PI * 2;
    const { x, z } = sampleHeartContour(u, 0.89);
    if (i === 0) heartShape.moveTo(x, -z);
    else heartShape.lineTo(x, -z);
  }
  const bedGeo = new THREE.ExtrudeGeometry(heartShape, {
    depth: 0.48,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.58,
    bevelThickness: 0.22,
  });
  bedGeo.rotateX(-Math.PI / 2);
  const bedMat = new THREE.MeshStandardMaterial({
    map: textures.mossGround,
    color: 0x2c4f34,
    roughness: 0.98,
    metalness: 0.0,
  });
  const bedMesh = new THREE.Mesh(bedGeo, bedMat);
  bedMesh.position.y = -0.46;
  group.add(bedMesh);

  // Smooth matte river stones gently edging the heart flower bed for real garden grounding
  const stoneGeo = new THREE.DodecahedronGeometry(0.45, 2);
  stoneGeo.scale(1.25, 0.48, 0.92);
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x3b3f42,
    roughness: 0.94,
    metalness: 0.02,
  });
  const stoneCount = 135;
  const stoneMesh = new THREE.InstancedMesh(stoneGeo, stoneMat, stoneCount);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  for (let i = 0; i < stoneCount; i++) {
    const u = (i / stoneCount) * Math.PI * 2 + (rand() - 0.5) * 0.05;
    const pt = sampleHeartContour(u, 0.955 + (rand() - 0.5) * 0.035);
    dummy.position.set(pt.x, -0.20 + rand() * 0.08, pt.z);
    dummy.rotation.set(rand() * 0.25, rand() * Math.PI * 2, rand() * 0.25);
    const s = 0.6 + rand() * 0.95;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    stoneMesh.setMatrixAt(i, dummy.matrix);

    const v = 0.68 + rand() * 0.48;
    color.setRGB(0.24 * v, 0.25 * v, 0.24 * v);
    stoneMesh.setColorAt(i, color);
  }
  stoneMesh.instanceMatrix.needsUpdate = true;
  if (stoneMesh.instanceColor) stoneMesh.instanceColor.needsUpdate = true;
  stoneMesh.computeBoundingSphere();
  group.add(stoneMesh);

  // Soft mossy foliage leaf mounds nested under the blooms
  const leafGeo = new THREE.DodecahedronGeometry(0.62, 1);
  leafGeo.scale(1.15, 0.44, 1.15);
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x1f4529,
    roughness: 0.95,
    metalness: 0.0,
  });
  const leafCount = 1040;
  const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);

  for (let i = 0; i < leafCount; i++) {
    const u = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * 0.88;
    const pt = sampleHeartContour(u, rad);
    dummy.position.set(
      pt.x + (rand() - 0.5) * 0.4,
      0.02 + (1 - rad) * 0.26,
      pt.z + (rand() - 0.5) * 0.4
    );
    dummy.rotation.set(rand() * 0.2, rand() * Math.PI * 2, rand() * 0.2);
    const s = 0.65 + rand() * 0.95;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    leafMesh.setMatrixAt(i, dummy.matrix);

    const shade = 0.62 + rand() * 0.58;
    color.setRGB(0.11 * shade, 0.30 * shade, 0.14 * shade);
    leafMesh.setColorAt(i, color);
  }
  leafMesh.instanceMatrix.needsUpdate = true;
  if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true;
  leafMesh.computeBoundingSphere();
  group.add(leafMesh);

  // 2,600 swaying meadow grass blades & leafy stems both inside and feathering outside the heart
  const bladeGeo = createBladeGeometry();
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0x2c5c36,
    roughness: 0.94,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const bladeCount = 2600;
  const bladeMesh = new THREE.InstancedMesh(bladeGeo, bladeMat, bladeCount);
  for (let i = 0; i < bladeCount; i++) {
    const u = rand() * Math.PI * 2;
    const isInner = rand() > 0.30;
    const rad = isInner ? Math.sqrt(rand()) * 0.88 : 0.94 + rand() * 0.95;
    const pt = sampleHeartContour(u, rad);
    dummy.position.set(
      pt.x + (rand() - 0.5) * 0.7,
      -0.16,
      pt.z + (rand() - 0.5) * 0.7
    );
    dummy.rotation.set(
      (rand() - 0.5) * 0.35,
      rand() * Math.PI * 2,
      (rand() - 0.5) * 0.35
    );
    const hScale = isInner ? 0.58 + rand() * 0.85 : 0.36 + rand() * 0.62;
    dummy.scale.set(0.85 + rand() * 0.65, hScale, 1);
    dummy.updateMatrix();
    bladeMesh.setMatrixAt(i, dummy.matrix);

    const gTint = 0.66 + rand() * 0.5;
    color.setRGB(0.15 * gTint, 0.38 * gTint, 0.17 * gTint);
    bladeMesh.setColorAt(i, color);
  }
  bladeMesh.instanceMatrix.needsUpdate = true;
  if (bladeMesh.instanceColor) bladeMesh.instanceColor.needsUpdate = true;
  bladeMesh.computeBoundingSphere();
  group.add(bladeMesh);

  // Flower species geometries & matte natural botanical materials
  const flowerGeo = createCuppedBloomGeometry(0.72);
  const shaderMaterials: THREE.ShaderMaterial[] = [];

  // 1) Creamy matte white daisy BORDER softly outlining the heart shape (~720 blossoms)
  const borderCount = 720;
  const borderMat = createFlowerShaderMaterial(textures.flowerAtlas[0], true);
  shaderMaterials.push(borderMat);
  const borderGeo = flowerGeo.clone();
  const borderSeeds = new Float32Array(borderCount);
  const borderColors = new Float32Array(borderCount * 3);
  const borderHeights = new Float32Array(borderCount);
  const borderMesh = new THREE.InstancedMesh(borderGeo, borderMat, borderCount);

  for (let i = 0; i < borderCount; i++) {
    const ring = i % 3;
    const u = (i / borderCount) * Math.PI * 2 + (rand() - 0.5) * 0.03;
    const ringScale = 0.84 + ring * 0.038 + (rand() - 0.5) * 0.025;
    const pt = sampleHeartContour(u, ringScale);
    const y = 0.44 + (2 - ring) * 0.14 + rand() * 0.28;

    dummy.position.set(pt.x, y, pt.z);
    dummy.rotation.set(
      (rand() - 0.5) * 0.38,
      rand() * Math.PI * 2,
      (rand() - 0.5) * 0.38
    );
    const s = 0.72 + rand() * 0.70;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    borderMesh.setMatrixAt(i, dummy.matrix);

    borderSeeds[i] = rand();
    borderHeights[i] = y;
    const warmth = rand();
    color.setRGB(
      0.86 + warmth * 0.05,
      0.83 + warmth * 0.04,
      0.77 + (1 - warmth) * 0.08
    );
    borderColors[i * 3] = color.r;
    borderColors[i * 3 + 1] = color.g;
    borderColors[i * 3 + 2] = color.b;
  }
  borderGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(borderSeeds, 1));
  borderGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(borderColors, 3));
  borderGeo.setAttribute('aHeight', new THREE.InstancedBufferAttribute(borderHeights, 1));
  borderMesh.instanceMatrix.needsUpdate = true;
  borderMesh.computeBoundingSphere();
  group.add(borderMesh);

  // 2) Dense natural interior garden (~3,800 blooms) + soft scattered outer wildflowers
  const speciesCounts = [980, 1020, 980, 820];
  const instancedSpecies: THREE.InstancedMesh[] = [];
  const outerScatterCount = 240;

  for (let sp = 0; sp < 4; sp++) {
    const innerCount = speciesCounts[sp];
    const outerPart = Math.floor(outerScatterCount / 4);
    const count = innerCount + outerPart;
    const geo = flowerGeo.clone();
    const mat = createFlowerShaderMaterial(textures.flowerAtlas[sp], false);
    shaderMaterials.push(mat);

    const seeds = new Float32Array(count);
    const colors = new Float32Array(count * 3);
    const heights = new Float32Array(count);
    const mesh = new THREE.InstancedMesh(geo, mat, count);

    for (let i = 0; i < count; i++) {
      const isOuter = i >= innerCount;
      const u = rand() * Math.PI * 2;
      const radFactor = isOuter
        ? 1.02 + Math.pow(rand(), 1.4) * 0.72
        : Math.pow(rand(), 0.56) * 0.82;
      const pt = sampleHeartContour(u, radFactor);

      const dome = isOuter
        ? 0.0
        : Math.cos(Math.min(1, radFactor / 0.82) * (Math.PI * 0.45)) * 0.58;
      const y = isOuter ? 0.08 + rand() * 0.36 : 0.28 + dome + rand() * 0.76;

      dummy.position.set(
        pt.x + (rand() - 0.5) * 0.4,
        y,
        pt.z + (rand() - 0.5) * 0.4
      );
      dummy.rotation.set(
        (rand() - 0.5) * 0.52,
        rand() * Math.PI * 2,
        (rand() - 0.5) * 0.52
      );
      const s = isOuter ? 0.38 + rand() * 0.52 : 0.48 + rand() * 1.16;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      seeds[i] = rand();
      heights[i] = y;

      // Blend rich natural botanical tones with a light touch of original vivid accents
      const useNatural = rand() > 0.22;
      const palette = useNatural ? NATURAL_FLOWER_PALETTE : FLOWER_PALETTE;
      const paletteHex = palette[Math.floor(rand() * palette.length)];
      color.setHex(paletteHex);
      const hsl = { h: 0, s: 0, l: 0 };
      color.getHSL(hsl);
      color.setHSL(
        (hsl.h + (rand() - 0.5) * 0.04 + 1) % 1,
        Math.min(0.82, hsl.s * (0.76 + rand() * 0.2)),
        Math.min(0.72, hsl.l * (0.78 + rand() * 0.22))
      );
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
    geo.setAttribute('aColor', new THREE.InstancedBufferAttribute(colors, 3));
    geo.setAttribute('aHeight', new THREE.InstancedBufferAttribute(heights, 1));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
    instancedSpecies.push(mesh);
  }

  // 3) Hero multi-part 3D flowers placed along the low spiral flythrough path (matte velvet)
  const heroGroup = new THREE.Group();
  const heroPlacements: Array<{
    kind: 'daisy' | 'rose';
    x: number;
    y: number;
    z: number;
    scale: number;
    rotX: number;
    rotY: number;
    rotZ: number;
    col?: number;
    emi?: number;
  }> = [
    { kind: 'daisy', x: -1.8, y: 1.55, z: 2.2, scale: 1.18, rotX: 0.18, rotY: 0.4, rotZ: -0.08 },
    { kind: 'daisy', x: -0.2, y: 1.38, z: 3.4, scale: 0.94, rotX: 0.24, rotY: 1.2, rotZ: 0.06 },
    { kind: 'daisy', x: -3.4, y: 1.2, z: 1.1, scale: 0.9, rotX: 0.12, rotY: 2.1, rotZ: -0.14 },
    { kind: 'daisy', x: 1.4, y: 1.32, z: 1.9, scale: 0.82, rotX: 0.15, rotY: 0.8, rotZ: 0.05 },

    {
      kind: 'rose',
      x: 2.6,
      y: 1.72,
      z: -1.6,
      scale: 1.24,
      rotX: 0.22,
      rotY: 0.9,
      rotZ: 0.12,
      col: 0xd99b5d,
      emi: 0x3b1e08,
    },
    {
      kind: 'rose',
      x: 0.8,
      y: 1.46,
      z: -2.8,
      scale: 0.98,
      rotX: 0.16,
      rotY: 2.3,
      rotZ: -0.08,
      col: 0xcc6188,
      emi: 0x380f20,
    },
    {
      kind: 'rose',
      x: -2.4,
      y: 1.5,
      z: -2.4,
      scale: 1.06,
      rotX: 0.2,
      rotY: 1.7,
      rotZ: 0.06,
      col: 0xdcb46c,
      emi: 0x382208,
    },
    {
      kind: 'rose',
      x: 4.1,
      y: 1.24,
      z: 0.4,
      scale: 0.9,
      rotX: 0.26,
      rotY: 0.2,
      rotZ: -0.12,
      col: 0x9b6bc2,
      emi: 0x221036,
    },
  ];

  const heroItems: Array<{ mesh: THREE.Group; baseY: number; phase: number }> = [];
  heroPlacements.forEach((p, idx) => {
    const m =
      p.kind === 'daisy'
        ? buildHeroDaisy(textures, p.scale)
        : buildHeroRose(textures, p.col ?? 0xd99b5d, p.emi ?? 0x3b1e08, p.scale);
    m.position.set(p.x, p.y, p.z);
    m.rotation.set(p.rotX, p.rotY, p.rotZ);
    heroGroup.add(m);
    heroItems.push({ mesh: m, baseY: p.y, phase: idx * 1.13 });
  });
  group.add(heroGroup);

  // Subtle soft mist/twilight atmospheric glow (much softer, no harsh cone shine)
  const shaftMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.025 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float vertical = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
        float radial = sin(vUv.x * 3.1415926 * 2.0) * 0.2 + 0.8;
        float pulse = 0.92 + 0.08 * sin(uTime * 0.6);
        vec3 col = mix(vec3(0.88, 0.78, 0.66), vec3(0.74, 0.72, 0.88), vUv.y);
        gl_FragColor = vec4(col, vertical * radial * pulse * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const shaftGeo = new THREE.ConeGeometry(13.5, 28, 32, 1, true);
  const shaftMesh = new THREE.Mesh(shaftGeo, shaftMat);
  shaftMesh.position.set(0, 13.5, 0);
  shaftMesh.rotation.z = 0.14;
  group.add(shaftMesh);

  const update = (
    elapsed: number,
    timelineT: number,
    rippleTime: number,
    rippleOrigin: THREE.Vector2
  ) => {
    const fade =
      1.0 - THREE.MathUtils.smoothstep(timelineT, 0.56, 0.78) * 0.72;

    for (let i = 0; i < shaderMaterials.length; i++) {
      const m = shaderMaterials[i];
      m.uniforms.uTime.value = elapsed;
      m.uniforms.uTimeline.value = timelineT;
      m.uniforms.uRippleTime.value = rippleTime;
      m.uniforms.uRippleOrigin.value.copy(rippleOrigin);
      m.uniforms.uFade.value = fade;
    }

    for (let i = 0; i < heroItems.length; i++) {
      const h = heroItems[i];
      h.mesh.position.y = h.baseY + Math.sin(elapsed * 1.1 + h.phase) * 0.045;
      h.mesh.rotation.z = Math.sin(elapsed * 0.8 + h.phase) * 0.035;
    }

    shaftMat.uniforms.uTime.value = elapsed;
    shaftMat.uniforms.uOpacity.value = 0.025 * fade;

    bedMat.opacity = fade;
    bedMat.transparent = fade < 0.99;
    groundMesh.visible = fade > 0.08;
    stoneMesh.visible = fade > 0.1;
    bladeMesh.visible = fade > 0.12;
    heroGroup.visible = fade > 0.14;
    shaftMesh.visible = fade > 0.08;
  };

  const dispose = () => {
    groundGeo.dispose();
    groundMat.dispose();
    bedGeo.dispose();
    bedMat.dispose();
    stoneGeo.dispose();
    stoneMat.dispose();
    leafGeo.dispose();
    leafMat.dispose();
    bladeGeo.dispose();
    bladeMat.dispose();
    flowerGeo.dispose();
    borderGeo.dispose();
    borderMat.dispose();
    shaftGeo.dispose();
    shaftMat.dispose();
    shaderMaterials.forEach((m) => m.dispose());
    instancedSpecies.forEach((m) => m.geometry.dispose());
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((mm) => mm.dispose());
        else obj.material.dispose();
      }
    });
  };

  return { group, update, dispose };
}
