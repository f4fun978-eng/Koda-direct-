import { memo, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, RotateCw } from 'lucide-react';
import type { CategoryId } from '../types/store';
import { DEPARTMENTS, getDepartmentById } from '../data/catalog';
import { createContactShadowTexture, createTravertineTextures } from '../three/proceduralTextures';
import {
  applyExplodeAmount,
  buildDepartmentShowcaseModel,
  disposeObject3D,
  disposeSharedTextures,
} from '../three/productModels';

type CameraPreset = 'studio' | 'front' | 'top';
type LightingPreset = 'daylight' | 'warm' | 'noir' | 'holiday';

const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  studio: { pos: [3.42, 2.38, 4.02], target: [0, 0.08, 0] },
  front: { pos: [0.08, 1.08, 4.25], target: [0, 0.08, 0] },
  top: { pos: [0.25, 3.85, 2.05], target: [0, 0.0, 0] },
};

const LIGHTING_PRESETS: Record<
  LightingPreset,
  {
    label: string;
    bg: number;
    floor: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    keyColor: number;
    keyIntensity: number;
    rimColor: number;
    rimIntensity: number;
    exposure: number;
  }
> = {
  daylight: {
    label: 'Daylight',
    bg: 0xeee8dc,
    floor: 0xe6dfd2,
    hemiSky: 0xfff6ea,
    hemiGround: 0xb7a692,
    hemiIntensity: 0.56,
    keyColor: 0xfff2dc,
    keyIntensity: 1.72,
    rimColor: 0xf4f8ff,
    rimIntensity: 0.72,
    exposure: 0.84,
  },
  warm: {
    label: 'Warm',
    bg: 0xefe5d8,
    floor: 0xe6d9c9,
    hemiSky: 0xffe4c4,
    hemiGround: 0xa68c72,
    hemiIntensity: 0.52,
    keyColor: 0xffd29a,
    keyIntensity: 1.88,
    rimColor: 0xffeed6,
    rimIntensity: 0.65,
    exposure: 0.82,
  },
  noir: {
    label: 'Noir',
    bg: 0x15181d,
    floor: 0x191d23,
    hemiSky: 0x8aa8d0,
    hemiGround: 0x22262e,
    hemiIntensity: 0.48,
    keyColor: 0xfff0da,
    keyIntensity: 2.2,
    rimColor: 0x99c2ff,
    rimIntensity: 1.48,
    exposure: 0.94,
  },
  holiday: {
    label: 'Holiday',
    bg: 0x0f1f19,
    floor: 0x13261f,
    hemiSky: 0xffe6bd,
    hemiGround: 0x1a342a,
    hemiIntensity: 0.52,
    keyColor: 0xffd18a,
    keyIntensity: 2.18,
    rimColor: 0xd8ecff,
    rimIntensity: 1.48,
    exposure: 0.94,
  },
};

interface ProductShowroom3DProps {
  activeCategory: CategoryId;
  onSelectCategory: (id: CategoryId) => void;
  onShopDepartment: (id: CategoryId) => void;
  compact?: boolean;
  christmasMode?: boolean;
  theme?: 'light' | 'dark';
}

