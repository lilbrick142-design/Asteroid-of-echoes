import * as THREE from 'three';
import { SongItem } from '../types';
import { TextureGenerator } from '../components/TextureGenerator';
import { createSoftGlowTexture, disposeObject3DTree } from '../experiences/utils/proceduralShapes';

export const COLLECTIBLE_BASE_POSITIONS: ReadonlyArray<[number, number]> = [
  [0, 11.5],
  [-10.5, 6.2],
  [10.5, 6.2],
  [-12.8, -5.2],
  [12.8, -5.2],
  [-6.8, -13.2],
  [6.8, -13.2],
];

interface AlbumEntry {
  song: SongItem;
  root: THREE.Group;
  cardPivot: THREE.Group;
  frameMesh: THREE.Mesh;
  artMesh: THREE.Mesh;
  artMat: THREE.MeshStandardMaterial;
  beamMesh: THREE.Mesh;
  floorPool: THREE.Mesh;
  motifPoints: THREE.Points;
  motifBaseAngles: Float32Array;
  motifRadii: Float32Array;
  motifHeights: Float32Array;
  sigilGroup: THREE.Group;
  basePos: THREE.Vector3;
  groundY: number;
  collected: boolean;
  collecting: boolean;
  collectTimer: number;
  collectStartPos: THREE.Vector3;
  burstAge: number;
  burstActive: boolean;
}

export interface AlbumPresentationHandle {
  group: THREE.Group;
  focusSpotLight: THREE.SpotLight;
  syncCollectedIds: (ids: number[]) => void;
  setBeamsEnabled: (enabled: boolean) => void;
  setAnisotropy: (aniso: number) => void;
  setSongExperienceActive: (active: boolean) => void;
  tryStartCollection: (songId: number) => boolean;
  skipActiveCollection: (force?: boolean) => SongItem | null;
  getActiveCollectingSong: () => SongItem | null;
  getCollectingCameraFocus: () => { lookAt: THREE.Vector3; weight: number } | null;
  getNearestUncollected: (playerPos: THREE.Vector3) => { song: SongItem; dist: number; pos: THREE.Vector3 } | null;
  resetAll: () => void;
  update: (
    delta: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    backpackWorldPos: THREE.Vector3,
    onCollectionComplete: (song: SongItem) => void
  ) => void;
  dispose: () => void;
}

function createRoundedFrameGeometry(w: number, h: number, r: number, depth: number): THREE.ExtrudeGeometry {
  const hw = w / 2;
  const hh = h / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.022,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.center();
  return geo;
}

const COLLECT_DURATION_SEC = 1.38;
const MOTIF_COUNT = 18;

/**
 * Replaces the 7 per-album point lights & open double-sided 9 m cylinders with:
 * - 1 shared focus SpotLight (no shadows) tracking the nearest uncollected album within 12 m.
 * - Rounded brushed rose-gold album frames holding cached generated cover art.
 * - Soft additive fresnel beam cones (toggleable off on Low quality).
 * - Tinted floor light pools + per-album pooled motif particles.
 * - Glowing constellation light sigils & champagne connector lines left on the asteroid floor.
 * - Frame-rate-independent ~1.4 s collection flight into the player's backpack echo core.
 */
