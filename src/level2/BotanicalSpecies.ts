import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createBotanicalLeafGeometry,
  createSculptedPetalGeometry,
  RoseSharedResources,
} from '../experiences/utils/proceduralShapes';
import { BotanicalJournalEntry, PlantSpeciesId } from './types';

export interface SpeciesMetadata {
  id: PlantSpeciesId;
  commonName: string;
  latinName: string;
  colorHex: string;
  petalColor: number;
  leafColor: number;
  description: string;
  careNote: string;
}

export const SPECIES_CATALOG: SpeciesMetadata[] = [
  {
    id: 'pink_rose',
    commonName: 'Blush Rose Specimen',
    latinName: 'Rosa caelestis',
    colorHex: '#f48fb1',
    petalColor: 0xf4a4bc,
    leafColor: 0x3b8c5e,
    description:
      'A delicate champagne-pink hybrid rose grown from cryopreserved earthly cuttings. Its layered petals shelter something preserved within.',
    careNote:
      'Anchor specimen for the central bed. Once bloomed, destined for permanent soil in Heaven’s Garden.',
  },
  {
    id: 'ivory_blossom',
    commonName: 'Ivory Star Blossom',
    latinName: 'Camellia stellaris',
    colorHex: '#f5efe6',
    petalColor: 0xf6efe2,
    leafColor: 0x2f7553,
    description:
      'Cupped porcelain-ivory petals arranged around warm golden stamens. Opens cleanly under balanced grow-lights.',
    careNote:
      'Responds gracefully to gentle misting and moderate cabin humidity.',
  },
  {
    id: 'lavender_bell',
    commonName: 'Lavender Bellflower',
    latinName: 'Campanula nebula',
    colorHex: '#b39ddb',
    petalColor: 0xb197e6,
    leafColor: 0x458b74,
    description:
      'Graceful arching raceme carrying soft violet-lavender bell florets that chime silently in greenhouse drafts.',
    careNote:
      'Slender stems flex smoothly in light ventilation currents.',
  },
  {
    id: 'peach_golden',
    commonName: 'Peach Sunburst',
    latinName: 'Cosmos helios',
    colorHex: '#ffbe86',
    petalColor: 0xf5ad73,
    leafColor: 0x529b68,
    description:
      'Feathery foliage crowned by warm apricot-peach petals and a honeyed golden disc.',
    careNote:
      'Thrives near warm overhead light rings and well-drained soil.',
  },
  {
    id: 'leafy_ornamental',
    commonName: 'Velvet Leaf Rosette',
    latinName: 'Calathea verdantia',
    colorHex: '#6fcf97',
    petalColor: 0x6fcf97,
    leafColor: 0x328258,
    description:
      'Broad, patterned ornamental leaves folded from deep emerald ribs, storing tiny condensation droplets along each tip.',
    careNote:
      'Mist lightly; leaves tilt noticeably toward warm illumination.',
  },
];

export const SPECIES_ORDER: PlantSpeciesId[] = [
  'pink_rose',
  'ivory_blossom',
  'lavender_bell',
  'peach_golden',
  'leafy_ornamental',
];

export function getSpeciesMeta(id: PlantSpeciesId): SpeciesMetadata {
  return SPECIES_CATALOG.find((s) => s.id === id) ?? SPECIES_CATALOG[0];
}

export function createInitialJournalEntries(): BotanicalJournalEntry[] {
  return SPECIES_CATALOG.map((s) => ({
    id: s.id,
    commonName: s.commonName,
    latinName: s.latinName,
    colorHex: s.colorHex,
    discovered: s.id === 'pink_rose',
    planted: false,
    watered: false,
    matured: false,
    replanted: false,
    growthStage: 0,
    description: s.description,
    careNote: s.careNote,
  }));
}

function createSpeciesBladeGeometry(
  length: number,
  width: number,
  arch: number,
  taperPower = 0.65,
  serrated = false
): THREE.BufferGeometry {
  const segX = 4;
  const segY = 7;
  const cols = segX + 1;
  const rows = segY + 1;
  const positions = new Float32Array(cols * rows * 3);
  const colors = new Float32Array(cols * rows * 3);
  const indices: number[] = [];

  for (let iy = 0; iy < rows; iy++) {
    const v = iy / segY;
    const ser = serrated && iy > 0 && iy < segY ? (iy % 2 === 0 ? 1.09 : 0.91) : 1.0;
    const env = Math.sin(Math.pow(v, taperPower) * Math.PI) * ser;
    for (let ix = 0; ix < cols; ix++) {
      const u = ix / segX;
      const sx = (u - 0.5) * 2.0;
      const idx = iy * cols + ix;
      const x = sx * (width * 0.5) * env;
      const z = v * length;
      const midrib = Math.abs(sx) * 0.022 * Math.sin(v * Math.PI);
      const droop = -Math.pow(v, 1.85) * arch;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = midrib + droop;
      positions[idx * 3 + 2] = z;

      const light = 0.72 + Math.abs(sx) * 0.18 + v * 0.12;
      colors[idx * 3] = Math.min(1, light * 0.92);
      colors[idx * 3 + 1] = Math.min(1, light);
      colors[idx * 3 + 2] = Math.min(1, light * 0.88);
    }
  }
  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * cols + ix;
      const b = a + 1;
      const c = (iy + 1) * cols + ix;
      const d = c + 1;
      indices.push(a, d, b, a, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Distinct sculpted 3D seedling model per species (used on the supply desk tray & inside gloved hands).
 */
export function buildSpeciesSeedlingMesh(
  speciesId: PlantSpeciesId,
  includePot = true
): THREE.Group {
  const meta = getSpeciesMeta(speciesId);
  const g = new THREE.Group();
  g.name = `seedling_${speciesId}`;

  if (includePot) {
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.05, 0.11, 14),
      new THREE.MeshStandardMaterial({ color: 0x6b523e, roughness: 0.88 })
    );
    pot.position.y = 0.055;
    g.add(pot);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.07, 0.015, 14),
      new THREE.MeshStandardMaterial({ color: meta.petalColor, roughness: 0.56 })
    );
    rim.position.y = 0.106;
    g.add(rim);

    const soil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.062, 0.062, 0.012, 12),
      new THREE.MeshStandardMaterial({ color: 0x2d1e14, roughness: 0.96 })
    );
    soil.position.y = 0.105;
    g.add(soil);
  }

  const baseY = includePot ? 0.11 : 0.0;
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x3b865f, roughness: 0.62 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: meta.leafColor,
    roughness: 0.46,
    vertexColors: true,
    side: THREE.DoubleSide,
  });

  const stemH = speciesId === 'lavender_bell' ? 0.16 : speciesId === 'leafy_ornamental' ? 0.08 : 0.13;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.01, stemH, 8), stemMat);
  stem.position.y = baseY + stemH * 0.5;
  g.add(stem);

  const leafGeo =
    speciesId === 'peach_golden'
      ? createSpeciesBladeGeometry(0.095, 0.028, 0.02, 0.55, false)
      : speciesId === 'leafy_ornamental'
        ? createSpeciesBladeGeometry(0.11, 0.068, 0.026, 0.72, false)
        : createSpeciesBladeGeometry(0.085, 0.048, 0.018, 0.7, speciesId === 'pink_rose');

  const leafCount = speciesId === 'leafy_ornamental' ? 5 : speciesId === 'peach_golden' ? 6 : 4;
  for (let i = 0; i < leafCount; i++) {
    const lp = new THREE.Group();
    const a = (i / leafCount) * Math.PI * 2 + 0.35;
    lp.position.set(0, baseY + stemH * (0.45 + (i % 2) * 0.3), 0);
    lp.rotation.set(-0.32 - (i % 2) * 0.12, a, 0);
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    lp.add(leaf);
    g.add(lp);
  }

  if (speciesId !== 'leafy_ornamental') {
    const bud = new THREE.Mesh(
      new THREE.SphereGeometry(0.015, 8, 8),
      new THREE.MeshStandardMaterial({ color: meta.petalColor, roughness: 0.46 })
    );
    bud.scale.set(0.85, 1.3, 0.85);
    bud.position.y = baseY + stemH + 0.012;
    g.add(bud);
  }

  return g;
}

export interface Level2HeroRoseRig {
  root: THREE.Group;
  petalMeshes: THREE.Mesh[];
  setBloomProgress: (progress: number) => void;
}

/**
 * Bespoke Level 2 Hero Blush Rose ("Rosa caelestis") with organic curved stem,
 * sculpted thorns, compound serrated rose leaves with petioles, swelling green 5-sepal calyx,
 * and 24 velvety spooned petals opening seamlessly from seedling sprout -> bud -> full bloom
 * with ZERO abrupt mesh swaps.
 */
