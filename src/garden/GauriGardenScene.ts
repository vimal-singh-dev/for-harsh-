import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  PORTRAIT_CENTER_Y,
  PORTRAIT_CENTER_Z,
  PORTRAIT_PHOTOS,
  TOTAL_DURATION_SECONDS,
} from './constants';
import { createProceduralTextures } from './textures';
import { buildHeartGarden } from './gardenBuilder';
import { buildButterflyVortex } from './butterflyBuilder';
import { buildSkyAndMoon } from './skyAndMoon';
import { buildGauriPortrait } from './portraitBuilder';

export interface SceneCallbacks {
  onTimelineChange: (t: number) => void;
  onModeChange: (mode: 'cinema' | 'walk' | 'orbit') => void;
  onPortraitChange: (index: number) => void;
  onContextLost: (lost: boolean) => void;
  onRippleSound: () => void;
}

// Pre-allocated math helpers (zero GC inside render loop)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _bgStart = new THREE.Color(0x0b0612);
const _bgMid = new THREE.Color(0x160d1f);
const _bgSky = new THREE.Color(0x06091b);
const _bgCurrent = new THREE.Color();
const _ndc = new THREE.Vector2();
const _rayPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _portraitPlane = new THREE.Plane(
  new THREE.Vector3(0, 0, 1),
  -PORTRAIT_CENTER_Z
);