export function createAlbumPresentation(
  scene: THREE.Scene,
  songs: SongItem[],
  sampleGroundY: (x: number, z: number) => number,
  initialAnisotropy = 4,
  initialBeamsEnabled = true
): AlbumPresentationHandle {
  const group = new THREE.Group();
  group.name = 'l1_album_presentation';
  scene.add(group);

  // Single shared focus SpotLight (keeps total Level 1 dynamic lights <= 4)
  const focusSpotLight = new THREE.SpotLight('#f1dfb4', 0, 18, Math.PI * 0.24, 0.72, 1.4);
  focusSpotLight.castShadow = false;
  focusSpotLight.position.set(0, 8, 11.5);
  focusSpotLight.target.position.set(0, 1.8, 11.5);
  scene.add(focusSpotLight);
  scene.add(focusSpotLight.target);

  const glowTex = createSoftGlowTexture(128);
  const frameGeo = createRoundedFrameGeometry(1.76, 1.76, 0.14, 0.085);
  const artGeo = new THREE.PlaneGeometry(1.56, 1.56);
  const beamGeo = new THREE.CylinderGeometry(0.18, 1.05, 6.2, 20, 1, true);
  beamGeo.translate(0, 3.1, 0);
  const poolGeo = new THREE.PlaneGeometry(3.4, 3.4);
  poolGeo.rotateX(-Math.PI / 2);

  const frameMatShared = new THREE.MeshStandardMaterial({
    color: '#e3b29c',
    roughness: 0.24,
    metalness: 0.84,
    emissive: new THREE.Color('#4d2c26'),
    emissiveIntensity: 0.18,
  });

  const entries: AlbumEntry[] = [];
  let beamsEnabled = initialBeamsEnabled;
  let songExperienceActive = false;

  // Crescent constellation floor connector lines joining recovered sigils
  const connectorOrder = [1, 3, 5, 0, 6, 4, 2]; // gentle horseshoe arc around the asteroid
  const connectorLines: { line: THREE.Line; aIdx: number; bIdx: number; mat: THREE.LineBasicMaterial }[] = [];

  songs.forEach((song, idx) => {
    const [bx, bz] = COLLECTIBLE_BASE_POSITIONS[idx] ?? [0, 0];
    const groundY = sampleGroundY(bx, bz);
    const basePos = new THREE.Vector3(bx, groundY + 1.82, bz);

    const root = new THREE.Group();
    root.position.copy(basePos);
    group.add(root);

    const cardPivot = new THREE.Group();
    root.add(cardPivot);

    const frameMesh = new THREE.Mesh(frameGeo, frameMatShared);
    frameMesh.castShadow = true;
    cardPivot.add(frameMesh);

    const artTex = TextureGenerator.getCachedAlbumTexture(song, initialAnisotropy);
    const artMat = new THREE.MeshStandardMaterial({
      map: artTex,
      roughness: 0.26,
      metalness: 0.06,
      emissiveMap: artTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.28,
    });
    const artFront = new THREE.Mesh(artGeo, artMat);
    artFront.position.z = 0.072;
    const artBack = new THREE.Mesh(artGeo, artMat);
    artBack.position.z = -0.072;
    artBack.rotation.y = Math.PI;
    cardPivot.add(artFront, artBack);

    // Subtle soft additive fresnel light beam cone
    const beamMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(song.accentColor || song.color) },
        uOpacity: { value: 0.2 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float vFade = smoothstep(0.0, 0.14, vUv.y) * pow(1.0 - vUv.y, 1.85);
          float softEdge = pow(abs(dot(vNormal, vViewDir)), 1.35);
          gl_FragColor = vec4(uColor, vFade * softEdge * uOpacity);
        }
      `,
    });
    const beamMesh = new THREE.Mesh(beamGeo, beamMat);
    beamMesh.position.set(bx, groundY + 0.04, bz);
    beamMesh.visible = beamsEnabled;
    group.add(beamMesh);

    // Floor light pool underneath each album
    const poolMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      color: new THREE.Color(song.color).lerp(new THREE.Color('#f1dfb4'), 0.28),
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const floorPool = new THREE.Mesh(poolGeo, poolMat);
    floorPool.position.set(bx, groundY + 0.055, bz);
    group.add(floorPool);

    // Pooled per-album motif particles (orbit while uncollected, burst briefly on collect)
    const mPos = new Float32Array(MOTIF_COUNT * 3);
    const motifBaseAngles = new Float32Array(MOTIF_COUNT);
    const motifRadii = new Float32Array(MOTIF_COUNT);
    const motifHeights = new Float32Array(MOTIF_COUNT);
    for (let i = 0; i < MOTIF_COUNT; i++) {
      const a = (i / MOTIF_COUNT) * Math.PI * 2;
      motifBaseAngles[i] = a;
      motifRadii[i] = song.motif === 'binary_lights' ? 1.18 + (i % 2) * 0.28 : 0.95 + (i % 4) * 0.26;
      motifHeights[i] = ((i % 6) - 2.5) * 0.28;
      mPos[i * 3] = Math.cos(a) * motifRadii[i];
      mPos[i * 3 + 1] = motifHeights[i];
      mPos[i * 3 + 2] = Math.sin(a) * motifRadii[i];
    }
    const mGeo = new THREE.BufferGeometry();
    mGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
    const mMat = new THREE.PointsMaterial({
      map: glowTex,
      color: new THREE.Color(song.accentColor || '#f1dfb4'),
      size: song.motif === 'binary_lights' || song.motif === 'duet_lights' ? 0.36 : 0.26,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const motifPoints = new THREE.Points(mGeo, mMat);
    motifPoints.position.copy(basePos);
    group.add(motifPoints);

    // Constellation light sigil left on the ground once collected
    const sigilGroup = new THREE.Group();
    sigilGroup.position.set(bx, groundY + 0.06, bz);
    sigilGroup.visible = false;

    const ringOuter = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 0.75, 28),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(song.accentColor || '#f1dfb4'),
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    ringOuter.rotation.x = -Math.PI / 2;
    sigilGroup.add(ringOuter);

    const starCore = new THREE.Mesh(
      new THREE.CircleGeometry(0.18, 6),
      new THREE.MeshBasicMaterial({
        color: '#f1dfb4',
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    starCore.rotation.x = -Math.PI / 2;
    sigilGroup.add(starCore);

    const sigilGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 2.1),
      new THREE.MeshBasicMaterial({
        map: glowTex,
        color: new THREE.Color(song.color).lerp(new THREE.Color('#f1dfb4'), 0.45),
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    sigilGlow.rotation.x = -Math.PI / 2;
    sigilGroup.add(sigilGlow);
    group.add(sigilGroup);

    entries.push({
      song,
      root,
      cardPivot,
      frameMesh,
      artMesh: artFront,
      artMat,
      beamMesh,
      floorPool,
      motifPoints,
      motifBaseAngles,
      motifRadii,
      motifHeights,
      sigilGroup,
      basePos,
      groundY,
      collected: false,
      collecting: false,
      collectTimer: 0,
      collectStartPos: basePos.clone(),
      burstAge: 0,
      burstActive: false,
    });
  });

  // Build faint floor connector lines between adjacent sigils
  for (let i = 0; i < connectorOrder.length - 1; i++) {
    const aIdx = connectorOrder[i];
    const bIdx = connectorOrder[i + 1];
    const a = entries[aIdx];
    const b = entries[bIdx];
    if (!a || !b) continue;
    const pts: THREE.Vector3[] = [];
    const steps = 10;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const x = THREE.MathUtils.lerp(a.basePos.x, b.basePos.x, t);
      const z = THREE.MathUtils.lerp(a.basePos.z, b.basePos.z, t);
      pts.push(new THREE.Vector3(x, sampleGroundY(x, z) + 0.08, z));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: '#f1dfb4',
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const line = new THREE.Line(geo, mat);
    line.visible = false;
    group.add(line);
    connectorLines.push({ line, aIdx, bIdx, mat });
  }

  const refreshConnectors = () => {
    for (const c of connectorLines) {
      const both = entries[c.aIdx].collected && entries[c.bIdx].collected;
      c.line.visible = both;
      if (both) c.mat.opacity = 0.34;
    }
  };

  const syncCollectedIds = (ids: number[]) => {
    const idSet = new Set(ids);
    for (const e of entries) {
      const isCol = idSet.has(e.song.id);
      if (isCol && !e.collecting) {
        e.collected = true;
        e.root.visible = false;
        e.beamMesh.visible = false;
        e.floorPool.visible = false;
        e.sigilGroup.visible = true;
        if (!e.burstActive) e.motifPoints.visible = false;
      } else if (!isCol && !e.collecting) {
        e.collected = false;
        e.root.visible = true;
        e.root.position.copy(e.basePos);
        e.root.scale.setScalar(1);
        e.beamMesh.visible = beamsEnabled && !songExperienceActive;
        e.floorPool.visible = !songExperienceActive;
        e.motifPoints.visible = !songExperienceActive;
        e.sigilGroup.visible = false;
      }
    }
    refreshConnectors();
  };

  const setBeamsEnabled = (enabled: boolean) => {
    beamsEnabled = enabled;
    for (const e of entries) {
      if (!e.collected && !e.collecting) {
        e.beamMesh.visible = enabled && !songExperienceActive;
      }
    }
  };

  const setAnisotropy = (aniso: number) => {
    for (const e of entries) {
      TextureGenerator.getCachedAlbumTexture(e.song, aniso);
    }
  };

  const setSongExperienceActive = (active: boolean) => {
    songExperienceActive = active;
    for (const e of entries) {
      if (e.collected || e.collecting) continue;
      e.beamMesh.visible = beamsEnabled && !active;
      e.floorPool.visible = !active;
      e.motifPoints.visible = !active;
    }
    if (active) {
      focusSpotLight.intensity = 0;
    }
  };

  const tryStartCollection = (songId: number): boolean => {
    const e = entries.find((item) => item.song.id === songId);
    if (!e || e.collected || e.collecting) return false;
    e.collecting = true;
    e.collectTimer = 0;
    e.collectStartPos.copy(e.root.position);
    e.beamMesh.visible = false;
    e.floorPool.visible = false;
    return true;
  };

  const getActiveCollectingSong = (): SongItem | null => {
    const active = entries.find((e) => e.collecting);
    return active ? active.song : null;
  };

  const skipActiveCollection = (force = false): SongItem | null => {
    const e = entries.find((item) => item.collecting);
    if (!e) return null;
    if (!force && e.collectTimer < 0.35) return null;
    e.collecting = false;
    e.collected = true;
    e.root.visible = false;
    e.sigilGroup.visible = true;
    e.burstActive = true;
    e.burstAge = 0;
    refreshConnectors();
    return e.song;
  };

  const focusLookOut = new THREE.Vector3();
  const getCollectingCameraFocus = (): { lookAt: THREE.Vector3; weight: number } | null => {
    const e = entries.find((item) => item.collecting);
    if (!e) return null;
    const t = Math.min(1, e.collectTimer / COLLECT_DURATION_SEC);
    // Gentle swell in, soft fade out before song-world opens
    const env = Math.sin(t * Math.PI) * 0.42;
    focusLookOut.copy(e.root.position);
    return { lookAt: focusLookOut, weight: env };
  };

  const getNearestUncollected = (playerPos: THREE.Vector3) => {
    let best: { song: SongItem; dist: number; pos: THREE.Vector3 } | null = null;
    for (const e of entries) {
      if (e.collected || e.collecting) continue;
      const d = Math.hypot(playerPos.x - e.basePos.x, playerPos.z - e.basePos.z);
      if (!best || d < best.dist) {
        best = { song: e.song, dist: d, pos: e.basePos };
      }
    }
    return best;
  };

  const resetAll = () => {
    for (const e of entries) {
      e.collected = false;
      e.collecting = false;
      e.collectTimer = 0;
      e.burstActive = false;
      e.burstAge = 0;
      e.root.visible = true;
      e.root.position.copy(e.basePos);
      e.root.scale.setScalar(1);
      e.cardPivot.rotation.set(0, 0, 0);
      e.beamMesh.visible = beamsEnabled;
      e.floorPool.visible = true;
      e.motifPoints.visible = true;
      e.motifPoints.position.copy(e.basePos);
      (e.motifPoints.material as THREE.PointsMaterial).opacity = 0.78;
      e.sigilGroup.visible = false;
    }
    refreshConnectors();
  };

  const tmpSpotTarget = new THREE.Vector3();
  const tmpSpotColor = new THREE.Color();

  const update = (
    delta: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    backpackWorldPos: THREE.Vector3,
    onCollectionComplete: (song: SongItem) => void
  ) => {
    let nearestEntry: AlbumEntry | null = null;
    let nearestDist = Infinity;

    for (let idx = 0; idx < entries.length; idx++) {
      const e = entries[idx];

      // Handle active 1.38s frame-rate-independent collection sequence
      if (e.collecting) {
        e.collectTimer += delta;
        const t = Math.min(1, e.collectTimer / COLLECT_DURATION_SEC);

        if (t < 0.36) {
          // Phase 1: gentle magnet lift & sparkle turn
          const p = t / 0.36;
          const ease = 1 - Math.pow(1 - p, 3);
          e.root.position.set(
            e.collectStartPos.x,
            e.collectStartPos.y + ease * 1.65,
            e.collectStartPos.z
          );
          e.cardPivot.rotation.y += delta * (3.2 + ease * 5.0);
          e.root.scale.setScalar(1 + ease * 0.14);
        } else {
          // Phase 2: arc smoothly into the player's backpack echo core
          const p = (t - 0.36) / 0.64;
          const ease = p * p * (3 - 2 * p);
          const liftY = Math.sin(p * Math.PI) * 1.4;
          e.root.position.lerpVectors(
            tmpSpotTarget.set(e.collectStartPos.x, e.collectStartPos.y + 1.65, e.collectStartPos.z),
            backpackWorldPos,
            ease
          );
          e.root.position.y += liftY;
          e.cardPivot.rotation.y += delta * 10.5;
          e.root.scale.setScalar(Math.max(0.06, 1.14 * (1 - ease * 0.94)));
        }

        e.motifPoints.position.copy(e.root.position);
        e.motifPoints.rotation.y += delta * 2.8;

        if (t >= 1) {
          e.collecting = false;
          e.collected = true;
          e.root.visible = false;
          e.sigilGroup.visible = true;
          e.burstActive = true;
          e.burstAge = 0;
          e.motifPoints.position.copy(backpackWorldPos);
          refreshConnectors();
          onCollectionComplete(e.song);
        }
        continue;
      }

      // Motif burst right after arrival at backpack
      if (e.burstActive) {
        e.burstAge += delta;
        const bt = e.burstAge / 0.72;
        if (bt >= 1) {
          e.burstActive = false;
          e.motifPoints.visible = false;
          e.motifPoints.scale.setScalar(1);
        } else {
          e.motifPoints.visible = true;
          e.motifPoints.scale.setScalar(1 + bt * 2.6);
          (e.motifPoints.material as THREE.PointsMaterial).opacity = (1 - bt) * 0.92;
        }
      }

      // Subtle glow pulse on recovered constellation floor sigils
      if (e.collected) {
        if (e.sigilGroup.visible) {
          const pulse = 0.88 + Math.sin(elapsed * 1.7 + idx) * 0.12;
          e.sigilGroup.scale.setScalar(pulse);
          e.sigilGroup.rotation.y = elapsed * 0.18 + idx;
        }
        continue;
      }

      // Idle uncollected floating & responsive presentation toward nearby player
      const dx = playerPos.x - e.basePos.x;
      const dz = playerPos.z - e.basePos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearestEntry = e;
      }

      const nearT = dist < 7.2 ? 1 - dist / 7.2 : 0;
      const nearEase = nearT * nearT * (3 - 2 * nearT);
      const bob = Math.sin(elapsed * 1.55 + idx * 1.1) * (0.24 - nearEase * 0.08);
      e.root.position.set(e.basePos.x, e.basePos.y + bob + nearEase * 0.34, e.basePos.z);
      e.root.scale.setScalar(1 + nearEase * 0.14);
      e.artMat.emissiveIntensity = 0.28 + nearEase * 0.36;

      if (e.beamMesh.visible) {
        const beamU = (e.beamMesh.material as THREE.ShaderMaterial).uniforms;
        if (beamU?.uOpacity) {
          beamU.uOpacity.value = 0.2 + nearEase * 0.18;
        }
      }

      if (dist < 10.5) {
        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - e.cardPivot.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        e.cardPivot.rotation.y += diff * Math.min(1, delta * (2.6 + nearEase * 3.0));
        // Subtle welcoming tilt upward as the player steps close
        e.cardPivot.rotation.x = THREE.MathUtils.lerp(
          e.cardPivot.rotation.x,
          -nearEase * 0.08,
          Math.min(1, delta * 4.0)
        );
      } else {
        e.cardPivot.rotation.y += delta * 0.42;
        e.cardPivot.rotation.x = THREE.MathUtils.lerp(e.cardPivot.rotation.x, 0, Math.min(1, delta * 3.0));
      }

      // Update floor pool shimmer
      if (e.floorPool.visible) {
        const nearBoost = dist < 8 ? 1 + (1 - dist / 8) * 0.45 : 1;
        const pScale = (0.94 + Math.sin(elapsed * 1.8 + idx) * 0.06) * nearBoost;
        e.floorPool.scale.setScalar(pScale);
        (e.floorPool.material as THREE.MeshBasicMaterial).opacity = 0.34 * nearBoost;
      }

      // Update per-album motif particles (positions in local space)
      if (e.motifPoints.visible) {
        e.motifPoints.position.copy(e.root.position);
        const posAttr = e.motifPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const motif = e.song.motif ?? 'star_glints';
        for (let i = 0; i < MOTIF_COUNT; i++) {
          const baseA = e.motifBaseAngles[i];
          const r = e.motifRadii[i];
          const h = e.motifHeights[i];
          if (motif === 'petals') {
            const a = baseA + elapsed * 0.55;
            arr[i * 3] = Math.cos(a) * r;
            arr[i * 3 + 1] = h + Math.sin(elapsed * 1.3 + i) * 0.35;
            arr[i * 3 + 2] = Math.sin(a) * r;
          } else if (motif === 'binary_lights' || motif === 'duet_lights') {
            const pair = i % 2 === 0 ? 1 : -1;
            const a = elapsed * (motif === 'binary_lights' ? 1.6 : 0.9) + (pair > 0 ? 0 : Math.PI) + i * 0.08;
            arr[i * 3] = Math.cos(a) * (1.1 + (i % 3) * 0.08);
            arr[i * 3 + 1] = Math.sin(a * 2) * 0.28 + h * 0.3;
            arr[i * 3 + 2] = Math.sin(a) * (1.1 + (i % 3) * 0.08);
          } else if (motif === 'lavender_pulse') {
            const pulseR = r * (0.85 + 0.3 * Math.sin(elapsed * 2.1 - i * 0.25));
            const a = baseA + elapsed * 0.35;
            arr[i * 3] = Math.cos(a) * pulseR;
            arr[i * 3 + 1] = h + Math.cos(elapsed * 1.4 + i) * 0.2;
            arr[i * 3 + 2] = Math.sin(a) * pulseR;
          } else if (motif === 'ray_fan') {
            const a = baseA + elapsed * 0.22;
            const spread = 0.8 + ((elapsed * 0.5 + i / MOTIF_COUNT) % 1) * 0.85;
            arr[i * 3] = Math.cos(a) * spread;
            arr[i * 3 + 1] = Math.sin(a) * spread * 0.7;
            arr[i * 3 + 2] = Math.sin(i * 1.7 + elapsed) * 0.22;
          } else {
            const a = baseA + elapsed * 0.42;
            arr[i * 3] = Math.cos(a) * r;
            arr[i * 3 + 1] = h + Math.sin(elapsed * 1.8 + baseA) * 0.22;
            arr[i * 3 + 2] = Math.sin(a) * r;
          }
        }
        posAttr.needsUpdate = true;
      }
    }

    // Move the single shared focus SpotLight smoothly to nearest uncollected album within 12 m
    if (!songExperienceActive && nearestEntry && nearestDist < 12.5) {
      const prox = 1 - nearestDist / 12.5;
      const targetIntensity = THREE.MathUtils.clamp(prox * 22, 0, 22);
      const a = Math.min(1, delta * 5.0);
      focusSpotLight.position.lerp(
        tmpSpotTarget.set(nearestEntry.basePos.x, nearestEntry.groundY + 7.2, nearestEntry.basePos.z),
        a
      );
      focusSpotLight.target.position.lerp(nearestEntry.root.position, a);
      focusSpotLight.target.updateMatrixWorld();
      tmpSpotColor.set(nearestEntry.song.accentColor || '#f1dfb4').lerp(new THREE.Color('#f1dfb4'), 0.4);
      focusSpotLight.color.lerp(tmpSpotColor, a);
      focusSpotLight.intensity = THREE.MathUtils.lerp(focusSpotLight.intensity, targetIntensity, a);
    } else {
      focusSpotLight.intensity = THREE.MathUtils.lerp(
        focusSpotLight.intensity,
        0,
        Math.min(1, delta * 5.0)
      );
    }
  };

  const dispose = () => {
    disposeObject3DTree(group);
    glowTex.dispose();
    frameGeo.dispose();
    artGeo.dispose();
    beamGeo.dispose();
    poolGeo.dispose();
    frameMatShared.dispose();
    scene.remove(group, focusSpotLight, focusSpotLight.target);
  };

  return {
    group,
    focusSpotLight,
    syncCollectedIds,
    setBeamsEnabled,
    setAnisotropy,
    setSongExperienceActive,
    tryStartCollection,
    skipActiveCollection,
    getActiveCollectingSong,
    getCollectingCameraFocus,
    getNearestUncollected,
    resetAll,
    update,
    dispose,
  };
}
