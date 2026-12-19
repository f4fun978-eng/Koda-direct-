import * as THREE from 'three';

export interface BuildContext {
  isSoftwareGl: boolean;
  maxAnisotropy: number;
  textures: THREE.Texture[];
  sharedTextures?: Map<string, unknown>;
}

export function trackTex<T extends THREE.Texture>(ctx: BuildContext, tex: T): T {
  ctx.textures.push(tex);
  return tex;
}

/** Retrieves or creates a shared procedural texture bundle so base materials are generated once per session. */
export function getCachedResource<T>(
  ctx: BuildContext,
  key: string,
  factory: () => T
): T {
  const cache = ctx.sharedTextures;
  if (cache?.has(key)) {
    return cache.get(key) as T;
  }
  const value = factory();
  if (cache) {
    cache.set(key, value);
  } else if (value && typeof value === 'object') {
    if ('isTexture' in value) {
      ctx.textures.push(value as unknown as THREE.Texture);
    } else {
      Object.values(value).forEach((entry) => {
        if (entry && typeof entry === 'object' && 'isTexture' in entry) {
          ctx.textures.push(entry as unknown as THREE.Texture);
        }
      });
    }
  }
  return value;
}

export function disposeSharedTextures(cache: Map<string, unknown>) {
  const disposed = new Set<THREE.Texture>();
  const disposeMaybeTexture = (val: unknown) => {
    if (val && typeof val === 'object' && 'isTexture' in val) {
      const tex = val as THREE.Texture;
      if (!disposed.has(tex)) {
        disposed.add(tex);
        tex.dispose();
      }
    }
  };
  cache.forEach((value) => {
    disposeMaybeTexture(value);
    if (value && typeof value === 'object' && !('isTexture' in value)) {
      Object.values(value).forEach(disposeMaybeTexture);
    }
  });
  cache.clear();
}

export function makeRoundedBox(
  w: number,
  h: number,
  d: number,
  radius = 0.05,
  bevelSizeOverride?: number
): THREE.ExtrudeGeometry {
  const r = Math.min(radius, w * 0.42, h * 0.42);
  const shape = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);

  const bevel = bevelSizeOverride ?? Math.min(r * 0.35, 0.022);
  const innerDepth = Math.max(0.004, d - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.center();
  return geo;
}

/** Shifts a group vertically so its lowest bounding-box vertex rests at y = targetY */
export function groundToY(obj: THREE.Object3D, targetY = 0) {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  if (Number.isFinite(box.min.y)) {
    obj.position.y += targetY - box.min.y;
  }
}

export function enableShadows(group: THREE.Object3D, cast: boolean) {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = cast;
      obj.receiveShadow = true;
    }
  });
}

/** Single-pass Fresnel glass: avoids expensive secondary transmission render passes while preserving specular depth. */
export function makeGlassMaterial(
  _ctx: BuildContext,
  colorHex: number,
  options?: {
    roughness?: number;
    transmission?: number;
    opacity?: number;
    ior?: number;
    thickness?: number;
    attenuationColor?: number;
    depthWrite?: boolean;
  }
): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: options?.roughness ?? 0.06,
    metalness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    ior: options?.ior ?? 1.52,
    reflectivity: 0.9,
    envMapIntensity: 1.45,
    opacity: options?.opacity ?? 0.44,
    transparent: true,
    depthWrite: options?.depthWrite ?? false,
  });
}

export function createDecalMaterial(
  map: THREE.Texture,
  roughness = 0.42,
  metalness = 0.04
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map,
    roughness,
    metalness,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}

export function annotateExplodeMetadata(root: THREE.Group) {
  root.children.forEach((child, idx) => {
    const base = child.position.clone();
    const horizontalLen = Math.hypot(base.x, base.z);
    const dirX = horizontalLen > 0.04 ? base.x / horizontalLen : Math.cos(idx * 1.45);
    const dirZ = horizontalLen > 0.04 ? base.z / horizontalLen : Math.sin(idx * 1.45);
    const liftY = 0.14 + (idx % 4) * 0.1;
    child.userData.basePos = base;
    child.userData.explodeVec = new THREE.Vector3(dirX * 0.36, liftY, dirZ * 0.36);
  });
}

export function applyExplodeAmount(root: THREE.Group, amount: number) {
  for (const child of root.children) {
    const base = child.userData.basePos as THREE.Vector3 | undefined;
    const vec = child.userData.explodeVec as THREE.Vector3 | undefined;
    if (base && vec) {
      child.position.set(
        base.x + vec.x * amount,
        base.y + vec.y * amount,
        base.z + vec.z * amount
      );
    }
  }
}

export function disposeObject3D(root: THREE.Object3D, textures: THREE.Texture[]) {
  const seenMaterials = new Set<THREE.Material>();
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (!seenMaterials.has(m)) {
          seenMaterials.add(m);
          m.dispose();
        }
      });
    }
  });
  textures.forEach((t) => t.dispose());
}