function detectSoftwareWebGL(): boolean {
  const probeCanvas = document.createElement('canvas');
  const gl = probeCanvas.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export class GauriGardenScene {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private pmremGenerator: THREE.PMREMGenerator;
  private envRenderTarget: THREE.WebGLRenderTarget;
  private raycaster = new THREE.Raycaster();

  private textures: ReturnType<typeof createProceduralTextures>;
  private garden: ReturnType<typeof buildHeartGarden>;
  private butterflies: ReturnType<typeof buildButterflyVortex>;
  private sky: ReturnType<typeof buildSkyAndMoon>;
  private portrait: ReturnType<typeof buildGauriPortrait>;

  // Smooth CatmullRom camera choreography matching the reference video
  private camPosCurve: THREE.CatmullRomCurve3;
  private camLookCurve: THREE.CatmullRomCurve3;
  private walkCurve: THREE.CatmullRomCurve3;

  // Animation & interactive state
  private frameId = 0;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private timelineT = 0;
  private walkT = 0;
  private targetSeekT: number | null = null;
  private isPlaying = true;
  private autoCycle = true;
  private mode: 'cinema' | 'walk' | 'orbit' = 'cinema';
  private lastUiSync = 0;
  private lastCycleTime = 0;

  private rippleTime = -10;
  private rippleOrigin = new THREE.Vector2(0, 0);
  private pointerWorld = new THREE.Vector3(0, -99, 0);
  private lastRippleAutoIdx = -1;
  private disposed = false;

  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = false;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = _bgStart.clone();
    this.scene.fog = new THREE.FogExp2(0x0b0612, 0.011);

    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 260);
    this.camera.position.set(0, 34, 10);

    // Studio environment map for hero rose & daisy specular highlights
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = this.pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04
    );
    this.scene.environment = this.envRenderTarget.texture;

    // Balanced soft twilight 3-point lighting rig (natural matte garden light, zero glare)
    const hemi = new THREE.HemisphereLight(0xb8c8f0, 0x241d22, 0.95);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xf6dfbf, 1.32);
    keyLight.position.set(12, 26, 14);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x9fb2de, 0.72);
    rimLight.position.set(-14, 14, -18);
    this.scene.add(rimLight);

    const gardenWarmGlow = new THREE.PointLight(0xebb57b, 2.2, 20, 1.8);
    gardenWarmGlow.position.set(1.5, 4.2, -0.5);
    this.scene.add(gardenWarmGlow);

    const roseRimGlow = new THREE.PointLight(0xd98aa8, 1.4, 16, 1.8);
    roseRimGlow.position.set(-2.5, 3.6, 2.2);
    this.scene.add(roseRimGlow);

    // OrbitControls for interactive exploration
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.maxDistance = 74;
    this.controls.minDistance = 3.2;
    this.controls.addEventListener('start', this.handleUserOrbitStart);

    // Build all procedural 3D subsystems
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    this.garden = buildHeartGarden(this.textures);
    this.scene.add(this.garden.group);

    this.butterflies = buildButterflyVortex(this.textures, 2400);
    this.scene.add(this.butterflies.group);

    this.sky = buildSkyAndMoon(this.textures);
    this.scene.add(this.sky.group);

    this.portrait = buildGauriPortrait(this.textures, maxAniso);
    this.scene.add(this.portrait.group);

    // Camera choreography spline framing the overhead heart garden -> spiral daisies & roses ->
    // butterfly vortex -> wide starry gallery displaying ALL 5 clear portraits of Gauri
    this.camPosCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0, 34, 8.5),                          // 0.00: Overhead heart garden
        new THREE.Vector3(6.5, 24.0, 12.5),                     // 0.14: Beginning spiral arc
        new THREE.Vector3(-4.2, 9.2, 10.6),                     // 0.26: Sweeping toward white daisies
        new THREE.Vector3(-1.4, 3.4, 6.2),                      // 0.34: Skimming hero white daisies
        new THREE.Vector3(5.2, 3.8, 1.4),                       // 0.42: Gliding past golden-apricot rose
        new THREE.Vector3(6.8, 8.6, 14.5),                      // 0.54: Pulling up with butterfly vortex
        new THREE.Vector3(-2.4, 18.8, 29.0),                    // 0.68: Rising into moonlit starry sky
        new THREE.Vector3(0.4, PORTRAIT_CENTER_Y + 0.4, 34.5),  // 0.84: Framing 5-portrait crescent gallery
        new THREE.Vector3(0.0, PORTRAIT_CENTER_Y + 0.2, 32.8),  // 1.00: Clear serene hold
      ],
      false,
      'centripetal',
      0.5
    );

    this.camLookCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0, 0.2, 0.2),
        new THREE.Vector3(0, 0.5, 0.2),
        new THREE.Vector3(-0.8, 1.2, 1.6),
        new THREE.Vector3(-1.2, 1.5, 1.4),
        new THREE.Vector3(1.6, 1.5, -1.2),
        new THREE.Vector3(0, 9.5, -2.0),
        new THREE.Vector3(0, PORTRAIT_CENTER_Y - 1.5, PORTRAIT_CENTER_Z - 2.0),
        new THREE.Vector3(0, PORTRAIT_CENTER_Y - 0.6, PORTRAIT_CENTER_Z - 2.2),
        new THREE.Vector3(0, PORTRAIT_CENTER_Y - 0.5, PORTRAIT_CENTER_Z - 2.2),
      ],
      false,
      'centripetal',
      0.5
    );

    // Closed eye-level path weaving gently *inside* the heart flower bed
    // past the mossy meadow stones, hero white daisies, and matte velvet roses
    this.walkCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-4.2, 2.05, 5.2),
        new THREE.Vector3(-1.1, 1.82, 4.6), // right beside hero white daisies
        new THREE.Vector3(2.8, 1.92, 3.6),
        new THREE.Vector3(5.6, 1.95, 0.2),  // skimming lavender rose & daisy border
        new THREE.Vector3(4.2, 1.88, -3.6), // beside golden-apricot velvet rose
        new THREE.Vector3(0.4, 1.82, -4.8), // looking across blush pink rose
        new THREE.Vector3(-3.8, 1.96, -3.8),// drifting past warm buttercream rose
        new THREE.Vector3(-6.2, 2.12, 0.8), // sweeping inside the western heart lobe
      ],
      true,
      'centripetal',
      0.5
    );

    // Very subtle bloom strictly on hardware WebGL GPUs (no shine blowout on petals)
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.09,
        0.32,
        0.92
      );
      this.composer.addPass(this.bloomPass);
    }

    // Event bindings
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.resizeObserver = new ResizeObserver(this.handleResize);
    this.resizeObserver.observe(this.container);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.updateCameraAndScene(0.016);
    this.tick();
  }

  private handleUserOrbitStart = () => {
    if (this.mode !== 'orbit') {
      this.mode = 'orbit';
      this.callbacks.onModeChange('orbit');
    }
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost(true);
  };

  private handleContextRestored = () => {
    this.callbacks.onContextLost(false);
  };

  private handlePointerMove = (e: PointerEvent) => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(_ndc, this.camera);
    const activePlane = this.timelineT > 0.62 ? _portraitPlane : _rayPlane;
    if (this.raycaster.ray.intersectPlane(activePlane, _vecA)) {
      this.pointerWorld.lerp(_vecA, 0.35);
    }
  };

  private pointerDownPos = { x: 0, y: 0 };

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos.x = e.clientX;
    this.pointerDownPos.y = e.clientY;
    const onUp = (upEvent: PointerEvent) => {
      window.removeEventListener('pointerup', onUp);
      const dist = Math.hypot(
        upEvent.clientX - this.pointerDownPos.x,
        upEvent.clientY - this.pointerDownPos.y
      );
      if (dist < 18) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        _ndc.x = ((upEvent.clientX - rect.left) / rect.width) * 2 - 1;
        _ndc.y = -((upEvent.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(_ndc, this.camera);

        // Allow clicking directly on any of the floating portraits in the starry sky!
        if (this.timelineT > 0.62) {
          const hits = this.raycaster.intersectObjects(
            this.portrait.hitTargets,
            false
          );
          if (hits.length > 0) {
            const idx = hits[0].object.userData?.portraitIndex;
            if (typeof idx === 'number' && idx !== this.portrait.getActiveIndex()) {
              this.setActivePortrait(idx);
              return;
            }
          }
        }

        if (this.raycaster.ray.intersectPlane(_rayPlane, _vecA)) {
          this.triggerRipple(_vecA.x, _vecA.z);
        } else {
          this.triggerRipple(0, 0);
        }

        // Touching the garden starts/continues from that point toward the images;
        // once at the images, touching cycles to the next image in cyclic order.
        if (this.timelineT < 0.72) {
          this.isPlaying = true;
          this.mode = 'cinema';
          this.targetSeekT = null;
          this.callbacks.onModeChange('cinema');
        } else {
          this.nextPortrait();
        }
      } else if (this.timelineT < 0.72) {
        // Even after a drag/pan in the garden, continue the journey toward the images
        this.isPlaying = true;
        this.mode = 'cinema';
        this.targetSeekT = null;
        this.callbacks.onModeChange('cinema');
      }
    };
    window.addEventListener('pointerup', onUp);
  };

  private handleResize = () => {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(width, height);
    }
  };

  public setPlaying(playing: boolean): void {
    this.isPlaying = playing;
    if (playing && this.timelineT >= 0.995) {
      this.timelineT = 0;
    }
  }

  public setAutoCycle(enabled: boolean): void {
    this.autoCycle = enabled;
    this.lastCycleTime = this.elapsed;
  }

  public setActivePortrait(index: number): void {
    const safeIdx =
      ((index % PORTRAIT_PHOTOS.length) + PORTRAIT_PHOTOS.length) %
      PORTRAIT_PHOTOS.length;
    this.portrait.setActiveIndex(safeIdx);
    this.lastCycleTime = this.elapsed;
    this.triggerRipple(0, 0);
    this.callbacks.onPortraitChange(safeIdx);
  }

  public nextPortrait(): void {
    this.setActivePortrait(this.portrait.getActiveIndex() + 1);
  }

  public prevPortrait(): void {
    this.setActivePortrait(this.portrait.getActiveIndex() - 1);
  }

  public setMode(mode: 'cinema' | 'walk' | 'orbit'): void {
    this.mode = mode;
    if (mode === 'cinema' || mode === 'walk') {
      this.controls.enableRotate = true;
    }
    if (mode === 'walk') {
      // Keep the garden lush, sunlit-at-dusk, and alive with fluttering butterflies
      this.targetSeekT = 0.28;
      this.timelineT = 0.28;
      this.isPlaying = true;
      this.callbacks.onTimelineChange(0.28);
    }
  }

  public seek(t: number): void {
    const clamped = Math.max(0, Math.min(1, t));
    this.targetSeekT = clamped;
    this.timelineT = clamped;
    this.lastCycleTime = this.elapsed;
    this.callbacks.onTimelineChange(clamped);
    if (this.mode === 'orbit') {
      this.camLookCurve.getPointAt(clamped, this.controls.target);
    }
  }

  public replay(): void {
    this.mode = 'cinema';
    this.callbacks.onModeChange('cinema');
    this.timelineT = 0;
    this.targetSeekT = null;
    this.isPlaying = true;
    this.lastRippleAutoIdx = -1;
    this.lastCycleTime = this.elapsed;
    this.triggerRipple(0, 0);
    this.callbacks.onTimelineChange(0);
  }

  public triggerRipple(x = 0, z = 0): void {
    this.rippleTime = this.elapsed;
    this.rippleOrigin.set(x, z);
    this.callbacks.onRippleSound();
  }

  private updateCameraAndScene(delta: number): void {
    const dt = Math.min(delta, 0.08);
    this.elapsed += dt;

    if (this.isPlaying && (this.mode === 'cinema' || this.mode === 'orbit')) {
      this.timelineT = Math.min(
        1.0,
        this.timelineT + dt / TOTAL_DURATION_SECONDS
      );
    } else if (this.mode === 'walk') {
      // Keep the garden phase softly breathing so blooms stay full & butterflies rise gently
      this.timelineT = THREE.MathUtils.damp(
        this.timelineT,
        0.31 + Math.sin(this.elapsed * 0.16) * 0.04,
        2.5,
        dt
      );
      if (this.isPlaying) {
        this.walkT = (this.walkT + dt / 28) % 1.0;
      }
    } else if (this.targetSeekT !== null) {
      this.timelineT = THREE.MathUtils.damp(
        this.timelineT,
        this.targetSeekT,
        8,
        dt
      );
      if (Math.abs(this.timelineT - this.targetSeekT) < 0.002) {
        this.targetSeekT = null;
      }
    }

    // Gently cycle through all photos in cyclic order once settled in the starry Gauri gallery
    if (
      this.autoCycle &&
      this.timelineT >= 0.80 &&
      this.elapsed - this.lastCycleTime > 4.6
    ) {
      this.lastCycleTime = this.elapsed;
      const next = (this.portrait.getActiveIndex() + 1) % PORTRAIT_PHOTOS.length;
      this.portrait.setActiveIndex(next);
      this.callbacks.onPortraitChange(next);
      this.rippleTime = this.elapsed;
      this.rippleOrigin.set(0, 0);
    }

    const rippleBeats = [0.18, 0.42, 0.84];
    for (let i = 0; i < rippleBeats.length; i++) {
      if (
        this.timelineT >= rippleBeats[i] &&
        this.timelineT < rippleBeats[i] + 0.025 &&
        this.lastRippleAutoIdx !== i
      ) {
        this.lastRippleAutoIdx = i;
        this.rippleTime = this.elapsed;
        this.rippleOrigin.set(0, 0);
      }
    }

    // Blend sky background & fog smoothly from garden twilight -> moonlit starry indigo
    if (this.timelineT < 0.42) {
      _bgCurrent.lerpColors(_bgStart, _bgMid, this.timelineT / 0.42);
    } else {
      _bgCurrent.lerpColors(
        _bgMid,
        _bgSky,
        THREE.MathUtils.smoothstep(this.timelineT, 0.42, 0.72)
      );
    }
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(_bgCurrent);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(_bgCurrent);
      this.scene.fog.density =
        0.0115 - THREE.MathUtils.smoothstep(this.timelineT, 0.5, 0.85) * 0.008;
    }

    if (this.mode === 'cinema') {
      this.camPosCurve.getPointAt(this.timelineT, _vecA);
      this.camLookCurve.getPointAt(this.timelineT, _vecB);

      const holdWeight = THREE.MathUtils.smoothstep(this.timelineT, 0.78, 1.0);
      _vecA.x += Math.sin(this.elapsed * 0.32) * (0.45 + holdWeight * 1.1);
      _vecA.y += Math.cos(this.elapsed * 0.26) * (0.2 + holdWeight * 0.3);

      const dampLambda = this.isSoftwareGl ? 18 : 4.2;
      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        _vecA.x,
        dampLambda,
        dt
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        _vecA.y,
        dampLambda,
        dt
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        _vecA.z,
        dampLambda,
        dt
      );

      this.controls.target.x = THREE.MathUtils.damp(
        this.controls.target.x,
        _vecB.x,
        dampLambda,
        dt
      );
      this.controls.target.y = THREE.MathUtils.damp(
        this.controls.target.y,
        _vecB.y,
        dampLambda,
        dt
      );
      this.controls.target.z = THREE.MathUtils.damp(
        this.controls.target.z,
        _vecB.z,
        dampLambda,
        dt
      );
    } else if (this.mode === 'walk') {
      this.walkCurve.getPointAt(this.walkT, _vecA);
      // Look gently ahead along the curved path, biased softly toward the heart garden center
      this.walkCurve.getPointAt((this.walkT + 0.11) % 1.0, _vecB);
      _vecB.lerp(new THREE.Vector3(0, 1.55, 0), 0.34);

      // Soft natural walking breath bob without dizziness
      _vecA.y += Math.sin(this.elapsed * 2.1) * 0.08;
      _vecA.x += Math.cos(this.elapsed * 1.05) * 0.05;

      const dampLambda = this.isSoftwareGl ? 18 : 3.2;
      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        _vecA.x,
        dampLambda,
        dt
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        _vecA.y,
        dampLambda,
        dt
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        _vecA.z,
        dampLambda,
        dt
      );

      this.controls.target.x = THREE.MathUtils.damp(
        this.controls.target.x,
        _vecB.x,
        dampLambda,
        dt
      );
      this.controls.target.y = THREE.MathUtils.damp(
        this.controls.target.y,
        _vecB.y,
        dampLambda,
        dt
      );
      this.controls.target.z = THREE.MathUtils.damp(
        this.controls.target.z,
        _vecB.z,
        dampLambda,
        dt
      );
    }

    this.controls.update();

    this.garden.update(
      this.elapsed,
      this.timelineT,
      this.rippleTime,
      this.rippleOrigin
    );
    this.butterflies.update(this.elapsed, this.timelineT, this.pointerWorld);
    this.sky.update(this.elapsed, this.timelineT);
    this.portrait.update(
      this.elapsed,
      this.timelineT,
      this.pointerWorld,
      this.rippleTime
    );

    if (this.elapsed - this.lastUiSync > 0.08) {
      this.lastUiSync = this.elapsed;
      this.callbacks.onTimelineChange(this.timelineT);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;
    const delta = this.clock.getDelta();
    this.updateCameraAndScene(delta);

    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.controls.removeEventListener('start', this.handleUserOrbitStart);
    this.controls.dispose();

    this.garden.dispose();
    this.butterflies.dispose();
    this.sky.dispose();
    this.portrait.dispose();
    this.textures.dispose();
    this.envRenderTarget.dispose();
    this.pmremGenerator.dispose();
    if (this.composer) {
      this.composer.dispose();
    }
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
