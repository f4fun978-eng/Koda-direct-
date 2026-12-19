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
type LightingPreset = 'daylight' | 'warm' | 'noir';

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
    bg: 0xf1f1f3,
    floor: 0xe8e8ec,
    hemiSky: 0xffffff,
    hemiGround: 0xbcbcc4,
    hemiIntensity: 0.62,
    keyColor: 0xfff8ef,
    keyIntensity: 1.72,
    rimColor: 0xf4f8ff,
    rimIntensity: 0.78,
    exposure: 0.86,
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
    bg: 0x141417,
    floor: 0x1a1a1f,
    hemiSky: 0x9ab0d0,
    hemiGround: 0x22222a,
    hemiIntensity: 0.5,
    keyColor: 0xfff4e4,
    keyIntensity: 2.2,
    rimColor: 0x99c2ff,
    rimIntensity: 1.48,
    exposure: 0.94,
  },
};

interface ProductShowroom3DProps {
  activeCategory: CategoryId;
  onSelectCategory: (id: CategoryId) => void;
  onShopDepartment: (id: CategoryId) => void;
  compact?: boolean;
  theme?: 'light' | 'dark';
}

export const ProductShowroom3D = memo(function ProductShowroom3D({
  activeCategory,
  onSelectCategory,
  onShopDepartment,
  compact = false,
  theme = 'light',
}: ProductShowroom3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('studio');
  const [lightingPreset, setLightingPreset] = useState<LightingPreset>(
    theme === 'dark' ? 'noir' : 'daylight'
  );
  const [explodeLevel, setExplodeLevel] = useState(0);
  const [autoSpin, setAutoSpin] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(true);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const activeCategoryRef = useRef<CategoryId>(activeCategory);
  const autoSpinRef = useRef(autoSpin);
  const explodeTargetRef = useRef(explodeLevel / 100);
  const switchModelRef = useRef<((id: CategoryId) => void) | null>(null);
  const setCameraTargetRef = useRef<((preset: CameraPreset) => void) | null>(null);
  const setLightingTargetRef = useRef<((preset: LightingPreset) => void) | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);

  activeCategoryRef.current = activeCategory;
  autoSpinRef.current = autoSpin;
  explodeTargetRef.current = explodeLevel / 100;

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
    setLightingPreset(theme === 'dark' ? 'noir' : 'daylight');
  }, [theme]);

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
    const initialLight = LIGHTING_PRESETS[theme === 'dark' ? 'noir' : 'daylight'];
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
      renderer.render(scene, camera);
      requestRender();
    } else {
      renderer.render(scene, camera);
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
      className={`relative w-full overflow-hidden rounded-3xl border border-[#E6E6EA] bg-[#F1F1F3] dark:border-[#242429] dark:bg-[#141417] ${
        compact ? 'h-[320px] sm:h-[340px]' : 'h-[380px] sm:h-[460px] lg:h-[520px]'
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

      {/* Quiet Minimal Top-Left Caption */}
      <div className="pointer-events-none absolute left-4 top-4 text-xs font-medium text-[#52525B] dark:text-[#A1A1AA]">
        <span>{dept.shortName}</span>
        <span className="mx-1.5 opacity-40" aria-hidden="true">·</span>
        <span className="font-mono tabular-nums opacity-75">
          {String(dept.index).padStart(2, '0')} / 10
        </span>
      </div>

      {/* Minimal Floating Single-Line Bar with Optional Expandable Controls */}
      {!compact && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex flex-col items-center gap-2 px-3 sm:bottom-4">
          {!dockCollapsed && (
            <div className="pointer-events-auto flex w-full max-w-[460px] flex-col gap-2.5 rounded-2xl border border-[#18181B]/10 bg-white/95 p-3 shadow-lg dark:border-white/10 dark:bg-[#16161A]/95">
              <div className="flex items-center justify-between gap-2">
                <div
                  className="flex items-center gap-1 rounded-lg bg-[#F4F4F5] p-0.5 dark:bg-[#232328]"
                  role="group"
                  aria-label="Camera angle"
                >
                  {(['studio', 'front', 'top'] as CameraPreset[]).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCameraPreset(preset)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-medium capitalize transition-colors whitespace-nowrap ${
                        cameraPreset === preset
                          ? 'bg-[#18181B] text-white dark:bg-[#F4F4F6] dark:text-[#18181B]'
                          : 'text-[#71717A] hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:text-white'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                <div
                  className="flex items-center gap-1 rounded-lg bg-[#F4F4F5] p-0.5 dark:bg-[#232328]"
                  role="group"
                  aria-label="Studio lighting preset"
                >
                  {(['daylight', 'warm', 'noir'] as LightingPreset[]).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setLightingPreset(preset)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                        lightingPreset === preset
                          ? 'bg-[#18181B] text-white dark:bg-[#F4F4F6] dark:text-[#18181B]'
                          : 'text-[#71717A] hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:text-white'
                      }`}
                    >
                      {LIGHTING_PRESETS[preset].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <label
                  htmlFor="showroom-explode-slider"
                  className="text-[11px] font-medium text-[#71717A] dark:text-[#A1A1AA] whitespace-nowrap"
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
                  className="h-1 flex-1 accent-[#18181B] dark:accent-[#F4F4F6]"
                />
                <span className="w-8 text-right font-mono text-[11px] font-medium text-[#18181B] tabular-nums dark:text-[#F4F4F6]">
                  {explodeLevel}%
                </span>
              </div>
            </div>
          )}

          <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-[#18181B]/10 bg-white/95 p-1.5 shadow-sm dark:border-white/10 dark:bg-[#16161A]/95">
            <button
              type="button"
              onClick={() => cycleDepartment(-1)}
              aria-label="Previous 3D category"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[#18181B] transition-colors hover:bg-[#F4F4F5] dark:text-[#F4F4F6] dark:hover:bg-[#232328]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <span className="min-w-[100px] px-1 text-center text-xs font-semibold text-[#18181B] dark:text-[#F4F4F6] whitespace-nowrap">
              {dept.shortName}
            </span>

            <button
              type="button"
              onClick={() => cycleDepartment(1)}
              aria-label="Next 3D category"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[#18181B] transition-colors hover:bg-[#F4F4F5] dark:text-[#F4F4F6] dark:hover:bg-[#232328]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            <span className="mx-0.5 h-5 w-px bg-[#E4E4E7] dark:bg-[#2E2E34]" aria-hidden="true" />

            <button
              type="button"
              onClick={() => setAutoSpin((s) => !s)}
              aria-pressed={autoSpin}
              aria-label={autoSpin ? 'Pause 3D turntable rotation' : 'Resume 3D turntable rotation'}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-xl transition-colors ${
                autoSpin
                  ? 'bg-[#F4F4F5] text-[#18181B] dark:bg-[#26262C] dark:text-[#F4F4F6]'
                  : 'text-[#71717A] hover:bg-[#F4F4F5] dark:text-[#A1A1AA] dark:hover:bg-[#232328]'
              }`}
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setDockCollapsed((v) => !v)}
              aria-expanded={!dockCollapsed}
              aria-label={dockCollapsed ? 'Show 3D showroom controls' : 'Hide 3D showroom controls'}
              className={`inline-flex h-8 items-center gap-1 rounded-xl px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                !dockCollapsed
                  ? 'bg-[#18181B] text-white dark:bg-[#F4F4F6] dark:text-[#18181B]'
                  : 'text-[#52525B] hover:bg-[#F4F4F5] dark:text-[#A1A1AA] dark:hover:bg-[#232328]'
              }`}
            >
              {dockCollapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">Studio</span>
            </button>

            <button
              type="button"
              onClick={() => onShopDepartment(dept.id)}
              className="inline-flex h-8 items-center rounded-xl bg-[var(--brand-primary)] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-primary-hover)] whitespace-nowrap"
            >
              Explore
            </button>
          </div>
        </div>
      )}
    </div>
  );
});
