import * as THREE from 'three';
import {
  AppearanceConfig,
  BackpackStyle,
  BootStyle,
  GloveStyle,
  HelmetMode,
  KneePadStyle,
  ShoulderArmorStyle,
} from '../types';

export interface ModularGearMaterials {
  helmetShell: THREE.MeshStandardMaterial;
  helmetGlass: THREE.MeshPhysicalMaterial;
  visorDark: THREE.MeshPhysicalMaterial;
  trim: THREE.MeshStandardMaterial;
  pack: THREE.MeshStandardMaterial;
  secondary: THREE.MeshStandardMaterial;
  core: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  leather: THREE.MeshStandardMaterial;
  glove: THREE.MeshStandardMaterial;
  knee: THREE.MeshStandardMaterial;
  boot: THREE.MeshStandardMaterial;
  sole: THREE.MeshStandardMaterial;
  blossom: THREE.MeshStandardMaterial;
  scarf: THREE.MeshStandardMaterial;
  leaf: THREE.MeshStandardMaterial;
}

export interface ModularGearRig {
  // Anchors to parent under exact GLB skeleton bones
  helmetMount: THREE.Group;
  backpackMount: THREE.Group;
  chestMount: THREE.Group;
  neckMount: THREE.Group;
  waistMount: THREE.Group;
  leftShoulderMount: THREE.Group;
  rightShoulderMount: THREE.Group;
  leftArmMount: THREE.Group;
  rightArmMount: THREE.Group;
  leftWristMount: THREE.Group;
  rightWristMount: THREE.Group;
  leftHandMount: THREE.Group;
  rightHandMount: THREE.Group;
  leftKneeMount: THREE.Group;
  rightKneeMount: THREE.Group;
  leftBootMount: THREE.Group;
  rightBootMount: THREE.Group;
  companionAnchor: THREE.Group;

  // Dynamic animated refs
  scarfTail: THREE.Group;
  packCharmPivot: THREE.Group;
  companionOrb: THREE.Group;
  companionRings: THREE.Mesh[];

  applyConfig: (cfg: AppearanceConfig, tintedAccent: THREE.Color, coreColor: THREE.Color) => void;
  updateDynamic: (elapsed: number, speedNorm: number, angularVel: number, swayX: number, swayZ: number) => void;
}

/**
 * Builds purpose-built 3D modular equipment calibrated to the actual Tripo GLB's
 * 1.95 m skeletal landmarks (facing +Z, +X = character LEFT, y = 0 = boot soles).
 *
 * All items mount directly onto real skeleton bones so they move, tilt, scale,
 * and breathe seamlessly with the rigged GLB astronaut.
 */
