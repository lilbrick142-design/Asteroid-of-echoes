import * as THREE from 'three';
import { assetManager } from '../services/assetManager';
import { TextureGenerator } from '../components/TextureGenerator';
import { disposeObject3DTree } from '../experiences/utils/proceduralShapes';
import { ObstacleSphere } from './CameraRig';

interface CraterSpec {
  x: number;
  z: number;
  r: number;
  depth: number;
  rimHeight: number;
}

export const ISLAND_CRATERS: ReadonlyArray<CraterSpec> = [
  { x: -6.5, z: 10.2, r: 3.1, depth: 0.24, rimHeight: 0.11 },
  { x: 9.8, z: 11.4, r: 2.6, depth: 0.2, rimHeight: 0.09 },
  { x: -13.6, z: 0.8, r: 3.4, depth: 0.26, rimHeight: 0.12 },
  { x: 13.8, z: -0.6, r: 2.9, depth: 0.22, rimHeight: 0.1 },
  { x: -3.2, z: -9.8, r: 2.4, depth: 0.16, rimHeight: 0.08 },
  { x: 8.6, z: -9.4, r: 2.8, depth: 0.19, rimHeight: 0.09 },
];

function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm2(x: number, z: number): number {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    v += amp * valueNoise2(x * freq, z * freq);
    freq *= 2.05;
    amp *= 0.5;
  }
  return v;
}

/**
 * Pure deterministic Level 1 asteroid top-surface height function (meters).
 * Domain-warped FBM + soft ridged noise + 6 smooth impact craters with gentle raised rims.
 * Central spawn pad and north pathway threshold (-Z edge) flatten smoothly so movement &
 * the Level 2 bridge handoff stay completely flush.
 */
export function evaluateIslandSurfaceY(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const warpX = (fbm2(x * 0.075 + 3.1, z * 0.075 - 1.4) - 0.5) * 3.8;
  const warpZ = (fbm2(x * 0.075 - 2.3, z * 0.075 + 4.2) - 0.5) * 3.8;

  const baseN = (fbm2((x + warpX) * 0.11, (z + warpZ) * 0.11) - 0.5) * 0.52;
  const ridgeRaw = 1.0 - Math.abs(valueNoise2((x - warpZ) * 0.16, (z + warpX) * 0.16) * 2 - 1);
  const ridge = (ridgeRaw * ridgeRaw - 0.35) * 0.24;

  // Gentle crater bowls + subtle raised rims
  let craterOffset = 0;
  for (let i = 0; i < ISLAND_CRATERS.length; i++) {
    const c = ISLAND_CRATERS[i];
    const d = Math.hypot(x - c.x, z - c.z) / c.r;
    if (d < 1.38) {
      if (d < 0.85) {
        const bowl = Math.cos((d / 0.85) * Math.PI * 0.5);
        craterOffset -= bowl * bowl * c.depth;
      }
      const rimDist = Math.abs(d - 0.98) / 0.36;
      if (rimDist < 1) {
        const rim = Math.cos(rimDist * Math.PI * 0.5);
        craterOffset += rim * rim * c.rimHeight;
      }
    }
  }

  // Slight crown roll-off near outer rim (r > 18.5)
  const rimRoll = r > 18.5 ? -Math.min(1.0, (r - 18.5) / 4.0) * 0.28 : 0;

  // Keep center spawn plaza (0, 0) & north Celestial Pathway entry (x in [-4,4], z < -13) nearly level
  const centerFade = Math.min(1, Math.max(0, (r - 1.6) / 3.4));
  const pathDist = Math.hypot(x * 0.55, Math.min(0, z + 15.5));
  const northExitFade = z < -12 ? Math.min(1, Math.max(0, (pathDist - 2.4) / 3.8)) : 1;

  const raw = (baseN + ridge + craterOffset) * centerFade * northExitFade + rimRoll;
  return Math.max(-0.55, Math.min(0.55, raw));
}

export interface IslandTerrainHandle {
  group: THREE.Group;
  islandMesh: THREE.Mesh;
  islandMat: THREE.MeshStandardMaterial;
  pathMesh: THREE.Mesh;
  crystalInstanced: THREE.InstancedMesh;
  obstacleSpheres: ObstacleSphere[];
  sampleTopY: (x: number, z: number) => number;
  update: (elapsed: number, collectedRatio: number, playerPos?: THREE.Vector3) => void;
  setAnisotropy: (aniso: number) => void;
  dispose: () => void;
}

