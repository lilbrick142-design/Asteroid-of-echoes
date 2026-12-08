import * as THREE from 'three';
import { assetManager } from '../services/assetManager';
import { disposeObject3DTree } from '../experiences/utils/proceduralShapes';

interface FloatingRockSpec {
  variant: 0 | 1 | 2;
  orbitRadius: number;
  orbitAngle: number;
  orbitSpeed: number;
  baseY: number;
  bobAmp: number;
  bobSpeed: number;
  phase: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  rotAxis: THREE.Vector3;
  rotSpeed: number;
  initRot: THREE.Euler;
}

export interface RockFieldHandle {
  group: THREE.Group;
  primaryInstanced: THREE.InstancedMesh;
  setActiveCount: (count: number) => void;
  update: (delta: number, elapsed: number, playerPos?: THREE.Vector3) => void;
  dispose: () => void;
}

const MAX_ROCKS = 50;
const DEBRIS_COUNT = 120;

function createNoiseDeformedRockGeo(seed: number, detail = 1): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1.0, detail);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n1 = Math.sin(x * 3.1 + seed) * Math.cos(y * 2.7 - seed * 0.5) * Math.sin(z * 2.9 + seed * 0.3);
    const n2 = Math.cos(x * 6.2 - z * 5.4 + seed * 1.7) * 0.12;
    const d = 0.86 + n1 * 0.24 + n2;
    pos.setXYZ(i, x * d, y * d * 0.82, z * d);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Multi-variant instanced asteroid belt (~4 draw calls total):
 * - Variant 0: sculpted noise-deformed icosahedron (immediate)
 * - Variant 1: async CC0 moon_rock_02_1k.gltf (with procedural fallback until ready)
 * - Variant 2: async CC0 moon_rock_03_1k.gltf (with procedural fallback until ready)
 * - Plus a 120-pebble drifting debris belt InstancedMesh.
 */