export function createLevel2HeroRoseRig(roseShared: RoseSharedResources): Level2HeroRoseRig {
  const root = new THREE.Group();

  // Stage 1 Cotyledons (visible at 0..0.38, gracefully tuck into base moss as taller stem rises)
  const cotyledonGroup = new THREE.Group();
  const cotLeafGeo = createSpeciesBladeGeometry(0.075, 0.046, 0.016, 0.65, false);
  const cotMat = new THREE.MeshStandardMaterial({
    color: 0x4ca36d,
    roughness: 0.52,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  [-1, 1].forEach((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.04, 0);
    pivot.rotation.set(-0.42, side > 0 ? 0.3 : Math.PI + 0.3, 0);
    pivot.add(new THREE.Mesh(cotLeafGeo, cotMat));
    cotyledonGroup.add(pivot);
  });
  root.add(cotyledonGroup);

  // Curved primary rose cane
  const stemHeight = 0.94;
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.045, stemHeight * 0.32, 0.025),
    new THREE.Vector3(-0.032, stemHeight * 0.68, 0.055),
    new THREE.Vector3(0.015, stemHeight, 0.01),
  ]);
  const stemGroup = new THREE.Group();
  const stemGeo = new THREE.TubeGeometry(stemCurve, 16, 0.023, 8, false);
  const stemMesh = new THREE.Mesh(stemGeo, roseShared.stemMat);
  stemGroup.add(stemMesh);

  // Sculpted rose thorns along stem
  const thornGeo = new THREE.ConeGeometry(0.01, 0.036, 5);
  const thornMat = new THREE.MeshStandardMaterial({ color: 0x4c6844, roughness: 0.64 });
  [0.24, 0.42, 0.58, 0.74].forEach((tVal, i) => {
    const pt = stemCurve.getPoint(tVal);
    const thorn = new THREE.Mesh(thornGeo, thornMat);
    const ang = i * 2.1 + 0.5;
    thorn.position.set(pt.x + Math.cos(ang) * 0.02, pt.y, pt.z + Math.sin(ang) * 0.02);
    thorn.rotation.set(0, ang, -1.25);
    stemGroup.add(thorn);
  });

  // Compound 3-leaflet serrated rose foliage along stem
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x2f754d,
    roughness: 0.46,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  const compoundBladeGeo = createBotanicalLeafGeometry(0.28, 0.16);
  const sideBladeGeo = createBotanicalLeafGeometry(0.18, 0.11);

  interface LeafSlot {
    pivot: THREE.Group;
    openRotX: number;
    openRotZ: number;
    startT: number;
  }
  const leafSlots: LeafSlot[] = [];
  const leafHeights = [0.22, 0.44, 0.64, 0.79];
  leafHeights.forEach((tVal, idx) => {
    const pt = stemCurve.getPoint(tVal);
    const pivot = new THREE.Group();
    pivot.position.copy(pt);
    pivot.rotation.y = idx * 2.25 + 0.4;

    const petiole = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.007, 0.09, 6), roseShared.stemMat);
    petiole.rotation.x = Math.PI * 0.42;
    petiole.position.set(0, 0.01, 0.045);
    pivot.add(petiole);

    const terminalLeaf = new THREE.Mesh(compoundBladeGeo, leafMat);
    terminalLeaf.position.set(0, 0.02, 0.085);
    pivot.add(terminalLeaf);

    [-1, 1].forEach((side) => {
      const lateral = new THREE.Mesh(sideBladeGeo, leafMat);
      lateral.position.set(side * 0.02, 0.015, 0.055);
      lateral.rotation.y = side * 0.95;
      pivot.add(lateral);
    });

    stemGroup.add(pivot);
    leafSlots.push({
      pivot,
      openRotX: 0.28 + idx * 0.06,
      openRotZ: idx % 2 === 0 ? 0.14 : -0.14,
      startT: 0.12 + idx * 0.09,
    });
  });

  root.add(stemGroup);

  // Bloom assembly mounted at stem tip
  const tipPos = stemCurve.getPoint(1);
  const bloomGroup = new THREE.Group();
  bloomGroup.position.copy(tipPos);
  root.add(bloomGroup);

  const receptacle = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), roseShared.calyxMat);
  receptacle.scale.set(1, 1.25, 1);
  receptacle.position.y = -0.025;
  bloomGroup.add(receptacle);

  // 5 Individual opening green sepals
  const sepalGeo = createSpeciesBladeGeometry(0.14, 0.055, 0.04, 0.55, false);
  const sepals: THREE.Group[] = [];
  for (let s = 0; s < 5; s++) {
    const sp = new THREE.Group();
    sp.rotation.y = (s / 5) * Math.PI * 2;
    const sMesh = new THREE.Mesh(sepalGeo, roseShared.calyxMat);
    sMesh.position.set(0, -0.01, 0.032);
    sMesh.rotation.x = -Math.PI * 0.45;
    sp.add(sMesh);
    bloomGroup.add(sp);
    sepals.push(sp);
  }

  const petalMat = roseShared.varietyMats[1]; // Champagne Blush Tea Rose
  const petalGeoInner = createSculptedPetalGeometry(0.22, 0.31, 0.13, 0.03);
  const petalGeoOuter = createSculptedPetalGeometry(0.36, 0.44, 0.15, 0.12);

  const innerBud = new THREE.Mesh(roseShared.budGeo, petalMat);
  innerBud.position.y = 0.11;
  bloomGroup.add(innerBud);

  const stamenCrown = new THREE.Mesh(roseShared.stamenGeo, roseShared.stamenMat);
  stamenCrown.position.y = 0.2;
  bloomGroup.add(stamenCrown);

  const petalMeshes: THREE.Mesh[] = [];
  const petalSlots: {
    pivot: THREE.Group;
    closedTilt: number;
    openTilt: number;
    tierNorm: number;
  }[] = [];

  const goldenAngle = 2.39996323;
  const totalPetals = 24;
  for (let i = 0; i < totalPetals; i++) {
    const tierNorm = i / (totalPetals - 1);
    const angle = i * goldenAngle + 0.35;

    const radialAnchor = new THREE.Group();
    radialAnchor.rotation.y = angle;

    const tiltPivot = new THREE.Group();
    tiltPivot.position.set(0, 0.018 + tierNorm * 0.014, 0.028 + tierNorm * 0.095);
    radialAnchor.add(tiltPivot);

    const petalMesh = new THREE.Mesh(
      tierNorm < 0.4 ? petalGeoInner : petalGeoOuter,
      petalMat
    );
    const baseScale = 0.58 + tierNorm * 0.56;
    petalMesh.scale.setScalar(baseScale);
    petalMesh.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.06;
    tiltPivot.add(petalMesh);
    bloomGroup.add(radialAnchor);

    petalMeshes.push(petalMesh);
    petalSlots.push({
      pivot: tiltPivot,
      closedTilt: 0.04 + tierNorm * 0.11,
      openTilt: 0.24 + Math.pow(tierNorm, 0.85) * 1.02,
      tierNorm,
    });
  }

  const setBloomProgress = (progress: number) => {
    const p = THREE.MathUtils.clamp(progress, 0, 1);

    // Cotyledons emerge right from p=0.01 so seedling is alive immediately on planting
    const cotGrow = THREE.MathUtils.smoothstep(p, 0.0, 0.14);
    const cotScale = 0.45 + cotGrow * 0.55;
    cotyledonGroup.scale.setScalar(cotScale);

    // Stem elongates smoothly from 0.12m sprout up to full 0.94m cane
    const stemGrow = THREE.MathUtils.lerp(0.14, 1.0, THREE.MathUtils.smoothstep(p, 0.02, 0.62));
    stemGroup.scale.set(THREE.MathUtils.lerp(0.32, 1.0, stemGrow), stemGrow, THREE.MathUtils.lerp(0.32, 1.0, stemGrow));
    bloomGroup.position.set(tipPos.x * stemGrow, tipPos.y * stemGrow, tipPos.z * stemGrow);

    // Serrated rose leaves unfold progressively along the rising stem
    for (let i = 0; i < leafSlots.length; i++) {
      const ls = leafSlots[i];
      const lUnfurl = THREE.MathUtils.smoothstep(p, ls.startT, ls.startT + 0.34);
      ls.pivot.scale.setScalar(Math.max(0.001, lUnfurl));
      ls.pivot.rotation.x = THREE.MathUtils.lerp(-1.25, ls.openRotX, lUnfurl);
      ls.pivot.rotation.z = ls.openRotZ * lUnfurl;
    }

    // Swelling bud & parting sepals (p = 0.22..0.75)
    const budGrow = THREE.MathUtils.smoothstep(p, 0.16, 0.66);
    bloomGroup.scale.setScalar(THREE.MathUtils.lerp(0.16, 1.0, budGrow));

    const sepalOpen = THREE.MathUtils.smoothstep(p, 0.48, 0.86);
    for (let s = 0; s < sepals.length; s++) {
      sepals[s].rotation.x = THREE.MathUtils.lerp(0.1, 1.05, sepalOpen);
    }

    // 24 petals peel open gracefully outer-to-inner (p = 0.48..1.0)
    for (let i = 0; i < petalSlots.length; i++) {
      const slot = petalSlots[i];
      const startOpen = 0.46 + (1.0 - slot.tierNorm) * 0.26;
      const openT = THREE.MathUtils.smoothstep(p, startOpen, Math.min(1.0, startOpen + 0.32));
      slot.pivot.rotation.x = THREE.MathUtils.lerp(slot.closedTilt, slot.openTilt, openT);
    }

    const stamenT = THREE.MathUtils.smoothstep(p, 0.74, 1.0);
    stamenCrown.scale.setScalar(Math.max(0.001, stamenT));
  };

  setBloomProgress(0.02);

  return {
    root,
    petalMeshes,
    setBloomProgress,
  };
}