/**
 * Rebuilds the main Level 1 floating asteroid with fractal terrain relief,
 * mineral vertex coloring (slate/plum/rose-gold flecks), rose-gold etched energy veins,
 * lavender-and-pearl glowing crystal spires, and instanced CC0 boulders & moss clusters.
 */
export function createIslandTerrain(
  scene: THREE.Scene,
  initialAnisotropy = 4
): IslandTerrainHandle {
  const group = new THREE.Group();
  group.name = 'l1_island_terrain';
  scene.add(group);

  let isDisposed = false;

  // ── 1. Sculpted Fractal Asteroid Body ───────────────────────────────────────
  const islandGeo = new THREE.CylinderGeometry(22, 16.5, 5.6, 72, 10);
  // Shift geometry so the flat reference top sits at y = 0 (underside extends down to y = -5.6)
  islandGeo.translate(0, -2.8, 0);

  const posAttr = islandGeo.getAttribute('position') as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const cSlate = new THREE.Color('#342a4f');
  const cPlum = new THREE.Color('#251a3c');
  const cRim = new THREE.Color('#4f3c6e');
  const cCrater = new THREE.Color('#19122b');
  const cRoseVein = new THREE.Color('#9c6e72');
  const tmpCol = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    let x = posAttr.getX(i);
    let y = posAttr.getY(i);
    let z = posAttr.getZ(i);
    const r = Math.hypot(x, z);
    const angle = Math.atan2(z, x);

    // Organic craggy silhouette around perimeter (tapered smoothly on top edge)
    if (r > 12.5) {
      const edgeW = Math.min(1, (r - 12.5) / 9.5);
      const radialNoise =
        (fbm2(Math.cos(angle) * 2.6 + 1.4, Math.sin(angle) * 2.6 - 0.8) - 0.5) * 2.2 +
        Math.sin(angle * 7.0 + y * 0.4) * 0.35;
      // Preserve clean north pathway dock around angle = -PI/2 (x≈0, z≈-22)
      const dockMask = z < -14 && Math.abs(x) < 6.5 ? 0.12 : 1.0;
      const scaleR = 1 + (radialNoise * edgeW * dockMask) / Math.max(1, r);
      x *= scaleR;
      z *= scaleR;
    }

    if (y > -0.15) {
      // Top walkable cap
      y = evaluateIslandSurfaceY(x, z);
    } else if (y < -5.3) {
      // Craggy underside keel hanging in space
      const keel = Math.max(0, 1 - r / 17.5);
      const underN = (fbm2(x * 0.14 + 7, z * 0.14 - 5) - 0.5) * 3.2;
      y -= keel * keel * 6.8 + underN * (0.4 + keel);
    } else {
      // Stratified vertical cliff wall bands
      const strata = Math.sin(y * 2.2 + angle * 3.0) * 0.55;
      const push = 1 + strata / Math.max(6, r);
      x *= push;
      z *= push;
    }

    posAttr.setXYZ(i, x, y, z);

    // Vertex mineral banding & crater floor darkening
    const band = fbm2(x * 0.12 + 5.2, z * 0.12 - 3.4);
    tmpCol.copy(cPlum).lerp(cSlate, band);
    if (y > 0.14) {
      tmpCol.lerp(cRim, Math.min(0.65, (y - 0.14) * 1.6));
    } else if (y < -0.14 && y > -0.8) {
      tmpCol.lerp(cCrater, Math.min(0.6, (-0.14 - y) * 1.9));
    } else if (y <= -0.8) {
      tmpCol.lerp(cCrater, 0.5);
    }

    // Subtle rose-gold mineral flecks along fracture ridges
    const vein = Math.abs(Math.sin(x * 0.28 + z * 0.21 + band * 4.2));
    if (y > -0.6 && vein < 0.075) {
      tmpCol.lerp(cRoseVein, (1 - vein / 0.075) * 0.45);
    }

    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }

  islandGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  islandGeo.computeVertexNormals();

  const fallbackRockTex = TextureGenerator.createAsteroidRockTexture();
  fallbackRockTex.anisotropy = initialAnisotropy;

  const islandMat = new THREE.MeshStandardMaterial({
    color: '#c8bddb',
    map: fallbackRockTex,
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.14,
    emissive: new THREE.Color('#1b1334'),
    emissiveIntensity: 0.24,
  });

  const islandMesh = new THREE.Mesh(islandGeo, islandMat);
  islandMesh.name = 'asteroid_island_1';
  islandMesh.receiveShadow = true;
  islandMesh.castShadow = false;
  group.add(islandMesh);

  // Enhance with real CC0 Poly Haven dark rock PBR set
  assetManager
    .loadPbrTextureSet('/assets/textures/dark_rock_02', 'dark_rock_02', 4, initialAnisotropy)
    .then((texSet) => {
      if (isDisposed || !texSet) return;
      islandMat.map = texSet.map;
      islandMat.normalMap = texSet.normalMap;
      islandMat.normalScale.set(0.62, 0.62);
      islandMat.roughnessMap = texSet.roughnessMap;
      islandMat.roughness = 0.9;
      islandMat.needsUpdate = true;
    })
    .catch(() => {});

  // ── 2. Subtle Etched Rose-Gold Ring Path (conforms to terrain height) ───────
  const pathGeo = new THREE.RingGeometry(10.0, 11.4, 72, 2);
  pathGeo.rotateX(-Math.PI / 2);
  const pAttr = pathGeo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pAttr.count; i++) {
    const px = pAttr.getX(i);
    const pz = pAttr.getZ(i);
    pAttr.setY(i, evaluateIslandSurfaceY(px, pz) + 0.042);
  }
  pathGeo.computeVertexNormals();

  const pathMat = new THREE.MeshStandardMaterial({
    color: '#b9a7e6',
    emissive: new THREE.Color('#7a63b8'),
    emissiveIntensity: 0.42,
    transparent: true,
    opacity: 0.34,
    roughness: 0.4,
    metalness: 0.5,
    depthWrite: false,
  });
  const pathMesh = new THREE.Mesh(pathGeo, pathMat);
  group.add(pathMesh);

  // Fine rose-gold mineral vein arcs radiating gently across the asteroid surface
  const veinMat = new THREE.MeshBasicMaterial({
    color: '#e3b29c',
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const veinAngles = [0.25, 1.32, 2.48, 3.65, 4.92, 5.75];
  for (const baseA of veinAngles) {
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 12; s++) {
      const t = s / 12;
      const dist = 2.6 + t * 15.8;
      const a = baseA + Math.sin(t * 4.5 + baseA) * 0.14;
      const vx = Math.cos(a) * dist;
      const vz = Math.sin(a) * dist;
      pts.push(new THREE.Vector3(vx, evaluateIslandSurfaceY(vx, vz) + 0.035, vz));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.032, 4, false), veinMat);
    group.add(tube);
  }

  // ── 3. Central Moon-Dial Compass Seal ───────────────────────────────────────
  const dialGroup = new THREE.Group();
  dialGroup.position.set(0, evaluateIslandSurfaceY(0, 0) + 0.038, 0);
  const dialMat = new THREE.MeshBasicMaterial({
    color: '#f1dfb4',
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dialOuter = new THREE.Mesh(new THREE.RingGeometry(1.78, 1.86, 48), dialMat);
  dialOuter.rotation.x = -Math.PI / 2;
  const dialInner = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.0, 36), dialMat);
  dialInner.rotation.x = -Math.PI / 2;
  dialGroup.add(dialOuter, dialInner);
  group.add(dialGroup);

  // ── 4. Lavender & Pearl Glowing Crystal Clusters (InstancedMesh) ────────────
  const crystalCount = 34;
  const crystalGeo = new THREE.OctahedronGeometry(0.45, 0);
  crystalGeo.scale(0.68, 2.35, 0.68);
  crystalGeo.translate(0, 0.9, 0);

  const crystalMat = new THREE.MeshStandardMaterial({
    color: '#dfd4f6',
    emissive: new THREE.Color('#9c7cd9'),
    emissiveIntensity: 0.42,
    roughness: 0.18,
    metalness: 0.22,
  });
  const crystalInstanced = new THREE.InstancedMesh(crystalGeo, crystalMat, crystalCount);
  crystalInstanced.castShadow = true;
  crystalInstanced.receiveShadow = true;

  const obstacleSpheres: ObstacleSphere[] = [];
  const dummy = new THREE.Object3D();
  const crystalPalette = [
    new THREE.Color('#d8ccf2'), // soft lavender
    new THREE.Color('#f3eef8'), // moon pearl
    new THREE.Color('#e8c3b4'), // warm rose-gold tint
    new THREE.Color('#b9a7e6'), // dusk lavender
  ];

  // Deterministic perimeter clusters keeping north dock (z < -15, |x| < 5.5) clear
  const clusterAngles = [0.18, 0.72, 1.38, 2.04, 2.68, 3.36, 3.92, 5.42, 5.95];
  const crystalPositionsX = new Float32Array(crystalCount);
  const crystalPositionsZ = new Float32Array(crystalCount);
  const crystalBaseColors: THREE.Color[] = [];
  let ci = 0;
  for (let cl = 0; cl < clusterAngles.length && ci < crystalCount; cl++) {
    const a = clusterAngles[cl];
    const baseR = 16.4 + (cl % 3) * 1.1;
    const cx = Math.cos(a) * baseR;
    const cz = Math.sin(a) * baseR;
    const cy = evaluateIslandSurfaceY(cx, cz);

    // Register cluster obstacle sphere for camera spring arm
    obstacleSpheres.push({
      center: new THREE.Vector3(cx, cy + 1.35, cz),
      radius: 1.45,
    });

    const shards = cl % 2 === 0 ? 4 : 3;
    for (let s = 0; s < shards && ci < crystalCount; s++) {
      const sa = a + (s - shards / 2) * 0.25;
      const offsetR = s === 0 ? 0 : 0.48 + (s % 2) * 0.24;
      const sx = cx + Math.cos(sa) * offsetR;
      const sz = cz + Math.sin(sa) * offsetR;
      const sy = evaluateIslandSurfaceY(sx, sz) - 0.1;
      const scale = s === 0 ? 1.12 + (cl % 3) * 0.18 : 0.56 + (s % 3) * 0.18;

      dummy.position.set(sx, sy, sz);
      dummy.rotation.set(
        (s === 0 ? 0.04 : 0.22) * (s % 2 === 0 ? 1 : -1),
        sa + s * 1.1,
        (s === 0 ? -0.05 : 0.24) * (cl % 2 === 0 ? 1 : -1)
      );
      dummy.scale.set(scale * 0.9, scale, scale * 0.9);
      dummy.updateMatrix();
      crystalInstanced.setMatrixAt(ci, dummy.matrix);
      const baseC = crystalPalette[(ci + cl) % crystalPalette.length];
      crystalInstanced.setColorAt(ci, baseC);
      crystalPositionsX[ci] = sx;
      crystalPositionsZ[ci] = sz;
      crystalBaseColors.push(baseC);
      ci++;
    }
  }
  crystalInstanced.count = ci;
  crystalInstanced.instanceMatrix.needsUpdate = true;
  if (crystalInstanced.instanceColor) crystalInstanced.instanceColor.needsUpdate = true;
  group.add(crystalInstanced);

  // ── 5. Instanced CC0 Perimeter Boulders & Moss Tufts (2 InstancedMeshes) ────
  const boulderSlots: { x: number; z: number; scale: number; rotY: number }[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.34;
    const bx = Math.cos(a) * (17.2 + (i % 3) * 0.95);
    const bz = Math.sin(a) * (17.2 + (i % 3) * 0.95);
    if (bz < -14 && Math.abs(bx) < 6.2) continue; // keep pathway entry clear
    const scale = 0.85 + (i % 4) * 0.32;
    boulderSlots.push({ x: bx, z: bz, scale, rotY: a + i * 0.7 });
    obstacleSpheres.push({
      center: new THREE.Vector3(bx, evaluateIslandSurfaceY(bx, bz) + scale * 0.45, bz),
      radius: scale * 0.75,
    });
  }

  const mossSlots: { x: number; z: number; scale: number; rotY: number }[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.11;
    const mx = Math.cos(a) * (15.0 + (i % 3) * 1.1);
    const mz = Math.sin(a) * (15.0 + (i % 3) * 1.1);
    if (mz < -13.5 && Math.abs(mx) < 5.5) continue;
    mossSlots.push({ x: mx, z: mz, scale: 0.7 + (i % 3) * 0.25, rotY: a * 1.3 });
  }

  let boulderInstanced: THREE.InstancedMesh | null = null;
  let mossInstanced: THREE.InstancedMesh | null = null;

  assetManager
    .loadFirstMeshData('/assets/models/moon_rock_03/moon_rock_03_1k.gltf', 1.65)
    .then((data) => {
      if (isDisposed || !data || boulderSlots.length === 0) {
        data?.geometry.dispose();
        return;
      }
      const mesh = new THREE.InstancedMesh(data.geometry, data.material, boulderSlots.length);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      const d = new THREE.Object3D();
      boulderSlots.forEach((slot, idx) => {
        const y = evaluateIslandSurfaceY(slot.x, slot.z) - 0.16;
        d.position.set(slot.x, y, slot.z);
        d.rotation.set((idx % 3) * 0.08, slot.rotY, ((idx + 1) % 3) * 0.06);
        d.scale.set(slot.scale * 1.08, slot.scale * 0.78, slot.scale * 0.96);
        d.updateMatrix();
        mesh.setMatrixAt(idx, d.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      boulderInstanced = mesh;
      group.add(mesh);
    })
    .catch(() => {});

  assetManager
    .loadFirstMeshData('/assets/models/shrub_sorrel_01/shrub_sorrel_01_1k.gltf', 1.1)
    .then((data) => {
      if (isDisposed || !data || mossSlots.length === 0) {
        data?.geometry.dispose();
        return;
      }
      const mesh = new THREE.InstancedMesh(data.geometry, data.material, mossSlots.length);
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      const d = new THREE.Object3D();
      mossSlots.forEach((slot, idx) => {
        const y = evaluateIslandSurfaceY(slot.x, slot.z) - 0.05;
        d.position.set(slot.x, y, slot.z);
        d.rotation.set(0, slot.rotY, 0);
        d.scale.setScalar(slot.scale);
        d.updateMatrix();
        mesh.setMatrixAt(idx, d.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mossInstanced = mesh;
      group.add(mesh);
    })
    .catch(() => {});

  const tmpCrystalEmissive = new THREE.Color();
  const tmpInstanceColor = new THREE.Color();
  const cCoolCrystal = new THREE.Color('#8e74d4');
  const cWarmCrystal = new THREE.Color('#e3a794');
  const cNearCrystal = new THREE.Color('#fff1d4');
  let hadNearCrystal = false;

  const update = (elapsed: number, collectedRatio: number, playerPos?: THREE.Vector3) => {
    let maxProx = 0;
    if (playerPos && crystalInstanced.instanceColor) {
      let anyNear = false;
      const px = playerPos.x;
      const pz = playerPos.z;
      const count = crystalInstanced.count;
      for (let i = 0; i < count; i++) {
        const dx = px - crystalPositionsX[i];
        const dz = pz - crystalPositionsZ[i];
        const dSq = dx * dx + dz * dz;
        if (dSq < 56.25) {
          // Within 7.5 m -> warm luminous tint response
          const prox = 1 - Math.sqrt(dSq) / 7.5;
          const eased = prox * prox;
          if (eased > maxProx) maxProx = eased;
          tmpInstanceColor.copy(crystalBaseColors[i]).lerp(cNearCrystal, eased * 0.82);
          crystalInstanced.setColorAt(i, tmpInstanceColor);
          anyNear = true;
        } else if (hadNearCrystal) {
          crystalInstanced.setColorAt(i, crystalBaseColors[i]);
        }
      }
      if (anyNear || hadNearCrystal) {
        crystalInstanced.instanceColor.needsUpdate = true;
      }
      hadNearCrystal = anyNear;
    }

    const breath = 0.36 + Math.sin(elapsed * 1.45) * 0.1 + collectedRatio * 0.24 + maxProx * 0.42;
    crystalMat.emissiveIntensity = breath;
    tmpCrystalEmissive.copy(cCoolCrystal).lerp(cWarmCrystal, Math.min(1, collectedRatio * 0.7 + maxProx * 0.3));
    crystalMat.emissive.copy(tmpCrystalEmissive);

    // Subtle compass seal brightness pulse when player stands near center plaza
    const centerProx = playerPos
      ? Math.max(0, 1 - Math.hypot(playerPos.x, playerPos.z) / 5.5)
      : 0;
    veinMat.opacity = 0.18 + collectedRatio * 0.22 + Math.sin(elapsed * 1.1) * 0.04 + centerProx * 0.1;
    dialMat.opacity = 0.28 + collectedRatio * 0.24 + centerProx * 0.28;
    dialGroup.rotation.y = elapsed * (0.04 + centerProx * 0.09);
  };

  const setAnisotropy = (aniso: number) => {
    fallbackRockTex.anisotropy = aniso;
    if (islandMat.map) {
      islandMat.map.anisotropy = aniso;
      islandMat.map.needsUpdate = true;
    }
  };

  const dispose = () => {
    isDisposed = true;
    disposeObject3DTree(group);
    fallbackRockTex.dispose();
    if (boulderInstanced) boulderInstanced.geometry.dispose();
    if (mossInstanced) mossInstanced.geometry.dispose();
    scene.remove(group);
  };

  return {
    group,
    islandMesh,
    islandMat,
    pathMesh,
    crystalInstanced,
    obstacleSpheres,
    sampleTopY: evaluateIslandSurfaceY,
    update,
    setAnisotropy,
    dispose,
  };
}
