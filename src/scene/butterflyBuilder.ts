import * as THREE from 'three';
import {
  BUTTERFLY_PALETTE,
  PORTRAIT_CENTER_Y,
  PORTRAIT_CENTER_Z,
  PORTRAIT_HEIGHT,
  PORTRAIT_WIDTH,
  createSeededRandom,
  sampleHeartContour,
} from './constants';
import type { ProceduralTextures } from './textures';

export interface ButterflySystem {
  group: THREE.Group;
  update: (elapsed: number, timelineT: number, pointerWorld: THREE.Vector3) => void;
  dispose: () => void;
}

function createWingShaderMaterial(
  wingMap: THREE.CanvasTexture,
  sideSign: 1 | -1
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: wingMap },
      uTime: { value: 0 },
      uTimeline: { value: 0 },
      uSide: { value: sideSign },
      uPortraitCenter: {
        value: new THREE.Vector3(0, PORTRAIT_CENTER_Y, PORTRAIT_CENTER_Z),
      },
      uPointer: { value: new THREE.Vector3(0, -99, 0) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aGardenPos;
      attribute vec3 aOrbitOffset;
      attribute vec3 aColor;
      attribute float aSeed;
      attribute float aScale;

      uniform float uTime;
      uniform float uTimeline;
      uniform float uSide;
      uniform vec3 uPortraitCenter;
      uniform vec3 uPointer;

      varying vec2 vUv;
      varying vec3 vColor;
      varying float vShimmer;

      mat2 rot2d(float a) {
        float c = cos(a);
        float s = sin(a);
        return mat2(c, -s, s, c);
      }

      void main() {
        vUv = uv;
        vColor = aColor;

        // Staggered launch right OUT of the flower garden!
        // Early birds lift at t=0.18 while others follow through t=0.45
        float launchDelay = aSeed * 0.24;
        float takeOff = smoothstep(0.18 + launchDelay, 0.44 + launchDelay * 0.8, uTimeline);
        float liftP = smoothstep(0.42, 0.72, uTimeline);
        float settleP = smoothstep(0.68, 0.90, uTimeline);

        // Resting perched inside the flower heads (gently breathing before takeoff)
        vec3 perched = aGardenPos;
        vec3 gHover = aGardenPos + vec3(
          sin(uTime * 0.85 + aSeed * 19.0) * 1.25,
          2.2 + aSeed * 4.8 + sin(uTime * 1.6 + aSeed * 27.0) * 0.65,
          cos(uTime * 0.78 + aSeed * 15.0) * 1.25
        );
        vec3 gPos = mix(perched, gHover, takeOff);

        // Massive ascending double-helix butterfly vortex from the flowers up to the moon
        float vortexAngle = aSeed * 6.28318 * 3.0 + liftP * (4.8 + aSeed * 3.2) + uTime * 0.44;
        float vortexRadius = mix(length(aGardenPos.xz) * 0.92 + 1.2, 4.2 + aSeed * 13.5, liftP);
        vec3 vPos = vec3(
          cos(vortexAngle) * vortexRadius,
          mix(gPos.y, ${PORTRAIT_CENTER_Y.toFixed(2)} + (aSeed - 0.5) * 18.5, liftP),
          sin(vortexAngle) * vortexRadius * 0.72
        );

        // Portrait frame & living crescent-gallery swarm around Palak's 5 portraits
        float haloAngle = aSeed * 6.28318 + uTime * (0.16 + fract(aSeed * 7.3) * 0.14);
        vec3 pPos = uPortraitCenter + aOrbitOffset;
        pPos.x += sin(haloAngle) * (0.65 + fract(aSeed * 3.1) * 1.1);
        pPos.y += cos(haloAngle * 1.2 + aSeed * 11.0) * 0.6;
        pPos.z += sin(haloAngle * 0.8) * 1.2;

        vec3 basePos = mix(gPos, vPos, liftP);
        basePos = mix(basePos, pPos, settleP);

        // Gentle interactive scatter away from pointer
        vec3 toPtr = basePos - uPointer;
        float dPtr = length(toPtr);
        if (dPtr < 4.5 && dPtr > 0.001) {
          basePos += normalize(toPtr) * (1.0 - dPtr / 4.5) * 2.2;
        }

        // Slow delicate wing fan while perched on flowers, rapid flutter during takeoff & vortex!
        float flapFreq = mix(3.4, 15.5, max(takeOff * 0.7, liftP * (1.0 - settleP * 0.35)));
        float flap = sin(uTime * (flapFreq + fract(aSeed * 5.7) * 4.5) + aSeed * 41.0);
        float flapAmp = mix(0.45, 1.08, max(takeOff, settleP * 0.85));
        float wingAngle = uSide * (0.22 + flap * flapAmp);

        vShimmer = 0.78 + 0.14 * (flap * 0.5 + 0.5);

        vec3 local = position * aScale;
        float cy = cos(wingAngle);
        float sy = sin(wingAngle);
        vec3 flapped = vec3(
          local.x * cy - local.y * sy,
          local.x * sy + local.y * cy,
          local.z
        );

        float yaw = mix(aSeed * 6.28318 + uTime * 0.25, vortexAngle + 1.57, liftP);
        yaw = mix(yaw, sin(uTime * 0.55 + aSeed * 9.0) * 0.55, settleP);
        flapped.xz = rot2d(yaw) * flapped.xz;
        float pitch = mix(-0.18, 0.72, settleP);
        flapped.yz = rot2d(pitch) * flapped.yz;

        vec4 worldPos = modelMatrix * vec4(basePos + flapped, 1.0);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vShimmer;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.08) discard;
        vec3 col = tex.rgb * vColor * (0.94 * vShimmer);
        gl_FragColor = vec4(col, tex.a * 0.92);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
  });
}