export function createRockField(scene: THREE.Scene, initialRockCount = 42): RockFieldHandle {
  const group = new THREE.Group();
  group.name = 'l1_floating_rock_field';
  scene.add(group);

  let isDisposed = false;
  let activeTotal = Math.min(MAX_ROCKS, Math.max(12, initialRockCount));

  // Deterministic PRNG for harmonious belt framing
  let seed = 91827;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const specs: FloatingRockSpec[] = [];
  for (let i = 0; i < MAX_ROCKS; i++) {
    // Size classes: 4 hero large (2.5-3.9m), 14 medium (1.2-2.2m), rest small (0.45-1.05m)
    let baseScale: number;
    let orbitRadius: number;
    let baseY: number;
    if (i < 4) {
      baseScale = 2.5 + rand() * 1.4;
      orbitRadius = 38 + rand() * 20;
      baseY = -5 + rand() * 16;
    } else if (i < 18) {
      baseScale = 1.2 + rand() * 1.0;
      orbitRadius = 30 + rand() * 24;
      baseY = -9 + rand() * 20;
    } else {
      baseScale = 0.48 + rand() * 0.58;
      orbitRadius = 26 + rand() * 32;
      baseY = -12 + rand() * 24;
    }

    // Keep direct sightline toward Level 2 Celestial Pathway (-Z narrow corridor) lightly cleared
    let orbitAngle = (i / MAX_ROCKS) * Math.PI * 2 + (rand() - 0.5) * 0.3;
    const testX = Math.cos(orbitAngle) * orbitRadius;
    const testZ = Math.sin(orbitAngle) * orbitRadius;
    if (testZ < -20 && Math.abs(testX) < 11 && Math.abs(baseY) < 8) {
      orbitAngle += testX >= 0 ? 0.42 : -0.42;
    }

    const axis = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize();
    if (axis.lengthSq() < 0.01) axis.set(0, 1, 0);

    specs.push({
      variant: (i % 3) as 0 | 1 | 2,
      orbitRadius,
      orbitAngle,
      orbitSpeed: (0.014 + rand() * 0.022) * (i % 2 === 0 ? 1 : -1),
      baseY,
      bobAmp: 0.4 + rand() * 0.9,
      bobSpeed: 0.35 + rand() * 0.45,
      phase: rand() * Math.PI * 2,
      scaleX: baseScale * (0.68 + rand() * 0.68),
      scaleY: baseScale * (0.62 + rand() * 0.55),
      scaleZ: baseScale * (0.68 + rand() * 0.68),
      rotAxis: axis,
      rotSpeed: 0.08 + rand() * 0.22,
      initRot: new THREE.Euler(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI),
    });
  }

  const bucketIndices: [number[], number[], number[]] = [[], [], []];
  specs.forEach((s, idx) => bucketIndices[s.variant].push(idx));

  const fallbackMats = [
    new THREE.MeshStandardMaterial({
      color: '#463864',
      roughness: 0.88,
      metalness: 0.14,
      flatShading: true,
    }),
    new THREE.MeshStandardMaterial({
      color: '#3c2e57',
      roughness: 0.9,
      metalness: 0.12,
      flatShading: true,
    }),
    new THREE.MeshStandardMaterial({
      color: '#543f69',
      roughness: 0.85,
      metalness: 0.16,
      flatShading: true,
    }),
  ];

  const variantMeshes: THREE.InstancedMesh[] = [0, 1, 2].map((v) => {
    const geo = createNoiseDeformedRockGeo(v * 3.7 + 1.2, v === 0 ? 1 : 0);
    const mesh = new THREE.InstancedMesh(geo, fallbackMats[v], bucketIndices[v].length);
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    const tintPalette = [
      new THREE.Color('#c8bddb'),
      new THREE.Color('#b6a9cf'),
      new THREE.Color('#d9c2c6'),
      new THREE.Color('#a89bc4'),
    ];
    for (let i = 0; i < bucketIndices[v].length; i++) {
      mesh.setColorAt(i, tintPalette[(i + v) % tintPalette.length]);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
    return mesh;
  });

  // Async swap variants 1 & 2 to real CC0 Poly Haven lunar rock geometry
  const ownedGltfGeos: THREE.BufferGeometry[] = [];
  const upgradeVariant = (vIdx: 1 | 2, url: string) => {
    assetManager
      .loadFirstMeshData(url, 2.0)
      .then((data) => {
        if (isDisposed || !data) {
          data?.geometry.dispose();
          return;
        }
        const target = variantMeshes[vIdx];
        const oldGeo = target.geometry;
        target.geometry = data.geometry;
        ownedGltfGeos.push(data.geometry);
        oldGeo.dispose();
      })
      .catch(() => {});
  };
  upgradeVariant(1, '/assets/models/moon_rock_02/moon_rock_02_1k.gltf');
  upgradeVariant(2, '/assets/models/moon_rock_03/moon_rock_03_1k.gltf');

  // ── 120-Pebble Debris Belt (1 InstancedMesh) ────────────────────────────────
  const debrisGeo = new THREE.DodecahedronGeometry(0.16, 0);
  const debrisMat = new THREE.MeshStandardMaterial({
    color: '#9b8ec0',
    roughness: 0.78,
    metalness: 0.2,
    flatShading: true,
  });
  const debrisMesh = new THREE.InstancedMesh(debrisGeo, debrisMat, DEBRIS_COUNT);
  debrisMesh.frustumCulled = false;
  const debrisSpecs = Array.from({ length: DEBRIS_COUNT }, (_, i) => ({
    r: 23.5 + rand() * 34,
    a: (i / DEBRIS_COUNT) * Math.PI * 2 + rand() * 0.25,
    y: -8 + rand() * 17,
    s: 0.55 + rand() * 1.45,
    rx: rand() * Math.PI,
    ry: rand() * Math.PI,
    speed: (0.02 + rand() * 0.03) * (i % 2 === 0 ? 1 : -1),
  }));
  const debrisPivot = new THREE.Group();
  const dObj = new THREE.Object3D();
  debrisSpecs.forEach((ds, i) => {
    dObj.position.set(Math.cos(ds.a) * ds.r, ds.y, Math.sin(ds.a) * ds.r);
    dObj.rotation.set(ds.rx, ds.ry, 0);
    dObj.scale.set(ds.s * 1.2, ds.s * 0.75, ds.s);
    dObj.updateMatrix();
    debrisMesh.setMatrixAt(i, dObj.matrix);
  });
  debrisMesh.instanceMatrix.needsUpdate = true;
  debrisPivot.add(debrisMesh);
  group.add(debrisPivot);

  const tmpPos = new THREE.Vector3();
  const tmpScale = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpSpin = new THREE.Quaternion();
  const tmpMat = new THREE.Matrix4();

  const applyCounts = () => {
    for (let v = 0; v < 3; v++) {
      let c = 0;
      const list = bucketIndices[v];
      for (let i = 0; i < list.length; i++) {
        if (list[i] < activeTotal) c++;
      }
      variantMeshes[v].count = c;
    }
    debrisMesh.count = Math.round(DEBRIS_COUNT * (activeTotal / MAX_ROCKS));
  };
  applyCounts();

  const setActiveCount = (count: number) => {
    activeTotal = Math.min(MAX_ROCKS, Math.max(12, Math.round(count)));
    applyCounts();
  };

  const update = (delta: number, elapsed: number, playerPos?: THREE.Vector3) => {
    const hasPlayer = Boolean(playerPos);
    const px = playerPos ? playerPos.x : 0;
    const pz = playerPos ? playerPos.z : 0;

    for (let v = 0; v < 3; v++) {
      const list = bucketIndices[v];
      const mesh = variantMeshes[v];
      const limit = mesh.count;
      for (let localIdx = 0; localIdx < limit; localIdx++) {
        const spec = specs[list[localIdx]];
        const angle = spec.orbitAngle + elapsed * spec.orbitSpeed;
        let rx = Math.cos(angle) * spec.orbitRadius;
        let ry = spec.baseY + Math.sin(elapsed * spec.bobSpeed + spec.phase) * spec.bobAmp;
        let rz = Math.sin(angle) * spec.orbitRadius;

        // Subtle low-gravity wake nudge when the astronaut approaches the outer rim near a rock
        let extraSpin = 0;
        if (hasPlayer) {
          const dx = rx - px;
          const dz = rz - pz;
          const dSq = dx * dx + dz * dz;
          if (dSq < 400 && dSq > 0.01) {
            // Within 20 m -> soft buoyant rise & outward drift
            const d = Math.sqrt(dSq);
            const push = (1 - d / 20) * (1 - d / 20);
            rx += (dx / d) * push * 1.45;
            rz += (dz / d) * push * 1.45;
            ry += push * 0.95;
            extraSpin = push * 0.45;
          }
        }

        tmpPos.set(rx, ry, rz);
        tmpQuat.setFromEuler(spec.initRot);
        tmpSpin.setFromAxisAngle(spec.rotAxis, elapsed * spec.rotSpeed + extraSpin);
        tmpQuat.multiply(tmpSpin);
        tmpScale.set(spec.scaleX, spec.scaleY, spec.scaleZ);
        tmpMat.compose(tmpPos, tmpQuat, tmpScale);
        mesh.setMatrixAt(localIdx, tmpMat);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    // Whole pebble belt drifts calmly in one matrix update (super cheap!)
    debrisPivot.rotation.y += delta * 0.012;
  };

  // Seed initial matrices immediately so frame 0 renders properly
  update(0, 0);

  const dispose = () => {
    isDisposed = true;
    disposeObject3DTree(group);
    ownedGltfGeos.forEach((g) => g.dispose());
    scene.remove(group);
  };

  return {
    group,
    primaryInstanced: variantMeshes[0],
    setActiveCount,
    update,
    dispose,
  };
}