export interface LivingPlantRig {
  root: THREE.Group;
  speciesId: PlantSpeciesId;
  setGrowthProgress: (p: number) => void;
  setMoisture?: (moisture01: number) => void;
  setLightResponse?: (dirX: number, dirZ: number, growLightLevel: number) => void;
  triggerPlantSettle?: () => void;
  triggerTouch: (windDirX?: number) => void;
  update: (delta: number, elapsed: number, windStrength: number) => void;
}

/**
 * Distinct mature procedural 3D rigs for all 5 botanical species, with sculpted 3D leaves,
 * multi-stage continuous growth curves, phyllotaxis, root-ball soil settle,
 * moisture droop/perk, phototropism tilt, and gentle living touch/droplet/airflow physics.
 */
export function createSpeciesPlantRig(
  speciesId: PlantSpeciesId,
  roseShared: RoseSharedResources
): LivingPlantRig {
  const meta = getSpeciesMeta(speciesId);
  const root = new THREE.Group();
  const foliagePivot = new THREE.Group();
  root.add(foliagePivot);

  const dropMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.014, 6, 6),
    new THREE.MeshPhysicalMaterial({
      color: 0xc2ecff,
      roughness: 0.08,
      transparent: true,
      opacity: 0.82,
    })
  );
  dropMesh.visible = false;
  root.add(dropMesh);

  let dropLife = 0;
  let dropVelY = 0;
  let touchVel = 0;
  let touchAngle = 0;
  let moisture = 0.72;
  let lightDirX = 0;
  let lightDirZ = 0;
  let growLightLevel = 1.0;
  let settleTimer = 0;

  if (speciesId === 'pink_rose') {
    const rose = createLevel2HeroRoseRig(roseShared);
    foliagePivot.add(rose.root);
    return {
      root,
      speciesId,
      setGrowthProgress: (p: number) => {
        rose.setBloomProgress(p);
      },
      setMoisture: (m: number) => {
        moisture = THREE.MathUtils.clamp(m, 0, 1);
      },
      setLightResponse: (dx: number, dz: number, level: number) => {
        lightDirX = dx;
        lightDirZ = dz;
        growLightLevel = level;
      },
      triggerTouch: (dir = 1) => {
        touchVel = dir * 0.42;
        dropMesh.position.set(0.12, 0.48, 0.06);
        dropMesh.visible = true;
        dropLife = 0.7;
        dropVelY = -0.15;
      },
      update: (delta: number, elapsed: number, wind: number) => {
        const springF = -22 * touchAngle - 6 * touchVel;
        touchVel += springF * delta;
        touchAngle += touchVel * delta;
        foliagePivot.rotation.z =
          touchAngle + Math.sin(elapsed * 1.2) * (0.018 + wind * 0.025);
        if (dropLife > 0) {
          dropLife -= delta;
          dropVelY -= 4.2 * delta;
          dropMesh.position.y += dropVelY * delta;
          if (dropMesh.position.y <= 0.02 || dropLife <= 0) {
            dropMesh.visible = false;
            dropLife = 0;
          }
        }
      },
    };
  }

  // Freshly planted root-ball soil mound that gently settles when planted
  const moundMat = new THREE.MeshStandardMaterial({
    color: 0x3b2a1e,
    roughness: 0.94,
    metalness: 0.02,
  });
  const rootMound = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.55),
    moundMat
  );
  rootMound.scale.set(1.05, 0.42, 1.05);
  rootMound.position.y = -0.008;
  root.add(rootMound);

  const stemMat = new THREE.MeshStandardMaterial({ color: 0x3b845b, roughness: 0.58 });
  const sepalMat = new THREE.MeshStandardMaterial({
    color: 0x2f6c48,
    roughness: 0.54,
    side: THREE.DoubleSide,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: meta.leafColor,
    roughness: 0.44,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  const petalMat = new THREE.MeshStandardMaterial({
    color: meta.petalColor,
    roughness: 0.4,
    side: THREE.DoubleSide,
  });

  const stemGroup = new THREE.Group();
  const leavesGroup = new THREE.Group();
  const bloomGroup = new THREE.Group();
  foliagePivot.add(stemGroup, leavesGroup, bloomGroup);

  const leafPivots: {
    pivot: THREE.Group;
    openPitch: number;
    basePitch: number;
    delay: number;
    tier: number;
  }[] = [];
  const sepalPivots: { pivot: THREE.Group; closedPitch: number; openPitch: number }[] = [];
  const petalPivots: {
    pivot: THREE.Group;
    closedPitch: number;
    openPitch: number;
    startG: number;
    endG: number;
  }[] = [];
  let centerCrownMesh: THREE.Mesh | null = null;
  let budCoreMesh: THREE.Mesh | null = null;
  let bellCurve: THREE.CatmullRomCurve3 | null = null;
  const bellTs: number[] = [];
  let tipTargetY = 0.54;
  let tipTargetX = 0;
  let tipTargetZ = 0;
  let lastGrowth = 0.06;

  if (speciesId === 'ivory_blossom') {
    // Camellia stellaris: opposite-decussate glossy leaves; bud swell -> sepal split -> cupped double bloom
    tipTargetY = 0.54;
    tipTargetX = -0.025;
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.015, 0.22, 0.01),
      new THREE.Vector3(tipTargetX, tipTargetY, 0),
    ]);
    stemGroup.add(new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 12, 0.018, 8, false), stemMat));

    const camelliaLeafGeo = createSpeciesBladeGeometry(0.18, 0.1, 0.045, 0.72, false);
    // 3 opposite-decussate pairs rotated 90 deg at each node
    for (let node = 0; node < 3; node++) {
      const pt = stemCurve.getPoint(0.24 + node * 0.23);
      const baseYaw = node * (Math.PI * 0.5) + 0.25;
      for (let pair = 0; pair < 2; pair++) {
        const lp = new THREE.Group();
        lp.position.copy(pt);
        lp.rotation.y = baseYaw + pair * Math.PI;
        lp.add(new THREE.Mesh(camelliaLeafGeo, leafMat));
        leavesGroup.add(lp);
        leafPivots.push({
          pivot: lp,
          openPitch: -0.32 - node * 0.04,
          basePitch: -0.32 - node * 0.04,
          delay: 0.08 + node * 0.11,
          tier: node,
        });
      }
    }

    bloomGroup.position.set(tipTargetX, tipTargetY, 0);

    // Closed porcelain bud core visible during early swell
    budCoreMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.046, 12, 10),
      petalMat
    );
    budCoreMesh.scale.set(0.85, 1.25, 0.85);
    budCoreMesh.position.y = 0.03;
    bloomGroup.add(budCoreMesh);

    // Golden stamen crown revealed late
    centerCrownMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xf4c95d, roughness: 0.46 })
    );
    centerCrownMesh.position.y = 0.025;
    bloomGroup.add(centerCrownMesh);

    // 5 sculpted calyx sepals that clasp the bud and peel downward as it splits
    const sepalGeo = createSculptedPetalGeometry(0.055, 0.11, 0.028, 0.02);
    for (let s = 0; s < 5; s++) {
      const anchor = new THREE.Group();
      anchor.rotation.y = (s / 5) * Math.PI * 2;
      const sp = new THREE.Group();
      sp.position.set(0, 0.0, 0.026);
      sp.add(new THREE.Mesh(sepalGeo, sepalMat));
      anchor.add(sp);
      bloomGroup.add(anchor);
      sepalPivots.push({ pivot: sp, closedPitch: -0.05, openPitch: 1.48 });
    }

    const cupPetalGeo = createSculptedPetalGeometry(0.12, 0.16, 0.06, 0.03);
    for (let ring = 0; ring < 2; ring++) {
      const count = ring === 0 ? 6 : 8;
      for (let i = 0; i < count; i++) {
        const anchor = new THREE.Group();
        anchor.rotation.y = (i / count) * Math.PI * 2 + ring * 0.38;
        const pp = new THREE.Group();
        pp.position.set(0, 0.01, 0.025 + ring * 0.018);
        const pMesh = new THREE.Mesh(cupPetalGeo, petalMat);
        pMesh.scale.setScalar(ring === 0 ? 0.76 : 0.96);
        pp.add(pMesh);
        anchor.add(pp);
        bloomGroup.add(anchor);
        // Outer ring (ring=1) opens before inner ring (ring=0)
        petalPivots.push({
          pivot: pp,
          closedPitch: 0.06 + ring * 0.06,
          openPitch: ring === 0 ? 0.48 : 1.02,
          startG: ring === 1 ? 0.52 : 0.68,
          endG: ring === 1 ? 0.88 : 1.0,
        });
      }
    }
  } else if (speciesId === 'lavender_bell') {
    // Campanula nebula: basal rosette + arching raceme elongating with bells opening bottom-up
    bellCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.02, 0.25, 0),
      new THREE.Vector3(0.075, 0.52, 0.02),
      new THREE.Vector3(0.14, 0.68, 0.03),
    ]);
    tipTargetY = 0;
    stemGroup.add(new THREE.Mesh(new THREE.TubeGeometry(bellCurve, 14, 0.013, 8, false), stemMat));

    const bellLeafGeo = createSpeciesBladeGeometry(0.2, 0.062, 0.05, 0.6, false);
    // Golden-angle basal & lower-stem phyllotaxis (137.5 deg)
    const goldenAngle = 2.39996;
    for (let i = 0; i < 6; i++) {
      const lp = new THREE.Group();
      lp.position.set(0, 0.04 + i * 0.032, 0);
      lp.rotation.y = i * goldenAngle;
      lp.add(new THREE.Mesh(bellLeafGeo, leafMat));
      leavesGroup.add(lp);
      leafPivots.push({
        pivot: lp,
        openPitch: -0.42 - (i < 3 ? 0.14 : 0),
        basePitch: -0.42 - (i < 3 ? 0.14 : 0),
        delay: 0.06 + i * 0.05,
        tier: i < 3 ? 0 : 1,
      });
    }

    for (let i = 0; i < 6; i++) {
      const t = 0.42 + (i / 5) * 0.54;
      bellTs.push(t);
      const pt = bellCurve.getPoint(t);
      const pp = new THREE.Group();
      pp.position.copy(pt);
      const bell = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.092, 9, 1, true), petalMat);
      bell.position.set((i % 2 === 0 ? 1 : -1) * 0.035, -0.042, ((i % 3) - 1) * 0.022);
      bell.rotation.z = i % 2 === 0 ? -0.32 : 0.32;
      pp.add(bell);
      bloomGroup.add(pp);
      // Sequential bottom-up opening
      const startG = 0.34 + i * 0.085;
      petalPivots.push({
        pivot: pp,
        closedPitch: -0.68,
        openPitch: 0.04,
        startG,
        endG: Math.min(1.0, startG + 0.24),
      });
    }
  } else if (speciesId === 'peach_golden') {
    // Cosmos helios: whorled narrow foliage; golden disc swells first, then peach rays unfurl
    tipTargetY = 0.6;
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.018, 0.3, 0.01),
      new THREE.Vector3(0, tipTargetY, 0),
    ]);
    stemGroup.add(new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 12, 0.014, 8, false), stemMat));

    const cosmosLeafGeo = createSpeciesBladeGeometry(0.21, 0.045, 0.055, 0.52, false);
    // Whorled nodes (2 whorls of 4 leaves rotated 45 deg apart)
    for (let w = 0; w < 2; w++) {
      const pt = stemCurve.getPoint(0.22 + w * 0.28);
      for (let i = 0; i < 4; i++) {
        const lp = new THREE.Group();
        lp.position.copy(pt);
        lp.rotation.y = (i / 4) * Math.PI * 2 + w * (Math.PI * 0.25);
        lp.add(new THREE.Mesh(cosmosLeafGeo, leafMat));
        leavesGroup.add(lp);
        leafPivots.push({
          pivot: lp,
          openPitch: -0.35 - w * 0.05,
          basePitch: -0.35 - w * 0.05,
          delay: 0.08 + w * 0.14 + i * 0.02,
          tier: w,
        });
      }
    }

    bloomGroup.position.set(0, tipTargetY, 0);
    centerCrownMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.056, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xe09f3e, roughness: 0.56 })
    );
    centerCrownMesh.scale.set(1, 0.52, 1);
    bloomGroup.add(centerCrownMesh);

    const rayGeo = createSculptedPetalGeometry(0.075, 0.16, 0.022, 0.04);
    for (let i = 0; i < 10; i++) {
      const anchor = new THREE.Group();
      anchor.rotation.y = (i / 10) * Math.PI * 2;
      const pp = new THREE.Group();
      pp.position.set(0, 0.008, 0.032);
      const ray = new THREE.Mesh(rayGeo, petalMat);
      pp.add(ray);
      anchor.add(pp);
      bloomGroup.add(anchor);
      const stagger = (i % 5) * 0.04;
      petalPivots.push({
        pivot: pp,
        closedPitch: 0.08,
        openPitch: 1.28,
        startG: 0.52 + stagger,
        endG: Math.min(1.0, 0.84 + stagger),
      });
    }
  } else {
    // Velvet Leaf Rosette (Calathea verdantia): basal rosette tiers unfurling + prayer-leaf movement
    tipTargetY = 0;
    const calatheaLeafGeo = createSpeciesBladeGeometry(0.29, 0.16, 0.08, 0.74, false);
    const midribMat = new THREE.MeshStandardMaterial({ color: 0xa4dfad, roughness: 0.42 });

    for (let i = 0; i < 9; i++) {
      const lp = new THREE.Group();
      const tier = i < 4 ? 0 : 1; // 0 = outer wide tier, 1 = inner upright tier
      const idxInTier = tier === 0 ? i : i - 4;
      const tierCount = tier === 0 ? 4 : 5;
      lp.rotation.y = (idxInTier / tierCount) * Math.PI * 2 + tier * 0.42;

      const petiole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.012, 0.24 - tier * 0.05, 6),
        stemMat
      );
      petiole.position.set(0, 0.11 - tier * 0.02, 0.055);
      petiole.rotation.x = 0.45 + tier * 0.16;
      lp.add(petiole);

      const bladePivot = new THREE.Group();
      bladePivot.position.set(0, 0.21 - tier * 0.04, 0.1);
      const blade = new THREE.Mesh(calatheaLeafGeo, leafMat);
      blade.scale.setScalar(tier === 0 ? 1.0 : 0.78);
      bladePivot.add(blade);

      const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.005, 0.2, 5), midribMat);
      rib.rotation.x = Math.PI / 2;
      rib.position.set(0, 0.006, 0.1);
      bladePivot.add(rib);

      lp.add(bladePivot);
      leavesGroup.add(lp);
      const openPitch = tier === 0 ? 0.2 : -0.16;
      leafPivots.push({
        pivot: lp,
        openPitch,
        basePitch: openPitch,
        delay: tier === 0 ? 0.05 + idxInTier * 0.05 : 0.34 + idxInTier * 0.06,
        tier,
      });
    }
  }

  const setGrowthProgress = (p: number) => {
    const g = THREE.MathUtils.clamp(p, 0, 1);
    lastGrowth = g;

    if (speciesId === 'ivory_blossom') {
      const stemT = THREE.MathUtils.lerp(0.18, 1.0, THREE.MathUtils.smoothstep(g, 0.0, 0.5));
      stemGroup.scale.set(THREE.MathUtils.lerp(0.4, 1, stemT), stemT, THREE.MathUtils.lerp(0.4, 1, stemT));
      for (const lp of leafPivots) {
        const u = THREE.MathUtils.smoothstep(g, lp.delay, Math.min(1, lp.delay + 0.36));
        lp.pivot.scale.setScalar(0.16 + 0.84 * u);
        lp.basePitch = THREE.MathUtils.lerp(-1.15, lp.openPitch, u);
        lp.pivot.rotation.x = lp.basePitch;
      }
      bloomGroup.position.set(tipTargetX * stemT, tipTargetY * stemT, tipTargetZ * stemT);
      bloomGroup.visible = g > 0.16;
      const budSwell = THREE.MathUtils.smoothstep(g, 0.18, 0.56);
      bloomGroup.scale.setScalar(0.18 + 0.82 * budSwell);
      if (budCoreMesh) {
        const hideCore = 1 - THREE.MathUtils.smoothstep(g, 0.58, 0.84);
        budCoreMesh.visible = hideCore > 0.02;
        budCoreMesh.scale.set(0.85 * hideCore + 0.15, 1.25 * hideCore + 0.15, 0.85 * hideCore + 0.15);
      }
      const sepalOpen = THREE.MathUtils.smoothstep(g, 0.42, 0.72);
      for (const sp of sepalPivots) {
        sp.pivot.rotation.x = THREE.MathUtils.lerp(sp.closedPitch, sp.openPitch, sepalOpen);
      }
      for (const pp of petalPivots) {
        const openT = THREE.MathUtils.smoothstep(g, pp.startG, pp.endG);
        pp.pivot.rotation.x = THREE.MathUtils.lerp(pp.closedPitch, pp.openPitch, openT);
        pp.pivot.scale.setScalar(0.28 + 0.72 * THREE.MathUtils.smoothstep(g, pp.startG - 0.16, pp.endG));
      }
      if (centerCrownMesh) {
        const stamenT = THREE.MathUtils.smoothstep(g, 0.74, 1.0);
        centerCrownMesh.scale.setScalar(Math.max(0.01, stamenT));
      }
    } else if (speciesId === 'lavender_bell') {
      // Raceme elongates smoothly up to 0.76 while bells open sequentially bottom-up
      const racemeT = THREE.MathUtils.lerp(0.16, 1.0, THREE.MathUtils.smoothstep(g, 0.05, 0.74));
      stemGroup.scale.set(THREE.MathUtils.lerp(0.45, 1, racemeT), racemeT, THREE.MathUtils.lerp(0.45, 1, racemeT));
      for (const lp of leafPivots) {
        const u = THREE.MathUtils.smoothstep(g, lp.delay, Math.min(1, lp.delay + 0.34));
        lp.pivot.scale.setScalar(0.18 + 0.82 * u);
        lp.basePitch = THREE.MathUtils.lerp(-1.05, lp.openPitch, u);
        lp.pivot.rotation.x = lp.basePitch;
      }
      bloomGroup.visible = g > 0.28;
      bloomGroup.scale.setScalar(1);
      for (let i = 0; i < petalPivots.length; i++) {
        const pp = petalPivots[i];
        if (bellCurve) {
          const pt = bellCurve.getPoint(bellTs[i]);
          const sx = THREE.MathUtils.lerp(0.45, 1, racemeT);
          pp.pivot.position.set(pt.x * sx, pt.y * racemeT, pt.z * sx);
        }
        const openT = THREE.MathUtils.smoothstep(g, pp.startG, pp.endG);
        pp.pivot.visible = openT > 0.01;
        pp.pivot.scale.set(0.32 + 0.68 * openT, 0.4 + 0.6 * openT, 0.32 + 0.68 * openT);
        pp.pivot.rotation.x = THREE.MathUtils.lerp(pp.closedPitch, pp.openPitch, openT);
      }
    } else if (speciesId === 'peach_golden') {
      // Disc develops first, then peach rays unfurl radially
      const stemT = THREE.MathUtils.lerp(0.18, 1.0, THREE.MathUtils.smoothstep(g, 0.0, 0.54));
      stemGroup.scale.set(THREE.MathUtils.lerp(0.38, 1, stemT), stemT, THREE.MathUtils.lerp(0.38, 1, stemT));
      for (const lp of leafPivots) {
        const u = THREE.MathUtils.smoothstep(g, lp.delay, Math.min(1, lp.delay + 0.35));
        lp.pivot.scale.setScalar(0.16 + 0.84 * u);
        lp.basePitch = THREE.MathUtils.lerp(-1.05, lp.openPitch, u);
        lp.pivot.rotation.x = lp.basePitch;
      }
      bloomGroup.position.set(tipTargetX * stemT, tipTargetY * stemT, tipTargetZ * stemT);
      bloomGroup.visible = g > 0.2;
      bloomGroup.scale.setScalar(1);
      if (centerCrownMesh) {
        const discT = THREE.MathUtils.smoothstep(g, 0.22, 0.62);
        centerCrownMesh.scale.set(0.15 + 0.85 * discT, (0.15 + 0.85 * discT) * 0.52, 0.15 + 0.85 * discT);
      }
      for (const pp of petalPivots) {
        const rayT = THREE.MathUtils.smoothstep(g, pp.startG, pp.endG);
        pp.pivot.visible = rayT > 0.01;
        pp.pivot.scale.set(0.45 + 0.55 * rayT, 0.12 + 0.88 * rayT, 0.45 + 0.55 * rayT);
        pp.pivot.rotation.x = THREE.MathUtils.lerp(pp.closedPitch, pp.openPitch, rayT);
      }
    } else {
      // Calathea verdantia: tiered basal rosette unfurling from tight vertical rolls
      bloomGroup.visible = false;
      for (const lp of leafPivots) {
        const u = THREE.MathUtils.smoothstep(g, lp.delay, Math.min(1, lp.delay + 0.44));
        lp.pivot.scale.set(0.28 + 0.72 * u, 0.22 + 0.78 * u, 0.28 + 0.72 * u);
        lp.basePitch = THREE.MathUtils.lerp(-1.18, lp.openPitch, u);
        lp.pivot.rotation.x = lp.basePitch;
      }
    }
  };

  setGrowthProgress(0.06);

  return {
    root,
    speciesId,
    setGrowthProgress,
    setMoisture: (m: number) => {
      moisture = THREE.MathUtils.clamp(m, 0, 1);
    },
    setLightResponse: (dx: number, dz: number, level: number) => {
      lightDirX = dx;
      lightDirZ = dz;
      growLightLevel = THREE.MathUtils.clamp(level, 0.35, 1.4);
    },
    triggerPlantSettle: () => {
      settleTimer = 1.4;
    },
    triggerTouch: (dir = 1) => {
      touchVel = dir * 0.48;
      dropMesh.position.set(0.09, 0.36, 0.05);
      dropMesh.visible = true;
      dropLife = 0.7;
      dropVelY = -0.18;
    },
    update: (delta: number, elapsed: number, wind: number) => {
      const springF = -24 * touchAngle - 6.5 * touchVel;
      touchVel += springF * delta;
      touchAngle += touchVel * delta;

      // Root-ball / soil mound gentle settle after planting
      if (settleTimer > 0) {
        settleTimer = Math.max(0, settleTimer - delta);
        const s = settleTimer / 1.4;
        const ease = s * s;
        foliagePivot.position.y = ease * 0.032;
        rootMound.scale.set(1.05 - ease * 0.14, 0.42 + ease * 0.28, 1.05 - ease * 0.14);
      } else {
        foliagePivot.position.y = 0;
        rootMound.scale.set(1.05, 0.42, 1.05);
      }

      // Moisture droop below 0.2, slight turgor perk above 0.7
      const droop = moisture < 0.2 ? (1 - moisture / 0.2) * 0.34 : 0;
      const perk = moisture > 0.7 ? ((moisture - 0.7) / 0.3) * 0.06 : 0;

      // Phototropism tilt toward nearest grow light scaled by growLightLevel
      const lightStrength = Math.max(0, growLightLevel - 0.35) * 0.085 * Math.min(1, lastGrowth + 0.25);
      const photoZ = -lightDirX * lightStrength;
      const photoX = lightDirZ * lightStrength;

      foliagePivot.rotation.z = THREE.MathUtils.damp(
        foliagePivot.rotation.z,
        touchAngle + photoZ + Math.sin(elapsed * 1.35) * (0.02 + wind * 0.03),
        7,
        delta
      );
      foliagePivot.rotation.x = THREE.MathUtils.damp(
        foliagePivot.rotation.x,
        photoX + droop * 0.28,
        5,
        delta
      );

      // Prayer-leaf nyctinastic breathing specifically for Calathea verdantia
      const isCalathea = speciesId === 'leafy_ornamental';
      const prayerOffset = isCalathea
        ? (1.05 - growLightLevel) * -0.18 + Math.sin(elapsed * 0.38) * 0.055
        : 0;

      for (let idx = 0; idx < leafPivots.length; idx++) {
        const lp = leafPivots[idx];
        const targetPitch = lp.basePitch + droop - perk + prayerOffset * (lp.tier === 1 ? 1.15 : 0.75);
        lp.pivot.rotation.x = THREE.MathUtils.damp(lp.pivot.rotation.x, targetPitch, 4.5, delta);
        lp.pivot.rotation.z = Math.sin(elapsed * 1.7 + idx) * (0.025 + wind * 0.035);
      }

      if (dropLife > 0) {
        dropLife -= delta;
        dropVelY -= 4.2 * delta;
        dropMesh.position.y += dropVelY * delta;
        if (dropMesh.position.y <= 0.02 || dropLife <= 0) {
          dropMesh.visible = false;
          dropLife = 0;
        }
      }
    },
  };
}