export function buildModularGearRig(
  mats: ModularGearMaterials,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T
): ModularGearRig {
  const helmetMount = new THREE.Group();
  helmetMount.name = 'HelmetAttachment';
  const backpackMount = new THREE.Group();
  backpackMount.name = 'BackpackAttachment';
  const chestMount = new THREE.Group();
  chestMount.name = 'ChestAttachment';
  const neckMount = new THREE.Group();
  neckMount.name = 'NeckAttachment';
  const waistMount = new THREE.Group();
  waistMount.name = 'WaistAttachment';
  const leftShoulderMount = new THREE.Group();
  leftShoulderMount.name = 'LeftShoulderAttachment';
  const rightShoulderMount = new THREE.Group();
  rightShoulderMount.name = 'RightShoulderAttachment';
  const leftArmMount = new THREE.Group();
  const rightArmMount = new THREE.Group();
  const leftWristMount = new THREE.Group();
  leftWristMount.name = 'LeftWristAttachment';
  const rightWristMount = new THREE.Group();
  rightWristMount.name = 'RightWristAttachment';
  const leftHandMount = new THREE.Group();
  const rightHandMount = new THREE.Group();
  const leftKneeMount = new THREE.Group();
  const rightKneeMount = new THREE.Group();
  const leftBootMount = new THREE.Group();
  leftBootMount.name = 'LeftBootAttachment';
  const rightBootMount = new THREE.Group();
  rightBootMount.name = 'RightBootAttachment';
  const companionAnchor = new THREE.Group();
  companionAnchor.name = 'ShoulderCompanionAttachment';

  // =========================================================================
  // 1. HELMET OVERLAYS & ALTERNATE HELMETS (centered on HelmetRing bone: 0, 1.41, -0.02)
  // =========================================================================
  const clearDomeGroup = new THREE.Group();
  const clearDomeMesh = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.515, 28, 22)),
    mats.helmetGlass
  );
  clearDomeMesh.scale.set(1.04, 1.02, 0.96);
  clearDomeMesh.position.set(0, 0.02, 0.04);
  clearDomeMesh.renderOrder = 3;
  clearDomeGroup.add(clearDomeMesh);
  const domeRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.495, 0.018, 10, 36)),
    mats.trim
  );
  domeRim.position.set(0, 0.01, 0.06);
  clearDomeGroup.add(domeRim);
  helmetMount.add(clearDomeGroup);

  // Rounded Explorer Helmet (sleek back cowl + wide clear panoramic front visor)
  const roundedExplorerGroup = new THREE.Group();
  const reBack = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.53, 28, 22, Math.PI * 0.12, Math.PI * 1.76, 0, Math.PI * 0.86)),
    mats.helmetShell
  );
  reBack.rotation.y = Math.PI;
  reBack.position.set(0, 0.02, -0.01);
  reBack.castShadow = true;
  roundedExplorerGroup.add(reBack);
  const reGlass = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.515, 26, 20, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.14, Math.PI * 0.72)),
    mats.helmetGlass
  );
  reGlass.position.set(0, 0.01, 0.04);
  reGlass.renderOrder = 3;
  roundedExplorerGroup.add(reGlass);
  const reBezel = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.475, 0.028, 10, 36)),
    mats.trim
  );
  reBezel.position.set(0, 0.01, 0.16);
  roundedExplorerGroup.add(reBezel);
  for (const s of [-1, 1]) {
    const pod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.115, 0.125, 0.09, 18)), mats.helmetShell);
    pod.rotation.z = Math.PI / 2;
    pod.position.set(s * 0.52, -0.04, 0.0);
    roundedExplorerGroup.add(pod);
    const lens = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.072, 0.072, 0.02, 16)), mats.core);
    lens.rotation.z = Math.PI / 2;
    lens.position.set(s * 0.562, -0.04, 0.0);
    roundedExplorerGroup.add(lens);
  }
  helmetMount.add(roundedExplorerGroup);

  // Reinforced EVA Helmet (heavy expedition ridge + brow shield + sealed trim)
  const reinforcedEvaGroup = new THREE.Group();
  const evaRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.505, 0.068, 12, 36, Math.PI * 1.48)),
    mats.helmetShell
  );
  evaRing.rotation.z = -Math.PI * 0.24;
  evaRing.position.set(0, 0.02, 0.02);
  evaRing.castShadow = true;
  reinforcedEvaGroup.add(evaRing);
  const evaCrest = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.12, 0.075, 0.36)),
    mats.secondary
  );
  evaCrest.position.set(0, 0.54, -0.04);
  reinforcedEvaGroup.add(evaCrest);
  const evaBrow = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.52, 0.54, 0.12, 24, 1, true, -Math.PI * 0.34, Math.PI * 0.68)),
    mats.trim
  );
  evaBrow.position.set(0, 0.36, 0.05);
  reinforcedEvaGroup.add(evaBrow);
  const evaDome = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.495, 24, 18)),
    mats.helmetGlass
  );
  evaDome.position.set(0, 0.02, 0.04);
  evaDome.renderOrder = 3;
  reinforcedEvaGroup.add(evaDome);
  for (const s of [-1, 1]) {
    const guard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.24, 0.2)), mats.secondary);
    guard.position.set(s * 0.535, -0.02, 0.02);
    reinforcedEvaGroup.add(guard);
    const bar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.03, 0.12, 0.05)), mats.core);
    bar.position.set(s * 0.59, -0.02, 0.06);
    reinforcedEvaGroup.add(bar);
  }
  helmetMount.add(reinforcedEvaGroup);

  // Full Sealed Reflective Visor Helmet
  const fullVisorGroup = new THREE.Group();
  const fvShell = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.54, 30, 22)),
    mats.helmetShell
  );
  fvShell.scale.set(1.02, 1.0, 0.98);
  fvShell.position.set(0, 0.02, 0.0);
  fvShell.castShadow = true;
  fullVisorGroup.add(fvShell);
  const fvVisor = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.505, 28, 22, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.18, Math.PI * 0.62)),
    mats.visorDark
  );
  fvVisor.scale.set(1.03, 0.96, 1.09);
  fvVisor.position.set(0, 0.01, 0.055);
  fullVisorGroup.add(fvVisor);
  const fvRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.455, 0.026, 10, 32)),
    mats.trim
  );
  fvRim.position.set(0, 0.01, 0.235);
  fullVisorGroup.add(fvRim);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 16)), mats.trim);
    ear.rotation.z = Math.PI / 2;
    ear.position.set(s * 0.54, -0.03, 0.0);
    fullVisorGroup.add(ear);
    const pip = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.048, 12, 10)), mats.core);
    pip.position.set(s * 0.585, -0.03, 0.0);
    fullVisorGroup.add(pip);
  }
  helmetMount.add(fullVisorGroup);

  // Decorative Celestial Halo Ring (slender twin metallic arc + star crest)
  const haloRingGroup = new THREE.Group();
  const hOuter = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.545, 0.018, 10, 44, Math.PI * 1.46)),
    mats.gold
  );
  hOuter.rotation.z = -Math.PI * 0.23;
  hOuter.position.set(0, 0.04, 0.01);
  haloRingGroup.add(hOuter);
  const hInner = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.485, 0.011, 8, 40, Math.PI * 1.38)),
    mats.trim
  );
  hInner.rotation.z = -Math.PI * 0.19;
  hInner.position.set(0, 0.04, 0.03);
  haloRingGroup.add(hInner);
  const hStar = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.052, 0)), mats.core);
  hStar.scale.set(0.85, 1.35, 0.45);
  hStar.position.set(0, 0.585, 0.02);
  haloRingGroup.add(hStar);
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const ang = Math.PI * 0.5 + i * 0.34;
    const node = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.02, 8, 8)), mats.gold);
    node.position.set(Math.cos(ang) * 0.515, 0.04 + Math.sin(ang) * 0.515, 0.02);
    haloRingGroup.add(node);
  }
  helmetMount.add(haloRingGroup);

  // Helmet Antennas
  const antSingle = new THREE.Group();
  const asRod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.009, 0.013, 0.28, 8)), mats.trim);
  asRod.position.set(0.46, 0.28, -0.02);
  asRod.rotation.z = -0.18;
  antSingle.add(asRod);
  const asTip = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.028, 10, 8)), mats.core);
  asTip.position.set(0.485, 0.42, -0.02);
  antSingle.add(asTip);
  helmetMount.add(antSingle);

  const antDual = new THREE.Group();
  for (const s of [-1, 1]) {
    const rod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.008, 0.012, 0.25, 8)), mats.trim);
    rod.position.set(s * 0.46, 0.27, -0.02);
    rod.rotation.z = -s * 0.24;
    antDual.add(rod);
    const tip = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.024, 10, 8)), mats.core);
    tip.position.set(s * 0.495, 0.39, -0.02);
    antDual.add(tip);
  }
  helmetMount.add(antDual);

  const antDish = new THREE.Group();
  const adStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.01, 0.012, 0.14, 8)), mats.trim);
  adStem.position.set(-0.46, 0.22, -0.04);
  adStem.rotation.z = 0.28;
  antDish.add(adStem);
  const adCup = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.075, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.46)),
    mats.gold
  );
  adCup.position.set(-0.50, 0.30, -0.04);
  adCup.rotation.set(0.4, 0, 2.65);
  antDish.add(adCup);
  const adFeed = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.018, 8, 8)), mats.core);
  adFeed.position.set(-0.525, 0.33, 0.0);
  antDish.add(adFeed);
  helmetMount.add(antDish);

  // Helmet Accessories (cheek lamps, crown stars, visor frame, ring blossom)
  const accHelmetLights = new THREE.Group();
  for (const s of [-1, 1]) {
    const housing = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.042, 0.08, 12)), mats.secondary);
    housing.rotation.x = Math.PI / 2;
    housing.position.set(s * 0.49, -0.14, 0.11);
    accHelmetLights.add(housing);
    const bulb = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.03, 12)), mats.core);
    bulb.position.set(s * 0.49, -0.14, 0.152);
    accHelmetLights.add(bulb);
  }
  helmetMount.add(accHelmetLights);

  const accConstellationCap = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * 0.28 + (i / 4) * Math.PI * 0.44;
    const star = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.025, 0)), mats.gold);
    star.position.set(Math.cos(a) * 0.545, Math.sin(a) * 0.545 + 0.01, 0.04);
    accConstellationCap.add(star);
  }
  helmetMount.add(accConstellationCap);

  const accVisorFrame = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.48, 0.022, 10, 36)),
    mats.gold
  );
  accVisorFrame.position.set(0, 0.01, 0.14);
  helmetMount.add(accVisorFrame);

  const accRingBlossom = new THREE.Group();
  accRingBlossom.position.set(0.44, 0.29, 0.13);
  accRingBlossom.rotation.set(-0.1, 0.35, -0.5);
  for (let p = 0; p < 5; p++) {
    const pa = (p / 5) * Math.PI * 2;
    const petal = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.028, 8, 8)), mats.blossom);
    petal.scale.set(1.0, 1.0, 0.45);
    petal.position.set(Math.cos(pa) * 0.032, Math.sin(pa) * 0.032, 0);
    accRingBlossom.add(petal);
  }
  const bCenter = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.02, 8, 8)), mats.gold);
  bCenter.position.z = 0.01;
  accRingBlossom.add(bCenter);
  helmetMount.add(accRingBlossom);

  // =========================================================================
  // 2. MODULAR 3D BACKPACKS (positioned to clear flowing back hair cleanly)
  // =========================================================================
  // Parented to Chest (0, 0.77, 0.015), offset down/back behind hair drape: (0, -0.05, -0.34)
  const packInner = new THREE.Group();
  packInner.position.set(0, -0.05, -0.34);
  backpackMount.add(packInner);

  // Subtle side harness bars connecting pack toward shoulders
  for (const s of [-1, 1]) {
    const brace = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.045, 0.045, 0.24)), mats.secondary);
    brace.position.set(s * 0.13, 0.09, 0.12);
    packInner.add(brace);
  }

  const packGroups: Record<BackpackStyle, THREE.Group> = {
    classic: new THREE.Group(),
    minimal: new THREE.Group(),
    rounded_utility: new THREE.Group(),
    celestial: new THREE.Group(),
    observatory: new THREE.Group(),
    botanical: new THREE.Group(),
  };

  // Classic Explorer Pack
  {
    const g = packGroups.classic;
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.34, 0.34, 0.17)), mats.pack);
    body.position.z = -0.085;
    body.castShadow = true;
    g.add(body);
    const cap = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.084, 0.17, 6, 12)), mats.pack);
    cap.rotation.z = Math.PI / 2;
    cap.position.set(0, 0.155, -0.085);
    g.add(cap);
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.13, 0.024)), mats.trim);
    frame.position.set(0, 0.03, -0.172);
    g.add(frame);
    const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.09, 0.014)), mats.core);
    win.position.set(0, 0.03, -0.182);
    g.add(win);
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.035, 0.22, 5, 10)), mats.trim);
      rail.position.set(s * 0.165, 0, -0.095);
      g.add(rail);
    }
    packInner.add(g);
  }

  // Minimal Exploration Pack
  {
    const g = packGroups.minimal;
    const shell = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.195, 18, 14)), mats.pack);
    shell.scale.set(0.98, 0.96, 0.48);
    shell.position.set(0, 0.01, -0.06);
    shell.castShadow = true;
    g.add(shell);
    const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.075, 0.013, 8, 20)), mats.trim);
    ring.position.set(0, 0.02, -0.155);
    g.add(ring);
    const core = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.06, 16)), mats.core);
    core.rotation.y = Math.PI;
    core.position.set(0, 0.02, -0.158);
    g.add(core);
    packInner.add(g);
  }

  // Extended Twin Oxygen / Rounded Utility Pod
  {
    const g = packGroups.rounded_utility;
    const plate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 0.28, 0.08)), mats.secondary);
    plate.position.z = -0.04;
    g.add(plate);
    for (const s of [-1, 1]) {
      const tank = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.076, 0.22, 8, 14)), mats.pack);
      tank.position.set(s * 0.098, 0.01, -0.11);
      tank.castShadow = true;
      g.add(tank);
      const band1 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.078, 0.011, 6, 16)), mats.trim);
      band1.rotation.x = Math.PI / 2;
      band1.position.set(s * 0.098, 0.09, -0.11);
      g.add(band1);
      const band2 = band1.clone();
      band2.position.y = -0.07;
      g.add(band2);
    }
    const bar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.028, 0.02)), mats.core);
    bar.position.set(0, 0.14, -0.09);
    g.add(bar);
    packInner.add(g);
  }

  // Celestial Astrolabe Pack
  {
    const g = packGroups.celestial;
    const disc = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.11, 22)), mats.pack);
    disc.rotation.x = Math.PI / 2;
    disc.position.set(0, 0.01, -0.07);
    disc.castShadow = true;
    g.add(disc);
    const orbit1 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.225, 0.014, 8, 28)), mats.gold);
    orbit1.position.set(0, 0.01, -0.11);
    orbit1.rotation.set(0.25, 0.18, 0);
    g.add(orbit1);
    const star = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.075, 0)), mats.core);
    star.position.set(0, 0.01, -0.145);
    g.add(star);
    packInner.add(g);
  }

  // Observatory Brass Instrument Pack
  {
    const g = packGroups.observatory;
    const body = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.15, 0.18, 0.34, 8)), mats.pack);
    body.scale.set(1.08, 1.0, 0.62);
    body.position.set(0, 0.0, -0.09);
    body.castShadow = true;
    g.add(body);
    const compass = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.088, 0.016, 8, 20)), mats.gold);
    compass.position.set(0, 0.03, -0.195);
    g.add(compass);
    const jewel = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.042, 12, 10)), mats.core);
    jewel.position.set(0, 0.03, -0.195);
    g.add(jewel);
    packInner.add(g);
  }

  // Botanical Terrarium Dome Pack
  {
    const g = packGroups.botanical;
    const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.145, 0.16, 0.1, 18)), mats.pack);
    base.position.set(0, -0.11, -0.12);
    g.add(base);
    const glass = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.135, 0.14, 8, 18)), mats.helmetGlass);
    glass.position.set(0, 0.03, -0.12);
    glass.renderOrder = 3;
    g.add(glass);
    const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.016, 0.16, 8)), mats.leaf);
    stem.position.set(0, 0.0, -0.12);
    g.add(stem);
    for (const s of [-1, 1]) {
      const lf = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.046, 10, 8)), mats.leaf);
      lf.scale.set(1.4, 0.45, 0.7);
      lf.position.set(s * 0.048, 0.055, -0.12);
      lf.rotation.z = s * 0.45;
      g.add(lf);
    }
    const bud = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.03, 10, 8)), mats.core);
    bud.position.set(0, 0.1, -0.12);
    g.add(bud);
    packInner.add(g);
  }

  // Pack Attachments
  const accSatArm = new THREE.Group();
  const saBoom = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.024, 0.024, 0.22)), mats.trim);
  saBoom.position.set(0.22, 0.12, -0.16);
  saBoom.rotation.y = 0.45;
  accSatArm.add(saBoom);
  const saFin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.12, 0.016)), mats.core);
  saFin.position.set(0.32, 0.14, -0.22);
  saFin.rotation.y = 0.45;
  accSatArm.add(saFin);
  packInner.add(accSatArm);

  const packCharmPivot = new THREE.Group();
  packCharmPivot.position.set(-0.15, -0.13, -0.16);
  const pcCord = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.11, 6)), mats.gold);
  pcCord.position.y = -0.055;
  packCharmPivot.add(pcCord);
  const pcStar = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.032, 0)), mats.gold);
  pcStar.position.y = -0.12;
  packCharmPivot.add(pcStar);
  packInner.add(packCharmPivot);

  const accPackFlower = new THREE.Group();
  accPackFlower.position.set(0.13, 0.18, -0.14);
  const pfStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.1, 6)), mats.leaf);
  accPackFlower.add(pfStem);
  const pfBud = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.034, 10, 8)), mats.blossom);
  pfBud.position.y = 0.058;
  accPackFlower.add(pfBud);
  packInner.add(accPackFlower);

  // =========================================================================
  // 3. CHEST, COLLAR & FLOWING SCARF
  // =========================================================================
  const accMoonPin = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.034, 0.011, 8, 18, Math.PI * 1.45)),
    mats.gold
  );
  accMoonPin.position.set(-0.085, 0.04, 0.195);
  accMoonPin.rotation.z = 0.6;
  chestMount.add(accMoonPin);

  const accEmbroideredFlower = new THREE.Group();
  accEmbroideredFlower.position.set(-0.095, -0.04, 0.195);
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2;
    const pt = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.016, 7, 7)), mats.blossom);
    pt.scale.set(1, 1, 0.45);
    pt.position.set(Math.cos(a) * 0.02, Math.sin(a) * 0.02, 0);
    accEmbroideredFlower.add(pt);
  }
  const efC = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.012, 7, 7)), mats.gold);
  efC.position.z = 0.006;
  accEmbroideredFlower.add(efC);
  chestMount.add(accEmbroideredFlower);

  const accNameplate = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.105, 0.028, 0.014)),
    mats.gold
  );
  accNameplate.position.set(-0.085, 0.095, 0.185);
  chestMount.add(accNameplate);

  const accCollar = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const bead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.018, 8, 8)), mats.gold);
    bead.position.set(Math.cos(a) * 0.215, -0.01, Math.sin(a) * 0.195);
    accCollar.add(bead);
  }
  neckMount.add(accCollar);

  const accScarf = new THREE.Group();
  const scRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.215, 0.032, 10, 26)), mats.scarf);
  scRing.rotation.x = Math.PI / 2 + 0.08;
  scRing.position.set(0, -0.02, 0.0);
  accScarf.add(scRing);
  const scarfTail = new THREE.Group();
  scarfTail.position.set(0.15, -0.03, 0.14);
  const st1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.085, 0.22, 0.022)), mats.scarf);
  st1.position.set(0.02, -0.11, 0.02);
  st1.rotation.z = 0.18;
  scarfTail.add(st1);
  const st2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.068, 0.16, 0.018)), mats.gold);
  st2.position.set(-0.02, -0.19, 0.028);
  st2.rotation.z = -0.1;
  scarfTail.add(st2);
  accScarf.add(scarfTail);
  neckMount.add(accScarf);

  // =========================================================================
  // 4. SHOULDER ARMOUR & ARM PATCHES (scaled by shoulderSize!)
  // =========================================================================
  const makeShoulderArmor = (side: 1 | -1) => {
    const explorer = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.108, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)),
      mats.helmetShell
    );
    explorer.scale.set(1.15, 0.72, 1.05);
    explorer.rotation.z = -side * 0.52;
    explorer.position.set(side * 0.085, 0.025, 0.0);

    const celestial = new THREE.Group();
    const wing = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.075, 0.16, 6)), mats.gold);
    wing.scale.set(1.2, 1.0, 0.36);
    wing.rotation.z = -side * 1.15;
    wing.position.set(side * 0.11, 0.04, -0.01);
    celestial.add(wing);
    const pip = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.028, 10, 8)), mats.core);
    pip.position.set(side * 0.09, 0.035, 0.04);
    celestial.add(pip);

    const botanical = new THREE.Group();
    for (let k = 0; k < 2; k++) {
      const leaf = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.068, 10, 8)), mats.leaf);
      leaf.scale.set(1.4, 0.32, 0.78);
      leaf.position.set(side * (0.085 + k * 0.025), 0.035 - k * 0.02, (k - 0.5) * 0.03);
      leaf.rotation.z = -side * (0.45 + k * 0.25);
      botanical.add(leaf);
    }

    return { explorer, celestial, botanical };
  };
  const shArmorL = makeShoulderArmor(1);
  const shArmorR = makeShoulderArmor(-1);
  leftShoulderMount.add(shArmorL.explorer, shArmorL.celestial, shArmorL.botanical);
  rightShoulderMount.add(shArmorR.explorer, shArmorR.celestial, shArmorR.botanical);

  const accMissionPatch = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.046, 0.046, 0.014, 16)),
    mats.gold
  );
  accMissionPatch.rotation.z = Math.PI / 2;
  accMissionPatch.position.set(-0.068, -0.04, 0.01);
  rightArmMount.add(accMissionPatch);

  const accShoulderEmblem = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.036, 0)),
    mats.core
  );
  accShoulderEmblem.scale.set(0.45, 1.0, 1.0);
  accShoulderEmblem.position.set(0.072, -0.04, 0.01);
  leftArmMount.add(accShoulderEmblem);

  // =========================================================================
  // 5. WRIST & GLOVE UPGRADES
  // =========================================================================
  const accWristDisplay = new THREE.Group();
  accWristDisplay.position.set(0.048, -0.045, 0.048);
  accWristDisplay.rotation.set(0.2, 0.6, 0.45);
  const wdBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.056, 0.072, 0.022)), mats.secondary);
  accWristDisplay.add(wdBox);
  const wdScr = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.042, 0.054, 0.008)), mats.core);
  wdScr.position.z = 0.012;
  accWristDisplay.add(wdScr);
  leftWristMount.add(accWristDisplay);

  const accWristband = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.068, 0.014, 8, 20)),
    mats.core
  );
  accWristband.rotation.set(Math.PI / 2 - 0.15, 0.4, 0);
  accWristband.position.set(-0.035, -0.055, 0.01);
  rightWristMount.add(accWristband);

  const accWristCharm = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.024, 0)),
    mats.gold
  );
  accWristCharm.position.set(-0.088, -0.08, 0.025);
  rightWristMount.add(accWristCharm);

  const makeGloveOverlay = (side: 1 | -1) => {
    const cuffed = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.078, 0.022, 8, 18)),
      mats.glove
    );
    cuffed.rotation.set(Math.PI / 2, side * 0.55, 0);
    cuffed.position.set(-side * 0.01, 0.035, 0.0);

    const gauntlet = new THREE.Group();
    const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.076, 0.018, 8, 18)), mats.gold);
    ring.rotation.set(Math.PI / 2, side * 0.55, 0);
    ring.position.set(-side * 0.01, 0.035, 0.0);
    gauntlet.add(ring);
    const gem = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.022, 8, 8)), mats.core);
    gem.position.set(side * 0.045, 0.025, 0.045);
    gauntlet.add(gem);
    return { cuffed, gauntlet };
  };
  const glvL = makeGloveOverlay(1);
  const glvR = makeGloveOverlay(-1);
  leftHandMount.add(glvL.cuffed, glvL.gauntlet);
  rightHandMount.add(glvR.cuffed, glvR.gauntlet);

  // =========================================================================
  // 6. WAIST BELT ATTACHMENTS (LUNA-18 Leather Field Satchel & Blue Vial + Belt Charm)
  // =========================================================================
  const accUtilityPouches = new THREE.Group();
  // Leather hip satchel on character's right (-X)
  const satchel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.095, 0.115, 0.13)), mats.leather);
  satchel.position.set(-0.245, 0.035, 0.025);
  satchel.rotation.z = -0.12;
  satchel.castShadow = true;
  accUtilityPouches.add(satchel);
  const sFlap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.102, 0.042, 0.135)), mats.gold);
  sFlap.position.set(-0.248, 0.075, 0.025);
  accUtilityPouches.add(sFlap);
  // Glowing blue lantern/specimen canister on character's left (+X)
  const vialBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.115, 14)), mats.core);
  vialBody.position.set(0.24, 0.04, 0.025);
  accUtilityPouches.add(vialBody);
  const vCapT = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.046, 0.046, 0.024, 14)), mats.secondary);
  vCapT.position.set(0.24, 0.1, 0.025);
  accUtilityPouches.add(vCapT);
  const vCapB = vCapT.clone();
  vCapB.position.y = -0.02;
  accUtilityPouches.add(vCapB);
  waistMount.add(accUtilityPouches);

  const accBeltCharm = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.028, 0.009, 6, 16, Math.PI * 1.45)),
    mats.gold
  );
  accBeltCharm.position.set(0.095, 0.04, 0.195);
  accBeltCharm.rotation.z = -0.4;
  waistMount.add(accBeltCharm);

  // =========================================================================
  // 7. KNEE PAD ARMOUR OVERLAYS (scaled automatically by kneePadSize bone!)
  // =========================================================================
  const makeKneeOverlay = () => {
    const reinforced = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.125, 0.11, 0.048)),
      mats.knee
    );
    reinforced.position.set(0, 0, 0.032);

    const celestial = new THREE.Group();
    const hex = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.068, 0.028, 6)), mats.gold);
    hex.rotation.x = Math.PI / 2;
    hex.position.set(0, 0, 0.032);
    celestial.add(hex);
    const pip = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.024, 8, 8)), mats.core);
    pip.position.set(0, 0, 0.048);
    celestial.add(pip);

    const botanical = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.066, 12, 10)), mats.leaf);
    botanical.scale.set(1.05, 0.95, 0.45);
    botanical.position.set(0, 0, 0.032);
    return { reinforced, celestial, botanical };
  };
  const kneeL = makeKneeOverlay();
  const kneeR = makeKneeOverlay();
  leftKneeMount.add(kneeL.reinforced, kneeL.celestial, kneeL.botanical);
  rightKneeMount.add(kneeR.reinforced, kneeR.celestial, kneeR.botanical);

  // =========================================================================
  // 8. BOOT STYLE ACCENTS & BOOT CHARMS (scaled automatically by bootSize bone!)
  // =========================================================================
  const makeBootOverlay = (side: 1 | -1) => {
    const lunar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.092, 0.024, 8, 18)), mats.boot);
    lunar.rotation.x = Math.PI / 2;
    lunar.position.set(0, 0.042, -0.01);

    const celestial = new THREE.Group();
    const strap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.175, 0.026, 0.036)), mats.gold);
    strap.position.set(0, -0.02, 0.055);
    celestial.add(strap);
    const gem = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.02, 8, 8)), mats.core);
    gem.position.set(side * 0.088, -0.02, 0.02);
    celestial.add(gem);

    const botanical = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.09, 0.02, 8, 16)), mats.leather);
    botanical.rotation.x = Math.PI / 2;
    botanical.position.set(0, 0.038, -0.01);

    const charm = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.026, 0)), mats.gold);
    charm.position.set(side * 0.098, 0.018, 0.015);

    return { lunar, celestial, botanical, charm };
  };
  const bootL = makeBootOverlay(1);
  const bootR = makeBootOverlay(-1);
  leftBootMount.add(bootL.lunar, bootL.celestial, bootL.botanical, bootL.charm);
  rightBootMount.add(bootR.lunar, bootR.celestial, bootR.botanical, bootR.charm);

  // =========================================================================
  // 9. FLOATING SHOULDER COMPANION MINI-BOT (inspired by UI mockup & Phase 8!)
  // =========================================================================
  const companionOrb = new THREE.Group();
  companionOrb.position.set(-0.62, 0.36, 0.14);
  const cbShell = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.092, 18, 14)), mats.helmetShell);
  cbShell.castShadow = true;
  companionOrb.add(cbShell);
  const cbFace = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.058, 16)), mats.visorDark);
  cbFace.position.z = 0.082;
  companionOrb.add(cbFace);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.013, 8, 8)), mats.core);
    eye.position.set(s * 0.022, 0.008, 0.088);
    companionOrb.add(eye);
    const wing = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.034, 8, 8)), mats.gold);
    wing.scale.set(1.4, 0.55, 0.5);
    wing.position.set(s * 0.105, -0.005, -0.01);
    companionOrb.add(wing);
  }
  const ring1 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.132, 0.007, 6, 26)), mats.core);
  ring1.rotation.x = Math.PI * 0.42;
  companionOrb.add(ring1);
  const ring2 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.115, 0.006, 6, 24)), mats.gold);
  ring2.rotation.set(Math.PI * 0.3, 0.6, 0);
  companionOrb.add(ring2);
  companionAnchor.add(companionOrb);
  const companionRings = [ring1, ring2];

  const applyConfig = (
    cfg: AppearanceConfig,
    tintedAccent: THREE.Color,
    coreColor: THREE.Color
  ): void => {
    const hm: HelmetMode = cfg.helmetMode;
    clearDomeGroup.visible = hm === 'clear_dome';
    roundedExplorerGroup.visible = hm === 'rounded_explorer';
    reinforcedEvaGroup.visible = hm === 'reinforced_eva';
    fullVisorGroup.visible = hm === 'tinted_visor';
    haloRingGroup.visible = hm === 'halo_ring';

    mats.helmetGlass.opacity = THREE.MathUtils.clamp(cfg.sliders.domeOpacity, 0.08, 0.48);
    mats.trim.color.copy(tintedAccent);
    mats.core.color.copy(coreColor);
    mats.core.emissive.copy(coreColor);
    mats.core.emissiveIntensity = THREE.MathUtils.clamp(cfg.sliders.coreGlowIntensity * 1.15, 0.25, 2.4);

    // Helmet ring thickness multiplier scales non-original arcs subtly
    const trimW = THREE.MathUtils.clamp(cfg.sliders.helmetTrimWidth, 0.75, 1.35);
    domeRim.scale.set(1, 1, trimW);
    reBezel.scale.set(1, 1, trimW);
    fvRim.scale.set(1, 1, trimW);

    const hasHelmet = hm !== 'none';
    antSingle.visible = hasHelmet && cfg.antennaStyle === 'single';
    antDual.visible = hasHelmet && cfg.antennaStyle === 'dual';
    antDish.visible = hasHelmet && cfg.antennaStyle === 'dish';
    accHelmetLights.visible = hasHelmet && cfg.accessories.helmetLights;
    accConstellationCap.visible = hasHelmet && cfg.accessories.constellationCap;
    accVisorFrame.visible = hasHelmet && cfg.accessories.visorFrame;
    accRingBlossom.visible = hasHelmet && cfg.accessories.flowerSprig;

    // Backpack visibility + active style + independent X/Y/Z dimensions!
    backpackMount.visible = cfg.showBackpack;
    (Object.keys(packGroups) as BackpackStyle[]).forEach((k) => {
      packGroups[k].visible = cfg.backpackStyle === k;
    });
    packInner.scale.set(
      cfg.dimensions.backpackWidth,
      cfg.dimensions.backpackHeight,
      cfg.dimensions.backpackDepth
    );
    accSatArm.visible = cfg.showBackpack && cfg.accessories.satelliteArm;
    packCharmPivot.visible = cfg.showBackpack && cfg.accessories.packCharm;
    accPackFlower.visible = cfg.showBackpack && cfg.accessories.packFlower;

    // Chest & Collar
    accMoonPin.visible = cfg.accessories.moonPin;
    accEmbroideredFlower.visible = cfg.accessories.embroideredFlower;
    accNameplate.visible = cfg.accessories.nameplate;
    accCollar.visible = cfg.accessories.decorativeCollar;
    accScarf.visible = cfg.accessories.scarf;

    // Shoulder armour & size
    const sa: ShoulderArmorStyle = cfg.shoulderArmorStyle;
    shArmorL.explorer.visible = shArmorR.explorer.visible = sa === 'explorer_pads';
    shArmorL.celestial.visible = shArmorR.celestial.visible = sa === 'celestial_fins';
    shArmorL.botanical.visible = shArmorR.botanical.visible = sa === 'botanical_leaf';
    leftShoulderMount.scale.setScalar(cfg.dimensions.shoulderSize);
    rightShoulderMount.scale.setScalar(cfg.dimensions.shoulderSize);

    accMissionPatch.visible = cfg.accessories.missionPatch;
    accShoulderEmblem.visible = cfg.accessories.shoulderEmblem;

    // Wrist & Gloves
    accWristDisplay.visible = cfg.accessories.wristDisplay;
    accWristband.visible = cfg.accessories.wristband;
    accWristCharm.visible = cfg.accessories.wristCharm;
    const gs: GloveStyle = cfg.gloveStyle;
    glvL.cuffed.visible = glvR.cuffed.visible = gs === 'cuffed_eva';
    glvL.gauntlet.visible = glvR.gauntlet.visible = gs === 'starlight_gauntlet';

    // Waist
    accUtilityPouches.visible = cfg.accessories.utilityPouches;
    accBeltCharm.visible = cfg.accessories.beltCharm;

    // Knee pads
    const ks: KneePadStyle = cfg.kneePadStyle;
    kneeL.reinforced.visible = kneeR.reinforced.visible = ks === 'reinforced';
    kneeL.celestial.visible = kneeR.celestial.visible = ks === 'celestial';
    kneeL.botanical.visible = kneeR.botanical.visible = ks === 'botanical';

    // Boots
    const bs: BootStyle = cfg.bootStyle;
    bootL.lunar.visible = bootR.lunar.visible = bs === 'lunar_padded';
    bootL.celestial.visible = bootR.celestial.visible = bs === 'celestial_trim';
    bootL.botanical.visible = bootR.botanical.visible = bs === 'botanical_lace';
    bootL.charm.visible = bootR.charm.visible = cfg.accessories.bootCharm;

    // Companion mini-bot
    companionAnchor.visible = cfg.accessories.shoulderCompanion;
  };

  const updateDynamic = (
    elapsed: number,
    speedNorm: number,
    angularVel: number,
    swayX: number,
    swayZ: number
  ): void => {
    if (accScarf.visible) {
      scarfTail.rotation.x = 0.08 + speedNorm * 0.42 + Math.sin(elapsed * 2.8) * (0.06 + speedNorm * 0.14);
      scarfTail.rotation.z = swayZ * 0.9 - angularVel * 0.08;
    }
    if (packCharmPivot.visible) {
      packCharmPivot.rotation.x = swayX * 1.15 + speedNorm * 0.25 + Math.sin(elapsed * 3.1) * 0.05;
      packCharmPivot.rotation.z = swayZ * 1.25 - angularVel * 0.12;
    }
    if (companionAnchor.visible) {
      companionOrb.position.set(
        -0.64 + Math.cos(elapsed * 1.15) * 0.045,
        0.34 + Math.sin(elapsed * 2.1) * 0.055,
        0.12 + Math.sin(elapsed * 1.45) * 0.04 - speedNorm * 0.08
      );
      companionOrb.rotation.y = Math.sin(elapsed * 0.9) * 0.22;
      companionOrb.rotation.z = Math.cos(elapsed * 1.6) * 0.06;
      ring1.rotation.z = elapsed * 1.3;
      ring2.rotation.y = -elapsed * 1.7;
    }
  };

  return {
    helmetMount,
    backpackMount,
    chestMount,
    neckMount,
    waistMount,
    leftShoulderMount,
    rightShoulderMount,
    leftArmMount,
    rightArmMount,
    leftWristMount,
    rightWristMount,
    leftHandMount,
    rightHandMount,
    leftKneeMount,
    rightKneeMount,
    leftBootMount,
    rightBootMount,
    companionAnchor,
    scarfTail,
    packCharmPivot,
    companionOrb,
    companionRings,
    applyConfig,
    updateDynamic,
  };
}
