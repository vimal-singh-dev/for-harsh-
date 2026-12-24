import * as THREE from 'three';
import {
  PORTRAIT_CENTER_Y,
  PORTRAIT_CENTER_Z,
  createSeededRandom,
} from './constants';
import type { ProceduralTextures } from './textures';

export interface SkyAndMoonSystem {
  group: THREE.Group;
  update: (elapsed: number, timelineT: number) => void;
  dispose: () => void;
}

export function buildSkyAndMoon(textures: ProceduralTextures): SkyAndMoonSystem {
  const group = new THREE.Group();
  const rand = createSeededRandom(424242);

  // 1) Twinkling cosmic starfield (4,200 stars distributed on a giant celestial sphere)
  const starCount = 4200;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const starSizes = new Float32Array(starCount);
  const starSeeds = new Float32Array(starCount);
  const color = new THREE.Color();

  for (let i = 0; i < starCount; i++) {
    const r = 68 + rand() * 80;
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(1 - rand() * 1.45); // dense upper hemisphere & horizon
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = Math.abs(r * Math.cos(phi)) - 8;
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const tint = rand();
    if (tint < 0.65) color.setHex(0xffffff);
    else if (tint < 0.82) color.setHex(0xc9d8ff);
    else if (tint < 0.94) color.setHex(0xffe9cc);
    else color.setHex(0xffd0ec);

    starColors[i * 3] = color.r;
    starColors[i * 3 + 1] = color.g;
    starColors[i * 3 + 2] = color.b;

    starSizes[i] = 1.4 + Math.pow(rand(), 2.8) * 6.5;
    starSeeds[i] = rand();
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('aColor', new THREE.BufferAttribute(starColors, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
  starGeo.setAttribute('aSeed', new THREE.BufferAttribute(starSeeds, 1));

  const starMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMap: { value: textures.softGlow },
      uOpacity: { value: 0.75 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aSeed;

      uniform float uTime;
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vColor = aColor;
        vTwinkle = 0.45 + 0.55 * sin(uTime * (1.2 + aSeed * 3.8) + aSeed * 40.0);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * (160.0 / max(20.0, -mvPos.z)) * (0.7 + vTwinkle * 0.45);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.05) discard;
        gl_FragColor = vec4(vColor, tex.a * vTwinkle * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const stars = new THREE.Points(starGeo, starMat);
  group.add(stars);

  // 2) Luminous full moon high in the starry sky (visible during vortex rise & framing behind Gauri)
  const moonGroup = new THREE.Group();
  moonGroup.position.set(0, PORTRAIT_CENTER_Y + 4.5, PORTRAIT_CENTER_Z - 30);

  const moonMat = new THREE.MeshBasicMaterial({
    map: textures.moonMap,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
  });
  const moonPlane = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), moonMat);
  moonGroup.add(moonPlane);

  const haloMat = new THREE.MeshBasicMaterial({
    map: textures.softGlow,
    color: 0xd9e2ff,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const haloPlane = new THREE.Mesh(new THREE.PlaneGeometry(46, 46), haloMat);
  haloPlane.position.z = -1;
  moonGroup.add(haloPlane);

  // Layered dreamy nocturnal clouds drifting gently across the moonlit sky
  const cloudPlanes: Array<{
    mesh: THREE.Mesh;
    baseX: number;
    speed: number;
    mat: THREE.MeshBasicMaterial;
  }> = [];
  const cloudConfigs = [
    { x: -12, y: -3, z: -2.2, w: 32, h: 14, op: 0.24, speed: 0.22 },
    { x: 14, y: 1.5, z: -1.8, w: 34, h: 16, op: 0.22, speed: -0.18 },
    { x: -4, y: 7.5, z: -2.5, w: 28, h: 12, op: 0.18, speed: 0.14 },
    { x: 8, y: -6.5, z: -1.4, w: 30, h: 13, op: 0.20, speed: 0.16 },
  ];
  for (const cfg of cloudConfigs) {
    const cMat = new THREE.MeshBasicMaterial({
      map: textures.cloudWisp,
      transparent: true,
      opacity: cfg.op,
      depthWrite: false,
    });
    const cMesh = new THREE.Mesh(new THREE.PlaneGeometry(cfg.w, cfg.h), cMat);
    cMesh.position.set(cfg.x, cfg.y, cfg.z);
    moonGroup.add(cMesh);
    cloudPlanes.push({ mesh: cMesh, baseX: cfg.x, speed: cfg.speed, mat: cMat });
  }
  group.add(moonGroup);

  // 3) Warm rising fairy-light pollen motes / fireflies bridging the garden & starry sky
  const moteCount = 1350;
  const motePositions = new Float32Array(moteCount * 3);
  const moteColors = new Float32Array(moteCount * 3);
  const moteSeeds = new Float32Array(moteCount);

  for (let i = 0; i < moteCount; i++) {
    const r = rand() * 24;
    const a = rand() * Math.PI * 2;
    motePositions[i * 3] = Math.cos(a) * r;
    motePositions[i * 3 + 1] = rand() * 38;
    motePositions[i * 3 + 2] = Math.sin(a) * r;

    const palettePick = rand();
    if (palettePick < 0.4) color.setHex(0xffe09c);
    else if (palettePick < 0.72) color.setHex(0xffb5d8);
    else color.setHex(0xd4b8ff);

    moteColors[i * 3] = color.r;
    moteColors[i * 3 + 1] = color.g;
    moteColors[i * 3 + 2] = color.b;
    moteSeeds[i] = rand();
  }

  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  moteGeo.setAttribute('aColor', new THREE.BufferAttribute(moteColors, 3));
  moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(moteSeeds, 1));

  const moteMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMap: { value: textures.sparkle },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aSeed;

      uniform float uTime;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vColor = aColor;
        vec3 pos = position;
        // Gently float upward & loop seamlessly
        pos.y = mod(pos.y + uTime * (0.45 + aSeed * 0.55), 38.0);
        pos.x += sin(uTime * 0.7 + aSeed * 25.0) * 0.9;
        pos.z += cos(uTime * 0.65 + aSeed * 21.0) * 0.9;

        float flick = sin(uTime * (2.2 + aSeed * 3.5) + aSeed * 33.0) * 0.5 + 0.5;
        vAlpha = 0.25 + flick * 0.75;

        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = (2.8 + aSeed * 5.8) * (72.0 / max(8.0, -mvPos.z));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.06) discard;
        gl_FragColor = vec4(vColor, tex.a * vAlpha * 0.44);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);

  const update = (elapsed: number, timelineT: number) => {
    starMat.uniforms.uTime.value = elapsed;
    starMat.uniforms.uOpacity.value =
      0.55 + THREE.MathUtils.smoothstep(timelineT, 0.35, 0.68) * 0.45;
    moteMat.uniforms.uTime.value = elapsed;

    const moonVis = THREE.MathUtils.smoothstep(timelineT, 0.36, 0.60);
    // Dim moon slightly once Gauri's radiant portrait settles in front of it
    const moonFinalFade = 1.0 - THREE.MathUtils.smoothstep(timelineT, 0.74, 0.92) * 0.52;
    moonMat.opacity = moonVis * moonFinalFade * 0.95;
    haloMat.opacity = moonVis * moonFinalFade * 0.44;
    moonPlane.position.y = Math.sin(elapsed * 0.25) * 0.3;

    for (const c of cloudPlanes) {
      c.mesh.position.x = c.baseX + Math.sin(elapsed * 0.08 + c.baseX) * 2.8;
      c.mat.opacity = moonVis * 0.24;
    }
  };

  const dispose = () => {
    starGeo.dispose();
    starMat.dispose();
    moonPlane.geometry.dispose();
    moonMat.dispose();
    haloPlane.geometry.dispose();
    haloMat.dispose();
    cloudPlanes.forEach((c) => {
      c.mesh.geometry.dispose();
      c.mat.dispose();
    });
    moteGeo.dispose();
    moteMat.dispose();
  };

  return { group, update, dispose };
}