// ============================================================================
// HEAVEN'S GARDEN — LAYERED VERTICAL WALL & FLOWER BED BOTANICAL GENERATORS
// (Merged per material per cluster via mergeGeometries for low draw calls)
// ============================================================================

export interface VerticalGardenResources {
  stemMat: THREE.MeshStandardMaterial;
  darkStemMat: THREE.MeshStandardMaterial;
  leafMats: THREE.MeshStandardMaterial[];
  mossMat: THREE.MeshStandardMaterial;
  flowerMats: {
    pink: THREE.MeshStandardMaterial;
    ivory: THREE.MeshStandardMaterial;
    lavender: THREE.MeshStandardMaterial;
    peach: THREE.MeshStandardMaterial;
    gold: THREE.MeshStandardMaterial;
  };
  stamenMat: THREE.MeshStandardMaterial;
  broadLeafGeo: THREE.BufferGeometry;
  vineLeafGeo: THREE.BufferGeometry;
  fernFrondGeo: THREE.BufferGeometry;
  petalGeo: THREE.BufferGeometry;
  bellGeo: THREE.BufferGeometry;
  sphereGeo: THREE.BufferGeometry;
  cylGeo: THREE.BufferGeometry;
  /** Tracks every merged cluster BufferGeometry so dispose releases all GPU buffers cleanly. */
  mergedGeometries: THREE.BufferGeometry[];
}