export function buildButterflyVortex(
  textures: ProceduralTextures,
  count = 2400
): ButterflySystem {
  const group = new THREE.Group();
  const rand = createSeededRandom(98765432);

  const leftGeo = new THREE.PlaneGeometry(0.56, 0.58, 1, 1);
  leftGeo.translate(0.28, 0, 0);
  leftGeo.rotateX(-Math.PI / 2);

  const rightGeo = new THREE.PlaneGeometry(0.56, 0.58, 1, 1);
  rightGeo.translate(-0.28, 0, 0);
  rightGeo.rotateX(-Math.PI / 2);

  const gardenPositions = new Float32Array(count * 3);
  const orbitOffsets = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const scales = new Float32Array(count);
  const color = new THREE.Color();

  for (let i = 0; i < count; i++) {
    // Perched right on/inside the heart garden flowers before lifting off!
    const u = rand() * Math.PI * 2;
    const rad = Math.pow(rand(), 0.62) * 0.88;
    const pt = sampleHeartContour(u, rad);
    const perchedY = 0.62 + rand() * 0.92;

    gardenPositions[i * 3] = pt.x + (rand() - 0.5) * 0.85;
    gardenPositions[i * 3 + 1] = perchedY;
    gardenPositions[i * 3 + 2] = pt.z + (rand() - 0.5) * 0.85;

    // 52% of butterflies tightly weave a shimmering oval frame RIGHT AROUND Palak's hero portrait!
    // The other 48% dance around the 4 flanking crescent portraits & starry moonlit sky.
    const angle = rand() * Math.PI * 2;
    if (i < count * 0.52) {
      const ringR = 0.88 + Math.pow(rand(), 1.3) * 0.34;
      orbitOffsets[i * 3] = Math.cos(angle) * (PORTRAIT_WIDTH * 0.5) * ringR;
      orbitOffsets[i * 3 + 1] = Math.sin(angle) * (PORTRAIT_HEIGHT * 0.5) * ringR;
      orbitOffsets[i * 3 + 2] = (rand() - 0.5) * 2.4 + 0.35;
    } else {
      const wideR = 1.05 + rand() * 1.45;
      orbitOffsets[i * 3] = Math.cos(angle) * 18.0 * wideR;
      orbitOffsets[i * 3 + 1] = Math.sin(angle) * 11.5 * (0.7 + rand() * 0.65);
      orbitOffsets[i * 3 + 2] = -3.0 + (rand() - 0.5) * 12.0;
    }

    const hex = BUTTERFLY_PALETTE[Math.floor(rand() * BUTTERFLY_PALETTE.length)];
    color.setHex(hex);
    const hsl = { h: 0, s: 0, l: 0 };
    color.getHSL(hsl);
    color.setHSL(
      (hsl.h + (rand() - 0.5) * 0.05 + 1) % 1,
      Math.min(1, hsl.s * 1.08),
      Math.min(0.84, hsl.l * (0.95 + rand() * 0.14))
    );
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;

    seeds[i] = rand();
    scales[i] = i < 36 ? 1.1 + rand() * 0.9 : 0.34 + rand() * 0.58;
  }

  const attachAttributes = (geo: THREE.BufferGeometry) => {
    geo.setAttribute(
      'aGardenPos',
      new THREE.InstancedBufferAttribute(gardenPositions, 3)
    );
    geo.setAttribute(
      'aOrbitOffset',
      new THREE.InstancedBufferAttribute(orbitOffsets, 3)
    );
    geo.setAttribute('aColor', new THREE.InstancedBufferAttribute(colors, 3));
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
    geo.setAttribute('aScale', new THREE.InstancedBufferAttribute(scales, 1));
  };

  attachAttributes(leftGeo);
  attachAttributes(rightGeo);

  const leftMat = createWingShaderMaterial(textures.butterflyWingLeft, 1);
  const rightMat = createWingShaderMaterial(textures.butterflyWingRight, -1);

  const leftMesh = new THREE.InstancedMesh(leftGeo, leftMat, count);
  const rightMesh = new THREE.InstancedMesh(rightGeo, rightMat, count);
  leftMesh.frustumCulled = false;
  rightMesh.frustumCulled = false;
  leftMesh.renderOrder = 4;
  rightMesh.renderOrder = 4;

  const identity = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    leftMesh.setMatrixAt(i, identity);
    rightMesh.setMatrixAt(i, identity);
  }
  leftMesh.instanceMatrix.needsUpdate = true;
  rightMesh.instanceMatrix.needsUpdate = true;

  group.add(leftMesh);
  group.add(rightMesh);

  const update = (
    elapsed: number,
    timelineT: number,
    pointerWorld: THREE.Vector3
  ) => {
    leftMat.uniforms.uTime.value = elapsed;
    leftMat.uniforms.uTimeline.value = timelineT;
    leftMat.uniforms.uPointer.value.copy(pointerWorld);

    rightMat.uniforms.uTime.value = elapsed;
    rightMat.uniforms.uTimeline.value = timelineT;
    rightMat.uniforms.uPointer.value.copy(pointerWorld);
  };

  const dispose = () => {
    leftGeo.dispose();
    rightGeo.dispose();
    leftMat.dispose();
    rightMat.dispose();
  };

  return { group, update, dispose };
}