export const ProductShowroom3D = memo(function ProductShowroom3D({
  activeCategory,
  onSelectCategory,
  onShopDepartment,
  compact = false,
  christmasMode = false,
  theme = 'light',
}: ProductShowroom3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('studio');
  const [lightingPreset, setLightingPreset] = useState<LightingPreset>(
    christmasMode ? 'holiday' : theme === 'dark' ? 'noir' : 'daylight'
  );
  const [explodeLevel, setExplodeLevel] = useState(0);
  const [autoSpin, setAutoSpin] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const activeCategoryRef = useRef<CategoryId>(activeCategory);
  const autoSpinRef = useRef(autoSpin);
  const explodeTargetRef = useRef(explodeLevel / 100);
  const christmasModeRef = useRef(christmasMode);
  const switchModelRef = useRef<((id: CategoryId) => void) | null>(null);
  const setCameraTargetRef = useRef<((preset: CameraPreset) => void) | null>(null);
  const setLightingTargetRef = useRef<((preset: LightingPreset) => void) | null>(null);
  const setSnowVisibleRef = useRef<((visible: boolean) => void) | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);

  activeCategoryRef.current = activeCategory;
  autoSpinRef.current = autoSpin;
  explodeTargetRef.current = explodeLevel / 100;
  christmasModeRef.current = christmasMode;

  // Keyboard shortcut 'H' for Cinema / Zen Mode (zero occlusion)
  useEffect(() => {
    if (compact) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'h') return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      setDockCollapsed((v) => !v);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [compact]);

  useEffect(() => {
    switchModelRef.current?.(activeCategory);
  }, [activeCategory]);

  useEffect(() => {
    setCameraTargetRef.current?.(cameraPreset);
  }, [cameraPreset]);

  useEffect(() => {
    setLightingPreset((cur) => {
      if (christmasMode) return 'holiday';
      if (cur === 'holiday') return theme === 'dark' ? 'noir' : 'daylight';
      return theme === 'dark' ? 'noir' : 'daylight';
    });
  }, [theme, christmasMode]);

  useEffect(() => {
    setSnowVisibleRef.current?.(christmasMode);
  }, [christmasMode]);

  useEffect(() => {
    setLightingTargetRef.current?.(lightingPreset);
  }, [lightingPreset]);

  useEffect(() => {
    requestRenderRef.current?.();
  }, [explodeLevel]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) {
      setWebglUnavailable(true);
      return;
    }

    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererParam = debugExt ? debugExt.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpuString = String(gl.getParameter(rendererParam) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuString);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = LIGHTING_PRESETS.daylight.exposure;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    container.replaceChildren();
    container.appendChild(renderer.domElement);

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      setWebglUnavailable(true);
    };
    const handleContextRestored = () => {
      setWebglUnavailable(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    const initialLight =
      LIGHTING_PRESETS[christmasModeRef.current ? 'holiday' : theme === 'dark' ? 'noir' : 'daylight'];
    const bgColorObj = new THREE.Color(initialLight.bg);
    scene.background = bgColorObj;
    const fog = new THREE.FogExp2(initialLight.bg, 0.08);
    scene.fog = fog;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.68;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 40);
    camera.position.set(...CAMERA_PRESETS.studio.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 1.9;
    controls.maxDistance = 5.4;
    controls.maxPolarAngle = Math.PI / 2.08;
    controls.minPolarAngle = 0.25;
    controls.target.set(...CAMERA_PRESETS.studio.target);

    // 3-Point Studio Rig with Warm Key / Cool Hemisphere Contrast
    const hemiLight = new THREE.HemisphereLight(
      initialLight.hemiSky,
      initialLight.hemiGround,
      initialLight.hemiIntensity
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(initialLight.keyColor, initialLight.keyIntensity);
    keyLight.position.set(3.8, 5.4, 3.6);
    if (!isSoftwareGl) {
      const shadowSize = window.innerWidth < 768 ? 512 : 768;
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(shadowSize, shadowSize);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 16;
      keyLight.shadow.camera.left = -3;
      keyLight.shadow.camera.right = 3;
      keyLight.shadow.camera.top = 3;
      keyLight.shadow.camera.bottom = -3;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(initialLight.rimColor, initialLight.rimIntensity);
    rimLight.position.set(-4.2, 2.8, -3.2);
    scene.add(rimLight);

    // Studio Softbox Panels (RectAreaLight on hardware GPUs only)
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const topSoftbox = new THREE.RectAreaLight(0xfffaf0, 1.8, 3.6, 2.2);
      topSoftbox.position.set(0, 3.8, 0.4);
      topSoftbox.lookAt(0, 0.3, 0);
      scene.add(topSoftbox);

      const sideSoftbox = new THREE.RectAreaLight(0xeef5ff, 1.1, 2.4, 2.4);
      sideSoftbox.position.set(-3.2, 1.6, 2.2);
      sideSoftbox.lookAt(0, 0.35, 0);
      scene.add(sideSoftbox);
    }

    // Architectural Studio Floor & Sculpted Travertine Turntable Plinth
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const travertine = createTravertineTextures(maxAniso);
    const shadowTex = createContactShadowTexture();

    const floorGeo = new THREE.CircleGeometry(14, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      color: initialLight.floor,
      roughness: 0.94,
      metalness: 0,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.22;
    floor.receiveShadow = true;
    scene.add(floor);

    const contactShadowGeo = new THREE.CircleGeometry(1.72, 36);
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const contactShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = -0.2;
    scene.add(contactShadow);

    const turntableGroup = new THREE.Group();
    scene.add(turntableGroup);

    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0xe9e2d6,
      map: travertine.map,
      bumpMap: travertine.bumpMap,
      bumpScale: 0.018,
      roughness: 0.84,
      metalness: 0.02,
    });
    const plinthBase = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.38, 0.22, 48), plinthMat);
    plinthBase.position.y = -0.11;
    plinthBase.receiveShadow = true;
    turntableGroup.add(plinthBase);

    const subPlinthMat = new THREE.MeshStandardMaterial({
      color: 0x26211c,
      roughness: 0.72,
      metalness: 0.08,
    });
    const subPlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.44, 1.49, 0.09, 48),
      subPlinthMat
    );
    subPlinth.position.y = -0.185;
    subPlinth.receiveShadow = true;
    turntableGroup.add(subPlinth);

    const brassTrim = new THREE.Mesh(
      new THREE.TorusGeometry(1.33, 0.017, 12, 64),
      new THREE.MeshPhysicalMaterial({
        color: 0xc9a056,
        metalness: 0.95,
        roughness: 0.16,
        anisotropy: 0.78,
        clearcoat: 0.35,
      })
    );
    brassTrim.rotation.x = Math.PI / 2;
    brassTrim.position.y = -0.004;
    turntableGroup.add(brassTrim);

    const innerBrassBevel = new THREE.Mesh(
      new THREE.TorusGeometry(1.18, 0.0055, 8, 64),
      brassTrim.material
    );
    innerBrassBevel.rotation.x = Math.PI / 2;
    innerBrassBevel.position.y = 0.004;
    turntableGroup.add(innerBrassBevel);

    const innerShadow = new THREE.Mesh(
      new THREE.CircleGeometry(1.05, 32),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.38,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    innerShadow.rotation.x = -Math.PI / 2;
    innerShadow.position.y = 0.008;
    turntableGroup.add(innerShadow);

    const stageHolder = new THREE.Group();
    stageHolder.position.y = 0.01;
    turntableGroup.add(stageHolder);

    // Heavier single-draw-call festive snowfall & warm gold bokeh motes for Christmas Mode
    const snowCount = 220;
    const snowPositions = new Float32Array(snowCount * 3);
    const snowBaseX = new Float32Array(snowCount);
    const snowBaseZ = new Float32Array(snowCount);
    const snowPhases = new Float32Array(snowCount);
    const snowSpeeds = new Float32Array(snowCount);
    const snowColors = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      const a = i * 2.39996;
      const r = 0.45 + ((i * 23) % 100) * 0.025;
      const bx = Math.cos(a) * r;
      const bz = Math.sin(a) * r;
      snowBaseX[i] = bx;
      snowBaseZ[i] = bz;
      snowPhases[i] = i * 0.73;
      snowPositions[i * 3] = bx;
      snowPositions[i * 3 + 1] = ((i * 31) % 100) * 0.036 - 0.12;
      snowPositions[i * 3 + 2] = bz;
      snowSpeeds[i] = 0.32 + (i % 9) * 0.055;
      const isWarmGold = i % 5 === 0;
      snowColors[i * 3] = isWarmGold ? 0.98 : 0.96;
      snowColors[i * 3 + 1] = isWarmGold ? 0.85 : 0.98;
      snowColors[i * 3 + 2] = isWarmGold ? 0.54 : 1.0;
    }
    const snowSpriteCanvas = document.createElement('canvas');
    snowSpriteCanvas.width = 32;
    snowSpriteCanvas.height = 32;
    const ssCtx = snowSpriteCanvas.getContext('2d');
    if (ssCtx) {
      const grad = ssCtx.createRadialGradient(16, 16, 1, 16, 16, 15);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.42, 'rgba(255,255,255,0.68)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ssCtx.fillStyle = grad;
      ssCtx.fillRect(0, 0, 32, 32);
    }
    const snowSpriteTex = new THREE.CanvasTexture(snowSpriteCanvas);
    snowSpriteTex.colorSpace = THREE.SRGBColorSpace;
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
    snowGeo.setAttribute('color', new THREE.BufferAttribute(snowColors, 3));
    const snowMat = new THREE.PointsMaterial({
      size: 0.115,
      map: snowSpriteTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const snowPoints = new THREE.Points(snowGeo, snowMat);
    snowPoints.visible = christmasModeRef.current;
    scene.add(snowPoints);

    setSnowVisibleRef.current = (visible: boolean) => {
      snowPoints.visible = visible;
      if (isSoftwareGl) requestRender();
    };

    const modelCache = new Map<CategoryId, { group: THREE.Group; textures: THREE.Texture[] }>();
    const sharedTextures = new Map<string, unknown>();
    let currentModel: { group: THREE.Group; textures: THREE.Texture[] } | null = null;
    let currentExplode = 0;
    let frameId = 0;
    let idleWarmHandle = 0;
    let idleWarmUsesRic = false;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    function getOrBuildDepartment(categoryId: CategoryId) {
      let entry = modelCache.get(categoryId);
      if (!entry) {
        entry = buildDepartmentShowcaseModel(
          categoryId,
          isSoftwareGl,
          maxAniso,
          sharedTextures
        );
        entry.group.visible = false;
        stageHolder.add(entry.group);
        modelCache.set(categoryId, entry);
      }
      return entry;
    }

    const targetCamPos = new THREE.Vector3(...CAMERA_PRESETS.studio.pos);
    const targetLookAt = new THREE.Vector3(...CAMERA_PRESETS.studio.target);
    let transitionActive = false;

    function afterDraw(cb: () => void) {
      const ctxGl = renderer.getContext() as WebGL2RenderingContext;
      const sync = ctxGl.fenceSync(ctxGl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      ctxGl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && ctxGl.getSyncParameter(sync, ctxGl.SYNC_STATUS);
        if (state === ctxGl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) ctxGl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        if (currentModel && isSoftwareGl) {
          currentExplode = explodeTargetRef.current;
          applyExplodeAmount(currentModel.group, currentExplode);
        }
        controls.update();
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    requestRenderRef.current = () => {
      if (isSoftwareGl) requestRender();
    };

    function mountDepartment(categoryId: CategoryId) {
      if (currentModel) {
        currentModel.group.visible = false;
      }
      const next = getOrBuildDepartment(categoryId);
      currentModel = next;
      const explodeVal = isSoftwareGl ? explodeTargetRef.current : currentExplode;
      applyExplodeAmount(next.group, explodeVal);
      next.group.visible = true;
      if (isSoftwareGl) {
        turntableGroup.rotation.y = 0;
        requestRender();
      }
    }

    switchModelRef.current = mountDepartment;

    setCameraTargetRef.current = (preset: CameraPreset) => {
      const cfg = CAMERA_PRESETS[preset];
      targetCamPos.set(...cfg.pos);
      targetLookAt.set(...cfg.target);
      if (isSoftwareGl) {
        camera.position.copy(targetCamPos);
        controls.target.copy(targetLookAt);
        requestRender();
      } else {
        transitionActive = true;
      }
    };

    setLightingTargetRef.current = (preset: LightingPreset) => {
      const cfg = LIGHTING_PRESETS[preset];
      bgColorObj.setHex(cfg.bg);
      fog.color.setHex(cfg.bg);
      floorMat.color.setHex(cfg.floor);
      hemiLight.color.setHex(cfg.hemiSky);
      hemiLight.groundColor.setHex(cfg.hemiGround);
      hemiLight.intensity = cfg.hemiIntensity;
      keyLight.color.setHex(cfg.keyColor);
      keyLight.intensity = cfg.keyIntensity;
      rimLight.color.setHex(cfg.rimColor);
      rimLight.intensity = cfg.rimIntensity;
      renderer.toneMappingExposure = cfg.exposure;
      if (isSoftwareGl) {
        requestRender();
      }
    };

    const handleControlStart = () => {
      transitionActive = false;
    };
    const handleControlChange = () => {
      if (isSoftwareGl) requestRender();
    };
    controls.addEventListener('start', handleControlStart);
    controls.addEventListener('change', handleControlChange);

    mountDepartment(activeCategoryRef.current);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let lastTimeMs = performance.now();
    let isVisibleInViewport = true;
    let isScrollingPage = false;
    let scrollResumeTimer = 0;
    let loopRunning = false;

    function shouldAnimate(): boolean {
      return !disposed && !isSoftwareGl && isVisibleInViewport && !document.hidden && !isScrollingPage;
    }

    function startLoopIfNeeded() {
      if (loopRunning || !shouldAnimate()) return;
      loopRunning = true;
      lastTimeMs = performance.now();
      frameId = requestAnimationFrame(tick);
    }

    function stopLoop() {
      if (!loopRunning) return;
      loopRunning = false;
      cancelAnimationFrame(frameId);
    }

    function tick() {
      if (!shouldAnimate()) {
        loopRunning = false;
        return;
      }
      const nowMs = performance.now();
      const dt = Math.min((nowMs - lastTimeMs) / 1000, 0.05);
      lastTimeMs = nowMs;

      if (autoSpinRef.current) {
        turntableGroup.rotation.y += dt * 0.38;
      }

      if (snowPoints.visible) {
        const posAttr = snowGeo.getAttribute('position') as THREE.BufferAttribute;
        const swayTime = nowMs * 0.0012;
        for (let i = 0; i < snowCount; i++) {
          let y = posAttr.getY(i) - snowSpeeds[i] * dt;
          if (y < -0.18) y = 3.35;
          const phase = snowPhases[i] + swayTime;
          posAttr.setXYZ(
            i,
            snowBaseX[i] + Math.sin(phase) * 0.14,
            y,
            snowBaseZ[i] + Math.cos(phase * 0.85) * 0.11
          );
        }
        posAttr.needsUpdate = true;
        snowPoints.rotation.y += dt * 0.075;
      }

      if (currentModel) {
        const nextExplode = THREE.MathUtils.damp(
          currentExplode,
          explodeTargetRef.current,
          7,
          dt
        );
        if (Math.abs(nextExplode - currentExplode) > 0.0005) {
          currentExplode = nextExplode;
          applyExplodeAmount(currentModel.group, currentExplode);
        }
      }

      if (transitionActive) {
        const alpha = 1 - Math.exp(-6.5 * dt);
        camera.position.lerp(targetCamPos, alpha);
        controls.target.lerp(targetLookAt, alpha);
        if (
          camera.position.distanceTo(targetCamPos) < 0.015 &&
          controls.target.distanceTo(targetLookAt) < 0.015
        ) {
          camera.position.copy(targetCamPos);
          controls.target.copy(targetLookAt);
          transitionActive = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);
      frameId = requestAnimationFrame(tick);
    }

    // Pause WebGL completely when scrolled off-screen to keep page scrolling at 60–120fps
    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const visible = Boolean(entries[0]?.isIntersecting);
              isVisibleInViewport = visible;
              if (visible) {
                startLoopIfNeeded();
              } else {
                stopLoop();
              }
            },
            { threshold: 0.02 }
          )
        : null;
    intersectionObserver?.observe(container);

    // Yield WebGL briefly during active page scroll so browser scroll compositor never drops frames
    const handlePassiveScroll = () => {
      if (isSoftwareGl || disposed) return;
      isScrollingPage = true;
      stopLoop();
      window.clearTimeout(scrollResumeTimer);
      scrollResumeTimer = window.setTimeout(() => {
        isScrollingPage = false;
        startLoopIfNeeded();
      }, 110);
    };
    window.addEventListener('scroll', handlePassiveScroll, { passive: true });

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoopIfNeeded();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    if (isSoftwareGl) {
      requestRender();
    } else {
      startLoopIfNeeded();
    }

    // Pre-build remaining departments during browser idle slices on real GPUs so even first clicks are instant
    if (!isSoftwareGl) {
      const pendingIds = DEPARTMENTS.map((d) => d.id).filter(
        (id) => id !== activeCategoryRef.current
      );
      let warmIdx = 0;
      const ric = (
        window as unknown as {
          requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
          cancelIdleCallback?: (handle: number) => void;
        }
      ).requestIdleCallback;

      const scheduleWarm = () => {
        if (disposed || warmIdx >= pendingIds.length) return;
        const runStep = () => {
          if (disposed || warmIdx >= pendingIds.length) return;
          if (isScrollingPage || document.hidden) {
            idleWarmUsesRic = false;
            idleWarmHandle = window.setTimeout(scheduleWarm, 260);
            return;
          }
          getOrBuildDepartment(pendingIds[warmIdx++]);
          if (warmIdx < pendingIds.length) {
            scheduleWarm();
          }
        };
        if (typeof ric === 'function') {
          idleWarmUsesRic = true;
          idleWarmHandle = ric(runStep, { timeout: 600 });
        } else {
          idleWarmUsesRic = false;
          idleWarmHandle = window.setTimeout(runStep, 180);
        }
      };

      idleWarmUsesRic = false;
      idleWarmHandle = window.setTimeout(scheduleWarm, 350);
    }

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || disposed) return;
      const w = Math.max(Math.floor(entry.contentRect.width), 280);
      const h = Math.max(Math.floor(entry.contentRect.height), 280);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (isSoftwareGl) requestRender();
      else if (isVisibleInViewport) renderer.render(scene, camera);
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      loopRunning = false;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      const cancelRic = (
        window as unknown as { cancelIdleCallback?: (handle: number) => void }
      ).cancelIdleCallback;
      if (idleWarmUsesRic && typeof cancelRic === 'function') {
        cancelRic(idleWarmHandle);
      } else {
        window.clearTimeout(idleWarmHandle);
      }
      window.clearTimeout(scrollResumeTimer);
      window.removeEventListener('scroll', handlePassiveScroll);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      intersectionObserver?.disconnect();
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlStart);
      controls.removeEventListener('change', handleControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      modelCache.forEach((entry) => {
        disposeObject3D(entry.group, entry.textures);
      });
      modelCache.clear();
      disposeSharedTextures(sharedTextures);
      snowGeo.dispose();
      snowMat.dispose();
      snowSpriteTex.dispose();
      subPlinth.geometry.dispose();
      subPlinthMat.dispose();
      innerBrassBevel.geometry.dispose();
      travertine.map.dispose();
      travertine.bumpMap.dispose();
      shadowTex.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      contactShadowGeo.dispose();
      contactShadowMat.dispose();
      envTarget.dispose();
      renderer.dispose();
    };
  }, []);

  const dept = getDepartmentById(activeCategory);
  const currentIdx = DEPARTMENTS.findIndex((d) => d.id === activeCategory);

  const cycleDepartment = (dir: -1 | 1) => {
    const nextIdx = (currentIdx + dir + DEPARTMENTS.length) % DEPARTMENTS.length;
    onSelectCategory(DEPARTMENTS[nextIdx].id);
  };

  return (
    <div
      data-testid="product-showroom-3d"
      data-category={activeCategory}
      data-lighting={lightingPreset}
      data-explode={explodeLevel}
      className={`relative w-full overflow-hidden rounded-2xl border border-[#DDD6CA] bg-[#EFE9DD] dark:border-[#2E2A25] dark:bg-[#16191E] ${
        compact ? 'h-[320px] sm:h-[340px]' : 'h-[380px] sm:h-[460px] lg:h-[550px]'
      }`}
    >
      {/* Isolated WebGL mount container */}
      {!webglUnavailable ? (
        <div
          ref={mountRef}
          className="h-full w-full cursor-grab active:cursor-grabbing"
          aria-label={`Interactive 3D showroom displaying ${dept.name}`}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-[#EFE9DD] p-6 text-center dark:bg-[#191715]">
          {dept.heroImage ? (
            <img
              src={dept.heroImage}
              alt={dept.name}
              referrerPolicy="no-referrer"
              className="h-full w-full rounded-xl object-cover"
            />
          ) : (
            <div>
              <p className="text-sm font-semibold text-[#181411] dark:text-[#F4EFE6]">
                {dept.featured3DLabel}
              </p>
              <p className="mt-1 text-xs text-[#615850] dark:text-[#A39A90]">{dept.featured3DSpec}</p>
            </div>
          )}
        </div>
      )}

      {/* Minimal Top-Left Spec Overlay (solid rgba, zero backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute left-3 top-3 max-w-[80%] rounded-xl border border-[#181411]/10 bg-[#FFFEFA]/94 px-3 py-2 shadow-xs dark:border-[#F4EFE6]/12 dark:bg-[#171513]/94 sm:left-4 sm:top-4 sm:px-3.5 sm:py-2.5">
        <div className="flex items-center gap-2 text-[11px] font-medium text-[#615850] dark:text-[#A39A90]">
          <span className="font-mono tabular-nums">
            {String(dept.index).padStart(2, '0')} / 10
          </span>
          <span aria-hidden="true">·</span>
          <span>3D Studio</span>
        </div>
        <p className="mt-0.5 truncate text-xs font-bold text-[#181411] dark:text-[#F4EFE6] sm:text-sm">
          {dept.featured3DLabel}
        </p>
      </div>

      {/* Collapsible Unified Bottom Control Dock (Zero Viewport Occlusion) */}
      {!compact && (
        <div className="pointer-events-none absolute inset-x-0 bottom-2.5 flex flex-col items-center px-2.5 sm:bottom-3 sm:px-3">
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            aria-expanded={!dockCollapsed}
            aria-label={dockCollapsed ? 'Show 3D showroom controls' : 'Hide 3D showroom controls'}
            className="pointer-events-auto mb-1.5 inline-flex items-center gap-1 rounded-lg border border-[#181411]/12 bg-[#FFFEFA]/95 px-2.5 py-1 text-[11px] font-medium text-[#181411] shadow-xs transition-colors hover:bg-[#181411] hover:text-white dark:border-[#F4EFE6]/15 dark:bg-[#171513]/95 dark:text-[#F4EFE6] dark:hover:bg-[#F4EFE6] dark:hover:text-[#181411] whitespace-nowrap"
          >
            {dockCollapsed ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
            <span>{dockCollapsed ? 'Show Controls (H)' : 'Hide Controls (H)'}</span>
          </button>

          {!dockCollapsed && (
            <div className="pointer-events-auto flex w-full max-w-[720px] flex-col gap-2 rounded-xl border border-[#181411]/12 bg-[#FFFEFA]/95 px-2.5 py-2 shadow-sm dark:border-[#F4EFE6]/14 dark:bg-[#171513]/95 sm:px-3 sm:py-2.5">
              {/* Row 1: Department Cycle, Camera Views, Spin & Explore CTA */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => cycleDepartment(-1)}
                    aria-label="Previous 3D category"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#DDD6CA] text-[#181411] transition-colors hover:bg-[#F5F1E9] dark:border-[#342F2A] dark:text-[#F4EFE6] dark:hover:bg-[#24201C]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="min-w-[104px] text-center text-xs font-semibold text-[#181411] dark:text-[#F4EFE6] whitespace-nowrap sm:min-w-[122px]">
                    {dept.shortName}
                  </span>
                  <button
                    type="button"
                    onClick={() => cycleDepartment(1)}
                    aria-label="Next 3D category"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#DDD6CA] text-[#181411] transition-colors hover:bg-[#F5F1E9] dark:border-[#342F2A] dark:text-[#F4EFE6] dark:hover:bg-[#24201C]"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <div
                  className="hidden items-center gap-1 rounded-lg bg-[#EFE9DD] p-0.5 dark:bg-[#24201C] sm:flex"
                  role="group"
                  aria-label="Camera angle"
                >
                  {(['studio', 'front', 'top'] as CameraPreset[]).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCameraPreset(preset)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                        cameraPreset === preset
                          ? 'bg-[#181411] text-white dark:bg-[#F4EFE6] dark:text-[#181411]'
                          : 'text-[#615850] hover:text-[#181411] dark:text-[#A39A90] dark:hover:text-[#F4EFE6]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAutoSpin((s) => !s)}
                    aria-pressed={autoSpin}
                    aria-label={
                      autoSpin ? 'Pause 3D turntable rotation' : 'Resume 3D turntable rotation'
                    }
                    className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      autoSpin
                        ? 'border-[#181411] bg-[#181411] text-white dark:border-[#F4EFE6] dark:bg-[#F4EFE6] dark:text-[#181411]'
                        : 'border-[#DDD6CA] bg-white text-[#181411] hover:bg-[#F5F1E9] dark:border-[#342F2A] dark:bg-[#221F1C] dark:text-[#F4EFE6]'
                    }`}
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Spin</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onShopDepartment(dept.id)}
                    className="inline-flex h-8 items-center rounded-lg bg-[var(--brand-primary)] px-3 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-primary-hover)] whitespace-nowrap"
                  >
                    Open Category
                  </button>
                </div>
              </div>

              {/* Row 2: Exploded-View Inspection Slider + Studio Lighting Rig Presets */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#EAE2D6] pt-2 dark:border-[#2B2723]">
                <div className="flex min-w-[150px] flex-1 items-center gap-2">
                  <label
                    htmlFor="showroom-explode-slider"
                    className="text-[11px] font-semibold text-[#615850] dark:text-[#A39A90] whitespace-nowrap"
                  >
                    Explode
                  </label>
                  <input
                    id="showroom-explode-slider"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={explodeLevel}
                    onChange={(e) => setExplodeLevel(Number(e.target.value))}
                    className="h-1.5 flex-1 accent-[var(--brand-primary)]"
                  />
                  <span className="w-8 text-right font-mono text-[11px] font-semibold text-[#181411] tabular-nums dark:text-[#F4EFE6]">
                    {explodeLevel}%
                  </span>
                </div>

                <div
                  className="flex items-center gap-1 rounded-lg bg-[#EFE9DD] p-0.5 dark:bg-[#24201C]"
                  role="group"
                  aria-label="Studio lighting preset"
                >
                  {(['daylight', 'warm', 'noir', 'holiday'] as LightingPreset[]).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setLightingPreset(preset)}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                        lightingPreset === preset
                          ? preset === 'holiday'
                            ? 'bg-[#1B4332] text-[#F3D27A]'
                            : 'bg-[#181411] text-white dark:bg-[#F4EFE6] dark:text-[#181411]'
                          : 'text-[#615850] hover:text-[#181411] dark:text-[#A39A90] dark:hover:text-[#F4EFE6]'
                      }`}
                    >
                      {LIGHTING_PRESETS[preset].label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
});