export interface VerticalPlantCluster {
  root: THREE.Group;
  update: (elapsed: number, windStrength: number) => void;
  setPerk?: (perk01: number) => void;
}

const _bakeDummy = new THREE.Object3D();

/**
 * Helper collecting source geometries + transforms grouped by material, baking transforms,
 * normalizing attributes (non-indexed position/normal/uv), and emitting 1 Mesh per material.
 */
class ClusterGeometryBatcher {
  private readonly buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();

  public add(
    sourceGeo: THREE.BufferGeometry,
    mat: THREE.Material,
    matrix: THREE.Matrix4,
    disposeSource = false
  ) {
    const raw = sourceGeo.index ? sourceGeo.toNonIndexed() : sourceGeo.clone();
    // Strip any mismatched extra attributes so mergeGeometries never fails
    for (const key of Object.keys(raw.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        raw.deleteAttribute(key);
      }
    }
    raw.applyMatrix4(matrix);
    if (!raw.attributes.normal) {
      raw.computeVertexNormals();
    }
    if (!raw.attributes.uv) {
      const count = raw.attributes.position.count;
      raw.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    let list = this.buckets.get(mat);
    if (!list) {
      list = [];
      this.buckets.set(mat, list);
    }
    list.push(raw);
    if (disposeSource) {
      sourceGeo.dispose();
    }
  }

  public addTRS(
    sourceGeo: THREE.BufferGeometry,
    mat: THREE.Material,
    px: number,
    py: number,
    pz: number,
    rx: number,
    ry: number,
    rz: number,
    sx: number,
    sy: number,
    sz: number,
    parentMatrix?: THREE.Matrix4,
    disposeSource = false
  ) {
    _bakeDummy.position.set(px, py, pz);
    _bakeDummy.rotation.set(rx, ry, rz);
    _bakeDummy.scale.set(sx, sy, sz);
    _bakeDummy.updateMatrix();
    if (parentMatrix) {
      const combined = parentMatrix.clone().multiply(_bakeDummy.matrix);
      this.add(sourceGeo, mat, combined, disposeSource);
    } else {
      this.add(sourceGeo, mat, _bakeDummy.matrix, disposeSource);
    }
  }

  public flushInto(target: THREE.Group, res: VerticalGardenResources) {
    this.buckets.forEach((geos, mat) => {
      if (geos.length === 0) return;
      const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
      if (geos.length > 1) {
        for (let i = 0; i < geos.length; i++) geos[i].dispose();
      }
      if (merged) {
        merged.computeBoundingSphere();
        res.mergedGeometries.push(merged);
        target.add(new THREE.Mesh(merged, mat));
      }
    });
    this.buckets.clear();
  }
}

function createSculptedLeafGeometry(length: number, width: number, arch = 0.04): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, length, 2, 4);
  geo.translate(0, length * 0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp(y / length, 0, 1);
    const profile = Math.sin(Math.pow(t, 0.72) * Math.PI);
    const nx = x * (0.18 + profile * 0.92);
    const vFold = Math.abs(x / (width * 0.5 + 0.0001)) * 0.018 * profile;
    const nz = -Math.pow(t, 1.8) * arch + vFold;
    pos.setXYZ(i, nx, y, nz);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createVerticalGardenResources(): VerticalGardenResources {
  const leafPalette = [
    0x275d3b, // deep forest emerald
    0x33774a, // rich botanical green
    0x438a56, // warm fern green
    0x5ca364, // sunlit chartreuse tip
    0x2e6b58, // cool blue-sage tropical
  ];

  return {
    stemMat: new THREE.MeshStandardMaterial({ color: 0x3b6e49, roughness: 0.68 }),
    darkStemMat: new THREE.MeshStandardMaterial({ color: 0x2c4a34, roughness: 0.78 }),
    leafMats: leafPalette.map(
      (hex, i) =>
        new THREE.MeshStandardMaterial({
          color: hex,
          roughness: 0.48 + i * 0.04,
          metalness: 0.02,
          side: THREE.DoubleSide,
        })
    ),
    mossMat: new THREE.MeshStandardMaterial({
      color: 0x34633e,
      roughness: 0.92,
      metalness: 0.01,
    }),
    flowerMats: {
      pink: new THREE.MeshStandardMaterial({
        color: 0xf49bb6,
        roughness: 0.44,
        side: THREE.DoubleSide,
      }),
      ivory: new THREE.MeshStandardMaterial({
        color: 0xfaf4e8,
        roughness: 0.42,
        side: THREE.DoubleSide,
      }),
      lavender: new THREE.MeshStandardMaterial({
        color: 0xb79ee6,
        roughness: 0.46,
        side: THREE.DoubleSide,
      }),
      peach: new THREE.MeshStandardMaterial({
        color: 0xf6ae7c,
        roughness: 0.44,
        side: THREE.DoubleSide,
      }),
      gold: new THREE.MeshStandardMaterial({
        color: 0xf5cc62,
        roughness: 0.46,
        side: THREE.DoubleSide,
      }),
    },
    stamenMat: new THREE.MeshStandardMaterial({ color: 0xebb944, roughness: 0.52 }),
    broadLeafGeo: createSculptedLeafGeometry(0.28, 0.16, 0.075),
    vineLeafGeo: createSculptedLeafGeometry(0.11, 0.07, 0.024),
    fernFrondGeo: createSculptedLeafGeometry(0.32, 0.075, 0.11),
    petalGeo: createSculptedLeafGeometry(0.115, 0.068, 0.028),
    bellGeo: new THREE.ConeGeometry(0.036, 0.068, 7, 1, true),
    sphereGeo: new THREE.SphereGeometry(1, 7, 6),
    cylGeo: new THREE.CylinderGeometry(1, 1, 1, 6),
    mergedGeometries: [],
  };
}

export function disposeVerticalGardenResources(res: VerticalGardenResources) {
  for (let i = 0; i < res.mergedGeometries.length; i++) {
    res.mergedGeometries[i].dispose();
  }
  res.mergedGeometries.length = 0;
  res.stemMat.dispose();
  res.darkStemMat.dispose();
  res.leafMats.forEach((m) => m.dispose());
  res.mossMat.dispose();
  Object.values(res.flowerMats).forEach((m) => m.dispose());
  res.stamenMat.dispose();
  res.broadLeafGeo.dispose();
  res.vineLeafGeo.dispose();
  res.fernFrondGeo.dispose();
  res.petalGeo.dispose();
  res.bellGeo.dispose();
  res.sphereGeo.dispose();
  res.cylGeo.dispose();
}

function seededRand(seed: number): () => number {
  let s = (Math.floor(seed * 9973) + 131071) % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Cascading trailing vines draping naturally down from vertical wall pockets.
 * Merged per material at cluster level to cut draw calls while preserving gentle sway & wall-tend perk.
 */
export function createTrailingVineCluster(
  res: VerticalGardenResources,
  dropLength: number,
  strandCount: number,
  seed: number,
  withTinyBlossoms = false
): VerticalPlantCluster {
  const rand = seededRand(seed);
  const root = new THREE.Group();
  const swayPivot = new THREE.Group();
  root.add(swayPivot);

  const batcher = new ClusterGeometryBatcher();
  const strandMat = new THREE.Matrix4();
  const amp = 0.028 + rand() * 0.018;

  for (let s = 0; s < strandCount; s++) {
    const ox = ((s / Math.max(1, strandCount - 1)) - 0.5) * 0.28 + (rand() - 0.5) * 0.05;
    const oy = (rand() - 0.5) * 0.04;
    const oz = 0.04 + rand() * 0.06;
    strandMat.makeTranslation(ox, oy, oz);

    const len = dropLength * (0.68 + rand() * 0.45);
    const segments = Math.max(4, Math.round(len / 0.12));

    const curvePts: THREE.Vector3[] = [];
    for (let k = 0; k <= 4; k++) {
      const t = k / 4;
      curvePts.push(
        new THREE.Vector3(
          Math.sin(t * Math.PI * 1.4 + s * 1.7) * 0.045,
          -t * len,
          0.03 * Math.sin(t * Math.PI) + t * 0.04
        )
      );
    }
    const vineCurve = new THREE.CatmullRomCurve3(curvePts);
    const tubeGeo = new THREE.TubeGeometry(vineCurve, 9, 0.0055, 5, false);
    batcher.add(tubeGeo, res.darkStemMat, strandMat, true);

    const matA = res.leafMats[Math.floor(rand() * 3)];
    const matTip = res.leafMats[3];

    for (let i = 0; i < segments; i++) {
      const t = (i + 0.4) / segments;
      const pt = vineCurve.getPoint(t);
      const sc = THREE.MathUtils.lerp(1.05, 0.62, t) * (0.85 + rand() * 0.3);
      const side = i % 2 === 0 ? 1 : -1;
      batcher.addTRS(
        res.vineLeafGeo,
        t > 0.72 ? matTip : matA,
        pt.x,
        pt.y,
        pt.z,
        Math.PI * 0.65 + (rand() - 0.5) * 0.3,
        side * (0.5 + rand() * 0.6),
        side * 0.45,
        sc,
        sc,
        sc,
        strandMat
      );

      if (withTinyBlossoms && i % 3 === 1 && rand() > 0.35) {
        const fs = 0.015 + rand() * 0.008;
        batcher.addTRS(
          res.sphereGeo,
          rand() > 0.5 ? res.flowerMats.ivory : res.flowerMats.pink,
          pt.x + side * 0.025,
          pt.y - 0.01,
          pt.z + 0.025,
          0,
          0,
          0,
          fs,
          fs,
          fs,
          strandMat
        );
      }
    }
  }

  batcher.flushInto(swayPivot, res);
  let perkVal = 0;
  const phase = seed * 1.3;

  return {
    root,
    setPerk: (p: number) => {
      perkVal = THREE.MathUtils.clamp(p, 0, 1);
      swayPivot.scale.setScalar(1 + perkVal * 0.06);
    },
    update: (elapsed: number, windStrength: number) => {
      swayPivot.rotation.z = Math.sin(elapsed * 1.4 + phase) * amp * windStrength;
      swayPivot.rotation.x =
        Math.cos(elapsed * 1.1 + phase) * amp * 0.55 * windStrength - perkVal * 0.06;
    },
  };
}

/**
 * Broad sculpted tropical leaves extending asymmetrically out from a wall mounting pocket.
 * Merged per material at cluster level with gentle breathing sway & wall-tend perk.
 */
export function createBroadLeafWallCluster(
  res: VerticalGardenResources,
  scale: number,
  seed: number
): VerticalPlantCluster {
  const rand = seededRand(seed);
  const root = new THREE.Group();
  const swayPivot = new THREE.Group();
  root.add(swayPivot);

  const batcher = new ClusterGeometryBatcher();
  const pivotObj = new THREE.Object3D();

  const count = 6 + Math.floor(rand() * 4);
  for (let i = 0; i < count; i++) {
    const spreadYaw = ((i / (count - 1)) - 0.5) * 1.9 + (rand() - 0.5) * 0.28;
    const pitchOut = 0.72 + rand() * 0.55;
    pivotObj.position.set((rand() - 0.5) * 0.16, (rand() - 0.5) * 0.06, 0.02 + rand() * 0.04);
    pivotObj.rotation.set(pitchOut, spreadYaw, 0);
    pivotObj.scale.setScalar(1);
    pivotObj.updateMatrix();

    const mat = res.leafMats[Math.floor(rand() * 3)];
    const lScale = scale * (0.78 + rand() * 0.45);
    batcher.addTRS(
      res.broadLeafGeo,
      mat,
      0,
      0,
      0,
      0,
      0,
      (rand() - 0.5) * 0.3,
      lScale * (0.9 + rand() * 0.25),
      lScale,
      lScale,
      pivotObj.matrix
    );
  }

  batcher.flushInto(swayPivot, res);
  let perkVal = 0;

  return {
    root,
    setPerk: (p: number) => {
      perkVal = THREE.MathUtils.clamp(p, 0, 1);
      swayPivot.scale.setScalar(1 + perkVal * 0.08);
    },
    update: (elapsed: number, windStrength: number) => {
      swayPivot.rotation.x = Math.sin(elapsed * 1.25 + seed) * 0.026 * windStrength - perkVal * 0.1;
      swayPivot.rotation.z = Math.cos(elapsed * 0.95 + seed) * 0.015 * windStrength;
    },
  };
}

/**
 * Delicate multi-frond arching fern cluster for vertical wall tiers.
 * Merged per material at cluster level.
 */
export function createFernWallCluster(
  res: VerticalGardenResources,
  scale: number,
  seed: number
): VerticalPlantCluster {
  const rand = seededRand(seed);
  const root = new THREE.Group();
  const swayPivot = new THREE.Group();
  root.add(swayPivot);

  const batcher = new ClusterGeometryBatcher();
  const pivotObj = new THREE.Object3D();

  const count = 10 + Math.floor(rand() * 5);
  for (let i = 0; i < count; i++) {
    const tier = i < count * 0.55 ? 0 : 1;
    const yaw = ((i / Math.max(1, count - 1)) - 0.5) * 2.2 + (rand() - 0.5) * 0.25;
    const rotX = tier === 0 ? 0.95 + rand() * 0.35 : 0.48 + rand() * 0.28;
    pivotObj.position.set((rand() - 0.5) * 0.14, tier * 0.03, 0.02);
    pivotObj.rotation.set(rotX, yaw, 0);
    pivotObj.scale.setScalar(1);
    pivotObj.updateMatrix();

    const mat = res.leafMats[tier === 0 ? 2 : 3];
    const sc = scale * (tier === 0 ? 1.05 : 0.78) * (0.85 + rand() * 0.32);
    batcher.addTRS(res.fernFrondGeo, mat, 0, 0, 0, 0, 0, 0, sc, sc, sc, pivotObj.matrix);
  }

  batcher.flushInto(swayPivot, res);
  let perkVal = 0;

  return {
    root,
    setPerk: (p: number) => {
      perkVal = THREE.MathUtils.clamp(p, 0, 1);
      swayPivot.scale.setScalar(1 + perkVal * 0.08);
    },
    update: (elapsed: number, windStrength: number) => {
      swayPivot.rotation.x =
        Math.sin(elapsed * 1.6 + seed * 1.1) * 0.03 * windStrength - perkVal * 0.11;
    },
  };
}

/**
 * Flowering pocket cluster for the vertical wall (compact dark leaves + crisp blossom sprays).
 * Merged per material at cluster level.
 */
export function createWallFlowerCluster(
  res: VerticalGardenResources,
  palette: 'pink' | 'ivory' | 'lavender' | 'peach',
  scale: number,
  seed: number
): VerticalPlantCluster {
  const rand = seededRand(seed);
  const root = new THREE.Group();
  const swayGroup = new THREE.Group();
  root.add(swayGroup);

  const batcher = new ClusterGeometryBatcher();
  const flObj = new THREE.Object3D();

  const leafCount = 7;
  for (let i = 0; i < leafCount; i++) {
    const a = ((i / (leafCount - 1)) - 0.5) * 2.1;
    const sc = scale * (1.2 + rand() * 0.35);
    batcher.addTRS(
      res.vineLeafGeo,
      res.leafMats[i % 3],
      Math.sin(a) * 0.08,
      (rand() - 0.5) * 0.04,
      0.03,
      0.85 + rand() * 0.4,
      a,
      0,
      sc,
      sc,
      sc
    );
  }

  const petalMat = res.flowerMats[palette];
  const bloomCount = 4 + Math.floor(rand() * 3);
  for (let b = 0; b < bloomCount; b++) {
    const bx = (rand() - 0.5) * 0.22 * scale;
    const by = (rand() - 0.35) * 0.14 * scale;
    const bz = (0.09 + rand() * 0.12) * scale;
    flObj.position.set(bx, by, bz);
    flObj.rotation.set(0.75 + rand() * 0.35, (rand() - 0.5) * 0.65, 0);
    flObj.scale.setScalar(1);
    flObj.updateMatrix();

    batcher.addTRS(res.cylGeo, res.stemMat, 0, -0.05, 0, 0, 0, 0, 0.005, 0.1, 0.005, flObj.matrix);

    if (palette === 'lavender') {
      for (let k = 0; k < 3; k++) {
        const bs = 0.65 * scale;
        batcher.addTRS(
          res.bellGeo,
          petalMat,
          (k - 1) * 0.024,
          k * 0.025,
          0.015,
          0.5,
          0,
          0,
          bs,
          bs,
          bs,
          flObj.matrix
        );
      }
    } else {
      const cs = 0.014 * scale;
      batcher.addTRS(res.sphereGeo, res.stamenMat, 0, 0, 0, 0, 0, 0, cs, cs, cs, flObj.matrix);
      const pCount = 5;
      for (let p = 0; p < pCount; p++) {
        const ps = 0.55 * scale;
        const pa = (p / pCount) * Math.PI * 2;
        batcher.addTRS(
          res.petalGeo,
          petalMat,
          0,
          0,
          0,
          Math.PI * 0.38,
          pa,
          0,
          ps,
          ps,
          ps,
          flObj.matrix
        );
      }
    }
  }

  batcher.flushInto(swayGroup, res);
  let perkVal = 0;

  return {
    root,
    setPerk: (p: number) => {
      perkVal = THREE.MathUtils.clamp(p, 0, 1);
      swayGroup.scale.setScalar(1 + perkVal * 0.09);
    },
    update: (elapsed: number, windStrength: number) => {
      swayGroup.rotation.z = Math.sin(elapsed * 1.4 + seed) * 0.025 * windStrength;
      swayGroup.rotation.x = -perkVal * 0.08;
    },
  };
}

/**
 * Multi-tier flower bed cluster for Heaven's Garden ground bed:
 * 'tall' (rear wall transition), 'medium' (body of flower bed), 'low' (front ground-cover).
 * Merged per material at cluster level for low interior draw calls.
 */
export function createFlowerBedCluster(
  res: VerticalGardenResources,
  tier: 'tall' | 'medium' | 'low',
  variety: 'pink' | 'ivory' | 'lavender' | 'peach' | 'gold' | 'foliage',
  seed: number
): VerticalPlantCluster {
  const rand = seededRand(seed);
  const root = new THREE.Group();
  const swayPivot = new THREE.Group();
  root.add(swayPivot);

  const batcher = new ClusterGeometryBatcher();
  const localObj = new THREE.Object3D();
  const headObj = new THREE.Object3D();

  if (tier === 'low') {
    const tuftCount = 5 + Math.floor(rand() * 3);
    for (let i = 0; i < tuftCount; i++) {
      const a = (i / tuftCount) * Math.PI * 2 + rand() * 0.4;
      const r = 0.03 + rand() * 0.08;
      const sc = 0.85 + rand() * 0.35;
      batcher.addTRS(
        res.vineLeafGeo,
        res.leafMats[1 + (i % 3)],
        Math.cos(a) * r,
        0.02 + rand() * 0.03,
        Math.sin(a) * r,
        1.05 + rand() * 0.35,
        a,
        0,
        sc,
        sc,
        sc
      );
    }
    if (variety !== 'foliage') {
      const pMat = res.flowerMats[variety];
      const dotCount = 4 + Math.floor(rand() * 4);
      for (let d = 0; d < dotCount; d++) {
        const a = rand() * Math.PI * 2;
        const r = 0.02 + rand() * 0.1;
        localObj.position.set(Math.cos(a) * r, 0.08 + rand() * 0.06, Math.sin(a) * r);
        localObj.rotation.set(0, 0, 0);
        localObj.scale.setScalar(1);
        localObj.updateMatrix();
        batcher.addTRS(res.sphereGeo, res.stamenMat, 0, 0, 0, 0, 0, 0, 0.011, 0.011, 0.011, localObj.matrix);
        for (let p = 0; p < 5; p++) {
          batcher.addTRS(
            res.petalGeo,
            pMat,
            0,
            0,
            0,
            1.15,
            (p / 5) * Math.PI * 2,
            0,
            0.38,
            0.38,
            0.38,
            localObj.matrix
          );
        }
      }
    }
  } else {
    const height = tier === 'tall' ? 0.56 + rand() * 0.24 : 0.28 + rand() * 0.16;
    const stalkCount = variety === 'foliage' ? 6 : 2 + Math.floor(rand() * 2);

    const baseLeaves = tier === 'tall' ? 7 : 6;
    for (let i = 0; i < baseLeaves; i++) {
      const a = (i / baseLeaves) * Math.PI * 2 + rand() * 0.35;
      const sc = tier === 'tall' ? 0.72 + rand() * 0.3 : 1.15 + rand() * 0.3;
      batcher.addTRS(
        tier === 'tall' ? res.broadLeafGeo : res.vineLeafGeo,
        res.leafMats[i % 4],
        Math.cos(a) * 0.03,
        0.03,
        Math.sin(a) * 0.03,
        0.65 + rand() * 0.45,
        a,
        0,
        sc,
        sc,
        sc
      );
    }

    if (variety !== 'foliage') {
      const pMat = res.flowerMats[variety];
      for (let s = 0; s < stalkCount; s++) {
        const stalkH = height * (0.78 + rand() * 0.25);
        const ox = (rand() - 0.5) * 0.16;
        const oz = (rand() - 0.5) * 0.16;
        const leanX = (rand() - 0.5) * 0.18;
        const leanZ = (rand() - 0.5) * 0.18;

        localObj.position.set(ox, 0, oz);
        localObj.rotation.set(leanX, rand() * Math.PI * 2, leanZ);
        localObj.scale.setScalar(1);
        localObj.updateMatrix();

        batcher.addTRS(
          res.cylGeo,
          res.stemMat,
          0,
          stalkH * 0.5,
          0,
          0,
          0,
          0,
          0.008,
          stalkH,
          0.008,
          localObj.matrix
        );

        if (variety === 'lavender') {
          for (let b = 0; b < 5; b++) {
            batcher.addTRS(
              res.bellGeo,
              pMat,
              (b % 2 === 0 ? 1 : -1) * 0.025,
              stalkH * 0.55 + b * 0.055,
              0,
              0,
              0,
              b % 2 === 0 ? -0.35 : 0.35,
              0.85,
              0.85,
              0.85,
              localObj.matrix
            );
          }
        } else {
          headObj.position.set(0, stalkH, 0);
          headObj.rotation.set(0, 0, 0);
          headObj.scale.setScalar(1);
          headObj.updateMatrix();
          const headWorld = localObj.matrix.clone().multiply(headObj.matrix);

          batcher.addTRS(res.sphereGeo, res.stamenMat, 0, 0, 0, 0, 0, 0, 0.026, 0.016, 0.026, headWorld);
          const rings = variety === 'pink' ? 2 : 1;
          for (let r = 0; r < rings; r++) {
            const pc = r === 0 ? 6 : 7;
            for (let p = 0; p < pc; p++) {
              const ps = (r === 0 ? 0.72 : 0.55) * (tier === 'tall' ? 1.1 : 0.85);
              batcher.addTRS(
                res.petalGeo,
                pMat,
                0,
                0,
                0,
                r === 0 ? 1.08 : 0.65,
                (p / pc) * Math.PI * 2 + r * 0.4,
                0,
                ps,
                ps,
                ps,
                headWorld
              );
            }
          }
        }
      }
    }
  }

  batcher.flushInto(swayPivot, res);
  let perkVal = 0;

  return {
    root,
    setPerk: (p: number) => {
      perkVal = THREE.MathUtils.clamp(p, 0, 1);
      swayPivot.scale.set(1 + perkVal * 0.04, 1 + perkVal * 0.09, 1 + perkVal * 0.04);
    },
    update: (elapsed: number, windStrength: number) => {
      swayPivot.rotation.z = Math.sin(elapsed * 1.35 + seed) * 0.028 * windStrength;
    },
  };
}


