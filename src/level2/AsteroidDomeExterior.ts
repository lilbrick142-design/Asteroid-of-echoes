import * as THREE from 'three';
import { disposeObject3DTree } from '../experiences/utils/proceduralShapes';
import {
  AIRLOCK_CENTER_Z,
  AIRLOCK_TRIGGER_POS,
  DOME_CENTER_X,
  DOME_CENTER_Z,
  DOME_EXTERIOR_RADIUS,
  HAVEN_BASE_Y,
  HAVEN_CENTER_X,
  HAVEN_CENTER_Z,
  HAVEN_WALK_RADIUS,
  OBS_BAY_CENTER_X,
  OBS_BAY_CENTER_Z,
  OBS_BAY_RADIUS,
  PATHWAY_END_Z,
  pushOutOrientedBox,
} from './layout';
import { InteriorCollider, OrientedBoxCollider2D } from './types';

const OBS_EXTERIOR_RADIUS = OBS_BAY_RADIUS + 0.65;

function createHullPanelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#252b36';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle composite plate seams & micro-rivets
  ctx.strokeStyle = 'rgba(14, 17, 23, 0.72)';
  ctx.lineWidth = 3;
  for (let y = 0; y <= 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  for (let x = 0; x <= 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(182, 168, 146, 0.25)';
  for (let y = 16; y < 512; y += 128) {
    for (let x = 16; x < 512; x += 128) {
      ctx.fillRect(x, y, 3, 3);
      ctx.fillRect(x + 96, y, 3, 3);
      ctx.fillRect(x, y + 96, 3, 3);
      ctx.fillRect(x + 96, y + 96, 3, 3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAirlockPlaqueTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#181c24';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#c49b66';
  ctx.lineWidth = 5;
  ctx.strokeRect(10, 10, 492, 140);

  ctx.fillStyle = '#e7dcc8';
  ctx.font = '600 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('OBSERVATION DOME · 02', 256, 74);
  ctx.fillStyle = '#c49b66';
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.fillText('THE MEMORY DECK · AIRLOCK A', 256, 114);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,232,195,0.45)');
  g.addColorStop(1, 'rgba(255,232,195,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function createProceduralRegolithTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#333142';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const x = ((i * 73) % 256);
    const y = ((i * 137) % 256);
    const r = 1 + (i % 4);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(82, 78, 102, 0.25)' : 'rgba(20, 18, 28, 0.28)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Permanent architectural Asteroid Observation Dome exterior anchored on Asteroid 2.
 * Replaces the former greenhouse exterior while keeping the exact Asteroid 2 plateau,
 * CelestialPathway landing, and airlock axis intact.
 */
export class AsteroidDomeExterior {
  public readonly rootGroup = new THREE.Group();
  public readonly interiorVisibilityGroup = new THREE.Group();

  private readonly rockTex: THREE.Texture;
  private readonly ownsRockTex: boolean;
  private readonly hullTex: THREE.CanvasTexture;
  private readonly plaqueTex: THREE.CanvasTexture;
  private readonly dustTex: THREE.CanvasTexture;
  private readonly walkableMeshes: THREE.Object3D[] = [];
  private readonly airlockLeftDoor: THREE.Mesh;
  private readonly airlockRightDoor: THREE.Mesh;
  private readonly airlockBeaconMat: THREE.MeshStandardMaterial;
  private readonly commsBeaconMat: THREE.MeshBasicMaterial;
  private readonly commsDishGroup = new THREE.Group();
  private readonly windowGlowLight: THREE.PointLight;
  private readonly dustPoints: THREE.Points;
  private readonly dustBasePos: Float32Array;

  private readonly circleColliders: InteriorCollider[] = [];
  private readonly boxColliders: OrientedBoxCollider2D[] = [];

  private doorOpenProgress = 0;
  private targetDoorOpen = false;

  constructor(providedRockTex?: THREE.Texture) {
    this.rootGroup.name = 'Asteroid2_MemoryDeckExterior';
    this.ownsRockTex = !providedRockTex;
    this.rockTex = providedRockTex ?? createProceduralRegolithTexture();
    this.hullTex = createHullPanelTexture();
    this.plaqueTex = createAirlockPlaqueTexture();
    this.dustTex = createSoftGlowTexture();

    const asteroidRockMat = new THREE.MeshStandardMaterial({
      map: this.rockTex,
      color: 0x3b384a,
      roughness: 0.94,
      metalness: 0.06,
    });
    const foundationConcreteMat = new THREE.MeshStandardMaterial({
      color: 0x3a3f4a,
      roughness: 0.88,
      metalness: 0.14,
    });
    const domeCladdingMat = new THREE.MeshStandardMaterial({
      map: this.hullTex,
      color: 0x363e4d,
      roughness: 0.56,
      metalness: 0.52,
    });
    const ribSteelMat = new THREE.MeshStandardMaterial({
      color: 0x566070,
      roughness: 0.38,
      metalness: 0.72,
    });
    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x1c212b,
      roughness: 0.45,
      metalness: 0.68,
    });
    const brassAccentMat = new THREE.MeshStandardMaterial({
      color: 0xb9925a,
      roughness: 0.36,
      metalness: 0.76,
    });
    const paverMat = new THREE.MeshStandardMaterial({
      color: 0x454957,
      roughness: 0.82,
      metalness: 0.18,
    });

    // 1. Asteroid 2 Rocky Plateau & Underside Mass (exact preserved coordinates)
    const plateauGeo = new THREE.CylinderGeometry(31.5, 25.0, 7.6, 56, 3);
    const pPos = plateauGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pPos.count; i++) {
      const px = pPos.getX(i);
      const py = pPos.getY(i);
      const pz = pPos.getZ(i);
      const r = Math.hypot(px, pz);
      const ang = Math.atan2(pz, px);
      if (py > 3.4) {
        const edgeFade = THREE.MathUtils.smoothstep(r, 14.5, 31.5);
        const h =
          Math.sin(px * 0.21 + pz * 0.16) * 0.42 * edgeFade +
          Math.cos(ang * 5) * 0.25 * edgeFade;
        pPos.setY(i, py + h);
      } else {
        const ridge = Math.sin(ang * 7 + py * 0.4) * 1.45 + Math.cos(px * 0.26) * 0.8;
        pPos.setX(i, px * (1 + ridge * 0.03));
        pPos.setZ(i, pz * (1 + ridge * 0.03));
      }
    }
    plateauGeo.computeVertexNormals();
    const plateau = new THREE.Mesh(plateauGeo, asteroidRockMat);
    plateau.position.set(HAVEN_CENTER_X, HAVEN_BASE_Y - 3.8, HAVEN_CENTER_Z);
    plateau.receiveShadow = true;
    this.rootGroup.add(plateau);
    this.walkableMeshes.push(plateau);

    const underRock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(22.5, 1),
      asteroidRockMat
    );
    underRock.scale.set(1.22, 0.56, 1.18);
    underRock.position.set(HAVEN_CENTER_X, HAVEN_BASE_Y - 8.6, HAVEN_CENTER_Z);
    this.rootGroup.add(underRock);

    // 2. Pathway-to-Airlock Paver Slabs
    for (let z = PATHWAY_END_Z - 1.6; z >= -76.4; z -= 1.8) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 1.35), paverMat);
      slab.position.set(0, HAVEN_BASE_Y + 0.04, z);
      slab.receiveShadow = true;
      this.rootGroup.add(slab);
      this.walkableMeshes.push(slab);

      [-1.48, 1.48].forEach((bx) => {
        const marker = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.05, 0.36),
          new THREE.MeshBasicMaterial({ color: 0xe6b578 })
        );
        marker.position.set(bx, HAVEN_BASE_Y + 0.12, z);
        this.rootGroup.add(marker);
      });
    }

    // 3. Permanent Architectural Dome Foundation & Anchor Buttresses
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(DOME_EXTERIOR_RADIUS + 0.9, DOME_EXTERIOR_RADIUS + 1.5, 0.72, 48),
      foundationConcreteMat
    );
    plinth.position.set(DOME_CENTER_X, HAVEN_BASE_Y + 0.24, DOME_CENTER_Z);
    plinth.receiveShadow = true;
    this.rootGroup.add(plinth);

    const collarRing = new THREE.Mesh(
      new THREE.TorusGeometry(DOME_EXTERIOR_RADIUS + 0.12, 0.24, 12, 56),
      ribSteelMat
    );
    collarRing.rotation.x = Math.PI / 2;
    collarRing.position.set(DOME_CENTER_X, HAVEN_BASE_Y + 0.62, DOME_CENTER_Z);
    this.rootGroup.add(collarRing);

    // Opaque Permanent Insulated Dome Shell (cut away cleanly in front of airlock & north bay)
    const domeShellGeo = new THREE.SphereGeometry(
      DOME_EXTERIOR_RADIUS,
      48,
      24,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.5
    );
    const domeShell = new THREE.Mesh(domeShellGeo, domeCladdingMat);
    domeShell.scale.set(1, 0.68, 1);
    domeShell.position.set(DOME_CENTER_X, HAVEN_BASE_Y + 0.45, DOME_CENTER_Z);
    domeShell.castShadow = true;
    domeShell.receiveShadow = true;
    this.rootGroup.add(domeShell);

    // 12 Heavy Radial Structural Ribs + Concrete Anchor Footings embedded into asteroid rock
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      // Leave clean clearance around south airlock (angle ~ PI/2) and north observation bay (-PI/2)
      const sinA = Math.sin(angle);
      const cosA = Math.cos(angle);
      if (Math.abs(cosA) < 0.28 && sinA > 0.8) continue;

      const ribGroup = new THREE.Group();
      ribGroup.position.set(DOME_CENTER_X, HAVEN_BASE_Y + 0.45, DOME_CENTER_Z);
      ribGroup.rotation.y = -angle;

      const ribArch = new THREE.Mesh(
        new THREE.TorusGeometry(DOME_EXTERIOR_RADIUS + 0.14, 0.18, 8, 28, Math.PI * 0.44),
        ribSteelMat
      );
      ribArch.scale.set(1, 0.69, 1);
      ribGroup.add(ribArch);

      // Anchor footing bolted directly into the asteroid rock outside the plinth
      const footX = DOME_CENTER_X + cosA * (DOME_EXTERIOR_RADIUS + 1.05);
      const footZ = DOME_CENTER_Z + sinA * (DOME_EXTERIOR_RADIUS + 1.05);
      const footing = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 1.35, 1.35),
        foundationConcreteMat
      );
      footing.position.set(footX, HAVEN_BASE_Y + 0.48, footZ);
      footing.rotation.y = -angle + Math.PI * 0.5;
      footing.castShadow = true;
      this.rootGroup.add(footing);

      const brace = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 1.55, 0.44),
        brassAccentMat
      );
      brace.position.set(
        DOME_CENTER_X + cosA * (DOME_EXTERIOR_RADIUS + 0.42),
        HAVEN_BASE_Y + 1.12,
        DOME_CENTER_Z + sinA * (DOME_EXTERIOR_RADIUS + 0.42)
      );
      brace.rotation.y = -angle + Math.PI * 0.5;
      brace.rotation.x = 0.42;
      this.rootGroup.add(brace);

      this.rootGroup.add(ribGroup);
    }

    // Upper Dome Crown Cap & Subtle Warm Lantern Vent Ring
    const crownCap = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 3.3, 0.7, 24),
      darkTrimMat
    );
    crownCap.position.set(DOME_CENTER_X, HAVEN_BASE_Y + 8.65, DOME_CENTER_Z);
    this.rootGroup.add(crownCap);

    const crownTrim = new THREE.Mesh(
      new THREE.TorusGeometry(2.9, 0.09, 8, 32),
      brassAccentMat
    );
    crownTrim.rotation.x = Math.PI / 2;
    crownTrim.position.set(DOME_CENTER_X, HAVEN_BASE_Y + 8.38, DOME_CENTER_Z);
    this.rootGroup.add(crownTrim);

    // 4. North Panoramic Observation Bay Exterior Shell (matches interior Area D window)
    const obsPlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(OBS_EXTERIOR_RADIUS + 0.6, OBS_EXTERIOR_RADIUS + 1.0, 0.72, 32),
      foundationConcreteMat
    );
    obsPlinth.position.set(OBS_BAY_CENTER_X, HAVEN_BASE_Y + 0.24, OBS_BAY_CENTER_Z);
    this.rootGroup.add(obsPlinth);

    const obsLowerWall = new THREE.Mesh(
      new THREE.CylinderGeometry(
        OBS_EXTERIOR_RADIUS,
        OBS_EXTERIOR_RADIUS + 0.15,
        1.15,
        32,
        1,
        true,
        Math.PI * 0.5,
        Math.PI
      ),
      domeCladdingMat
    );
    obsLowerWall.position.set(OBS_BAY_CENTER_X, HAVEN_BASE_Y + 0.65, OBS_BAY_CENTER_Z);
    this.rootGroup.add(obsLowerWall);

    // Armored Panoramic Glass + Deep Beveled Mullions on North Arc
    const extWindowMat = new THREE.MeshPhysicalMaterial({
      color: 0x20354f,
      emissive: 0x2c425f,
      emissiveIntensity: 0.45,
      roughness: 0.15,
      metalness: 0.1,
      transmission: 0.45,
      transparent: true,
      opacity: 0.75,
    });
    const extGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(
        OBS_EXTERIOR_RADIUS - 0.14,
        OBS_EXTERIOR_RADIUS - 0.14,
        3.25,
        28,
        1,
        true,
        Math.PI * 0.56,
        Math.PI * 0.88
      ),
      extWindowMat
    );
    extGlass.position.set(OBS_BAY_CENTER_X, HAVEN_BASE_Y + 2.75, OBS_BAY_CENTER_Z);
    this.rootGroup.add(extGlass);

    // Observation eyebrow roof hood
    const obsRoof = new THREE.Mesh(
      new THREE.SphereGeometry(
        OBS_EXTERIOR_RADIUS + 0.1,
        32,
        16,
        0,
        Math.PI * 2,
        0,
        Math.PI * 0.38
      ),
      domeCladdingMat
    );
    obsRoof.scale.set(1, 0.55, 1);
    obsRoof.position.set(OBS_BAY_CENTER_X, HAVEN_BASE_Y + 4.05, OBS_BAY_CENTER_Z);
    this.rootGroup.add(obsRoof);

    const obsBrowRing = new THREE.Mesh(
      new THREE.TorusGeometry(OBS_EXTERIOR_RADIUS + 0.15, 0.16, 10, 32, Math.PI),
      ribSteelMat
    );
    obsBrowRing.rotation.x = Math.PI / 2;
    obsBrowRing.position.set(OBS_BAY_CENTER_X, HAVEN_BASE_Y + 4.35, OBS_BAY_CENTER_Z);
    this.rootGroup.add(obsBrowRing);

    for (let m = 0; m < 6; m++) {
      const ma = Math.PI * (0.58 + (m / 5) * 0.84);
      const mx = OBS_BAY_CENTER_X + Math.cos(ma - Math.PI * 0.5) * OBS_EXTERIOR_RADIUS;
      const mz = OBS_BAY_CENTER_Z - Math.sin(ma - Math.PI * 0.5) * OBS_EXTERIOR_RADIUS;
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.6, 0.28), ribSteelMat);
      mullion.position.set(mx, HAVEN_BASE_Y + 2.6, mz);
      mullion.rotation.y = ma - Math.PI * 0.5;
      this.rootGroup.add(mullion);
    }

    this.windowGlowLight = new THREE.PointLight(0xffbe7a, 2.2, 16, 1.5);
    this.windowGlowLight.position.set(OBS_BAY_CENTER_X, HAVEN_BASE_Y + 2.5, OBS_BAY_CENTER_Z - 6.8);
    this.rootGroup.add(this.windowGlowLight);

    // 5. South Airlock Vestibule & Octagonal Blast Doors (anchored into main dome south wall)
    const airlockGroup = new THREE.Group();
    airlockGroup.position.set(0, HAVEN_BASE_Y, AIRLOCK_CENTER_Z);

    const floorPad = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.22, 5.2), foundationConcreteMat);
    floorPad.position.set(0, 0.08, 0);
    floorPad.receiveShadow = true;
    airlockGroup.add(floorPad);

    // Thick left/right vestibule walls & chamfered roof bulkhead
    [-1.48, 1.48].forEach((wx) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.46, 3.25, 4.9), domeCladdingMat);
      wall.position.set(wx, 1.65, 0);
      wall.castShadow = true;
      airlockGroup.add(wall);
    });
    const roofBulkhead = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.45, 5.0), ribSteelMat);
    roofBulkhead.position.set(0, 3.35, 0);
    airlockGroup.add(roofBulkhead);

    // Front portal header + chamfered octagonal lintels
    const portalHeader = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.65, 0.58), darkTrimMat);
    portalHeader.position.set(0, 3.12, 1.74);
    airlockGroup.add(portalHeader);

    [-1.12, 1.12].forEach((cx) => {
      const chamfer = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.85, 0.55), ribSteelMat);
      chamfer.position.set(cx, 2.68, 1.72);
      chamfer.rotation.z = cx < 0 ? -0.68 : 0.68;
      airlockGroup.add(chamfer);
    });

    // Plaque
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 0.66),
      new THREE.MeshBasicMaterial({ map: this.plaqueTex })
    );
    plaque.position.set(0, 3.12, 2.04);
    airlockGroup.add(plaque);

    this.airlockBeaconMat = new THREE.MeshStandardMaterial({
      color: 0xf0ad66,
      emissive: 0xf0ad66,
      emissiveIntensity: 1.4,
      roughness: 0.3,
    });
    [-1.42, 1.42].forEach((lx) => {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.14), this.airlockBeaconMat);
      lamp.position.set(lx, 2.05, 2.02);
      airlockGroup.add(lamp);
    });

    // Sliding Armored Blast Doors (front face around z = -77.52)
    const doorGeo = new THREE.BoxGeometry(1.24, 2.65, 0.24);
    this.airlockLeftDoor = new THREE.Mesh(doorGeo, ribSteelMat);
    this.airlockLeftDoor.position.set(-0.62, 1.38, 1.66);
    this.airlockRightDoor = new THREE.Mesh(doorGeo, ribSteelMat);
    this.airlockRightDoor.position.set(0.62, 1.38, 1.66);
    airlockGroup.add(this.airlockLeftDoor, this.airlockRightDoor);

    const doorLight = new THREE.PointLight(0xffc382, 2.0, 9.5, 1.6);
    doorLight.position.set(0, 2.8, 2.45);
    airlockGroup.add(doorLight);

    this.rootGroup.add(airlockGroup);

    // Colliders for airlock walls
    this.boxColliders.push(
      { id: 'airlock_wall_l', cx: -1.48, cz: AIRLOCK_CENTER_Z, halfW: 0.26, halfD: 2.5, yaw: 0 },
      { id: 'airlock_wall_r', cx: 1.48, cz: AIRLOCK_CENTER_Z, halfW: 0.26, halfD: 2.5, yaw: 0 }
    );

    // 6. Exterior Deep-Space Comms Dish & Thermal Radiators (East & West flanks of asteroid)
    this.commsDishGroup.position.set(13.8, HAVEN_BASE_Y + 0.15, HAVEN_CENTER_Z - 4.2);
    const dishBase = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.35, 1.2, 12), foundationConcreteMat);
    dishBase.position.y = 0.6;
    const dishMast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 2.4, 10), ribSteelMat);
    dishMast.position.y = 2.0;
    const dishCup = new THREE.Mesh(
      new THREE.SphereGeometry(1.75, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.36),
      domeCladdingMat
    );
    dishCup.position.set(0, 3.2, 0);
    dishCup.rotation.set(0.75, 0, -0.35);
    this.commsBeaconMat = new THREE.MeshBasicMaterial({ color: 0xe6a85c });
    const beaconBulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), this.commsBeaconMat);
    beaconBulb.position.set(0.1, 3.9, 0.85);
    this.commsDishGroup.add(dishBase, dishMast, dishCup, beaconBulb);
    this.rootGroup.add(this.commsDishGroup);
    this.circleColliders.push({ id: 'comms_dish', x: 13.8, z: HAVEN_CENTER_Z - 4.2, radius: 1.5 });

    // West thermal radiator fin bank + exterior utility tanks
    const radGroup = new THREE.Group();
    radGroup.position.set(-14.2, HAVEN_BASE_Y, HAVEN_CENTER_Z + 1.5);
    radGroup.rotation.y = 0.4;
    const radFrame = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.9, 3.4), foundationConcreteMat);
    radFrame.position.y = 0.95;
    radGroup.add(radFrame);
    for (let f = -1.3; f <= 1.3; f += 0.52) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.65, 0.08), ribSteelMat);
      fin.position.set(0, 1.05, f);
      radGroup.add(fin);
    }
    this.rootGroup.add(radGroup);
    this.boxColliders.push({
      id: 'west_radiator',
      cx: -14.2,
      cz: HAVEN_CENTER_Z + 1.5,
      halfW: 0.9,
      halfD: 1.8,
      yaw: 0.4,
    });

    // 7. Perimeter Asteroid Boulders (crater rim character)
    const boulderDefs = [
      { x: -19.5, z: -76.5, r: 1.75 },
      { x: 18.8, z: -77.2, r: 1.55 },
      { x: -23.0, z: -92.0, r: 2.2 },
      { x: 22.5, z: -94.0, r: 2.0 },
      { x: -16.5, z: -110.5, r: 1.9 },
      { x: 17.0, z: -111.0, r: 2.1 },
      { x: 0.0, z: -117.5, r: 2.4 },
    ];
    boulderDefs.forEach((b, idx) => {
      const geo = new THREE.DodecahedronGeometry(b.r, 1);
      const mesh = new THREE.Mesh(geo, asteroidRockMat);
      mesh.scale.set(1.12, 0.72, 0.96);
      mesh.position.set(b.x, HAVEN_BASE_Y + b.r * 0.25, b.z);
      mesh.rotation.set(idx * 0.4, idx * 1.1, idx * 0.25);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.rootGroup.add(mesh);
      this.circleColliders.push({ id: `boulder_${idx}`, x: b.x, z: b.z, radius: b.r * 0.9 });
    });

    // 8. Subtle drifting regolith / starlight motes
    const dustCount = 72;
    this.dustBasePos = new Float32Array(dustCount * 3);
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const rad = 14 + Math.random() * 14;
      const x = Math.cos(a) * rad;
      const y = HAVEN_BASE_Y + 0.7 + Math.random() * 4.5;
      const z = HAVEN_CENTER_Z + Math.sin(a) * rad;
      this.dustBasePos[i * 3] = x;
      this.dustBasePos[i * 3 + 1] = y;
      this.dustBasePos[i * 3 + 2] = z;
      dustPos[i * 3] = x;
      dustPos[i * 3 + 1] = y;
      dustPos[i * 3 + 2] = z;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      size: 0.24,
      map: this.dustTex,
      color: 0xd9c6a3,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dustPoints = new THREE.Points(dustGeo, dustMat);
    this.rootGroup.add(this.dustPoints);
  }

  public getTerrainHeightAt(x: number, z: number): number | null {
    const d = Math.hypot(x - HAVEN_CENTER_X, z - HAVEN_CENTER_Z);
    if (d <= HAVEN_WALK_RADIUS + 0.5) {
      if (Math.hypot(x - DOME_CENTER_X, z - DOME_CENTER_Z) < DOME_EXTERIOR_RADIUS + 2.0) {
        return HAVEN_BASE_Y + 0.04;
      }
      const edgeFade = THREE.MathUtils.smoothstep(d, 14.5, 31.5);
      const ang = Math.atan2(z - HAVEN_CENTER_Z, x - HAVEN_CENTER_X);
      const h =
        Math.sin(x * 0.21 + z * 0.16) * 0.42 * edgeFade +
        Math.cos(ang * 5) * 0.25 * edgeFade;
      return HAVEN_BASE_Y + h;
    }
    return null;
  }

  public resolveExteriorCollision(pos: THREE.Vector3, allowEnterMainAirlock = false) {
    const PLAYER_R = 0.56;
    const dzCenter = pos.z - HAVEN_CENTER_Z;
    const dCenter = Math.hypot(pos.x, dzCenter);
    const onPathEntrance = Math.abs(pos.x) <= 2.75 && pos.z > -66 && pos.z <= -58;

    if (!onPathEntrance && dCenter > HAVEN_WALK_RADIUS - 0.7) {
      const a = Math.atan2(dzCenter, pos.x);
      pos.x = Math.cos(a) * (HAVEN_WALK_RADIUS - 0.7);
      pos.z = HAVEN_CENTER_Z + Math.sin(a) * (HAVEN_WALK_RADIUS - 0.7);
    }

    const doorOpenAndAllowed = this.isDoorMostlyOpen() || allowEnterMainAirlock;
    if (!doorOpenAndAllowed && Math.abs(pos.x) < 1.5) {
      if (pos.z < -76.85 && pos.z > -78.35) {
        pos.z = -76.85;
      }
    }

    for (let i = 0; i < this.boxColliders.length; i++) {
      pushOutOrientedBox(pos, this.boxColliders[i], PLAYER_R);
    }

    const inAirlockCorridor =
      Math.abs(pos.x) < 1.18 && pos.z > -82.0 && pos.z < -76.8 && doorOpenAndAllowed;

    if (!inAirlockCorridor) {
      const dDome = Math.hypot(pos.x - DOME_CENTER_X, pos.z - DOME_CENTER_Z);
      const domeBlockR = DOME_EXTERIOR_RADIUS + 0.55 + PLAYER_R;
      if (dDome < domeBlockR && dDome > 0.0001) {
        const scale = domeBlockR / dDome;
        pos.x = DOME_CENTER_X + (pos.x - DOME_CENTER_X) * scale;
        pos.z = DOME_CENTER_Z + (pos.z - DOME_CENTER_Z) * scale;
      }
    }

    const dObs = Math.hypot(pos.x - OBS_BAY_CENTER_X, pos.z - OBS_BAY_CENTER_Z);
    const obsBlockR = OBS_EXTERIOR_RADIUS + 0.45 + PLAYER_R;
    if (dObs < obsBlockR && dObs > 0.0001) {
      const scale = obsBlockR / dObs;
      pos.x = OBS_BAY_CENTER_X + (pos.x - OBS_BAY_CENTER_X) * scale;
      pos.z = OBS_BAY_CENTER_Z + (pos.z - OBS_BAY_CENTER_Z) * scale;
    }

    for (let i = 0; i < this.circleColliders.length; i++) {
      const c = this.circleColliders[i];
      const dx = pos.x - c.x;
      const dzc = pos.z - c.z;
      const dist = Math.hypot(dx, dzc);
      const minR = c.radius + PLAYER_R;
      if (dist < minR && dist > 0.0001) {
        const push = (minR - dist) / dist;
        pos.x += dx * push;
        pos.z += dzc * push;
      }
    }
  }

  public isNearExteriorAirlock(pos: THREE.Vector3): boolean {
    return (
      Math.hypot(pos.x - AIRLOCK_TRIGGER_POS.x, pos.z - AIRLOCK_TRIGGER_POS.z) < 3.5
    );
  }

  public setDoorOpen(open: boolean) {
    this.targetDoorOpen = open;
  }

  public isDoorMostlyOpen(): boolean {
    return this.doorOpenProgress > 0.72;
  }

  public update(delta: number, elapsed: number) {
    if (!this.rootGroup.visible) return;
    this.doorOpenProgress = THREE.MathUtils.damp(
      this.doorOpenProgress,
      this.targetDoorOpen ? 1 : 0,
      5.5,
      delta
    );
    const slideOffset = this.doorOpenProgress * 1.12;
    this.airlockLeftDoor.position.x = -0.62 - slideOffset;
    this.airlockRightDoor.position.x = 0.62 + slideOffset;
    this.airlockBeaconMat.emissive.setHex(this.targetDoorOpen ? 0x67d8b5 : 0xf0ad66);
    this.commsBeaconMat.color.setHex(Math.sin(elapsed * 2.4) > 0.35 ? 0xe6a85c : 0x455a75);
    this.commsDishGroup.rotation.y = Math.sin(elapsed * 0.14) * 0.18;
    this.windowGlowLight.intensity = 2.1 + Math.sin(elapsed * 1.1) * 0.14;

    const arr = this.dustPoints.geometry.attributes.position.array as Float32Array;
    for (let i = 0; i < arr.length / 3; i++) {
      arr[i * 3] = this.dustBasePos[i * 3] + Math.sin(elapsed * 0.3 + i) * 0.55;
      arr[i * 3 + 1] = this.dustBasePos[i * 3 + 1] + Math.cos(elapsed * 0.4 + i * 0.7) * 0.16;
    }
    this.dustPoints.geometry.attributes.position.needsUpdate = true;
  }

  public getWalkableMeshes(): THREE.Object3D[] {
    return this.walkableMeshes;
  }

  public dispose() {
    if (this.ownsRockTex) {
      this.rockTex.dispose();
    }
    this.hullTex.dispose();
    this.plaqueTex.dispose();
    this.dustTex.dispose();
    disposeObject3DTree(this.rootGroup);
  }
}
