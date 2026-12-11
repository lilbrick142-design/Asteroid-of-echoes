import * as THREE from 'three';
import { disposeObject3DTree } from '../experiences/utils/proceduralShapes';
import { mountFurnitureModel } from './FurnitureLoader';
import { GalaxyWindowView } from './GalaxyWindowView';
import { InteractiveDeskProps, InteractiveTargetInfo } from './InteractiveDeskProps';
import {
  CeilingLightPlacement,
  mountInstancedCeilingLights,
  mountLevel2Asset,
} from './Level2AssetLoader';
import {
  ARCHIVE_CALENDAR_WORLD_POS,
  ARCHIVE_CASSETTE_WORLD_POS,
  ARCHIVE_KEEPSAKE_WORLD_POS,
  ARCHIVE_PHOTO_WORLD_POS,
  ARCHIVE_SHELF_COLLIDER,
  ARCHIVE_SHELF_POS,
  ARCHIVE_SHELF_YAW,
  CENTRAL_TABLE_COLLIDER,
  CONTROL_CENTER_POS,
  CONTROL_CONSOLE_SE_POS,
  CONTROL_CONSOLE_SW_POS,
  DOME_CENTER_X,
  DOME_CENTER_Z,
  DOME_MAIN_RADIUS,
  ENERGY_CORE_POS,
  ENGINEERING_BENCH_COLLIDER,
  ENGINEERING_BENCH_POS,
  ENGINEERING_BENCH_YAW,
  INTERIOR_AIRLOCK_EXIT_POS,
  INTERIOR_FLOOR_Y,
  LOUNGE_COFFEE_TABLE_POS,
  LOUNGE_SOFA_COLLIDER,
  LOUNGE_SOFA_POS,
  LOUNGE_SOFA_YAW,
  LOUNGE_TABLE_COLLIDER,
  MAGNETIC_BOARD_WORLD_POS,
  OBS_BAY_CENTER_X,
  OBS_BAY_CENTER_Z,
  OBS_BAY_RADIUS,
  RESTING_BUNK_COLLIDER,
  RESTING_BUNK_POS,
  RESTING_BUNK_YAW,
  STUDY_CASSETTE_WORLD_POS,
  STUDY_DESK_COLLIDER,
  STUDY_DESK_POS,
  STUDY_DESK_YAW,
  STUDY_DIARY_WORLD_POS,
  STUDY_LAMP_WORLD_POS,
  STUDY_LETTER_WORLD_POS,
  STUDY_PHOTO_WORLD_POS,
  SW_TELEMETRY_COLLIDER,
  SW_TELEMETRY_POS,
  SW_TELEMETRY_YAW,
  WINDOW_STAND_POS,
} from './layout';
import {
  InteriorCollider,
  MemoryDeckContentData,
  OrientedBoxCollider2D,
} from './types';

function createHexDeckTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1b1f27';
  ctx.fillRect(0, 0, 512, 512);

  const r = 30;
  const h = Math.sqrt(3) * r;
  ctx.strokeStyle = 'rgba(72, 82, 98, 0.42)';
  ctx.lineWidth = 2;

  for (let row = -1; row < 12; row++) {
    for (let col = -1; col < 12; col++) {
      const cx = col * r * 1.5;
      const cy = row * h + (col % 2 ? h * 0.5 : 0);
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        const px = cx + Math.cos(a) * (r - 2);
        const py = cy + Math.sin(a) * (r - 2);
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWalnutTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#5c3c28';
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 3) {
    const shade = Math.sin(y * 0.09) * 10 + Math.cos(y * 0.23) * 6;
    ctx.fillStyle = `rgb(${Math.round(92 + shade)}, ${Math.round(60 + shade * 0.7)}, ${Math.round(40 + shade * 0.5)})`;
    ctx.fillRect(0, y, 512, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCommandChartTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#121822';
  ctx.fillRect(0, 0, 512, 256);

  // Hex grid underlay
  ctx.strokeStyle = 'rgba(110, 175, 224, 0.14)';
  ctx.lineWidth = 1;
  for (let x = 32; x < 480; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 12);
    ctx.lineTo(x, 244);
    ctx.stroke();
  }
  for (let y = 24; y < 240; y += 36) {
    ctx.beginPath();
    ctx.moveTo(18, y);
    ctx.lineTo(494, y);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(229, 177, 114, 0.42)';
  ctx.lineWidth = 1.6;
  [44, 82, 118].forEach((rx) => {
    ctx.beginPath();
    ctx.ellipse(256, 128, rx * 1.7, rx * 0.86, 0, 0, Math.PI * 2);
    ctx.stroke();
  });

  ctx.strokeStyle = 'rgba(130, 178, 224, 0.34)';
  ctx.beginPath();
  ctx.moveTo(40, 128);
  ctx.lineTo(472, 128);
  ctx.moveTo(256, 20);
  ctx.lineTo(256, 236);
  ctx.stroke();

  ctx.fillStyle = '#e8b97c';
  [
    [168, 95],
    [256, 128],
    [336, 154],
    [206, 168],
  ].forEach(([x, y]) => {
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGaugeFaceTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#151922';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#d4b483';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(64, 64, 52, Math.PI * 0.75, Math.PI * 2.25);
  ctx.stroke();
  ctx.fillStyle = '#e6decb';
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI * 0.75 + (i / 8) * Math.PI * 1.5;
    ctx.fillRect(62 + Math.cos(a) * 42, 62 + Math.sin(a) * 42, 4, 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createExitSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#151a22';
  ctx.fillRect(0, 0, 384, 96);
  ctx.strokeStyle = '#c49b66';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 372, 84);
  ctx.fillStyle = '#efe7d8';
  ctx.font = '700 26px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('AIRLOCK A · SURFACE EXIT', 192, 58);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createOvalShape(halfW: number, halfD: number): THREE.Shape {
  const s = new THREE.Shape();
  const segs = 40;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const x = Math.cos(a) * halfW;
    const y = Math.sin(a) * halfD;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

/**
 * Complete 5-Zone Interior of The Memory Deck (Level 2):
 *  - Watertight curved inner bulkheads + continuous ceiling canopy + radial trusses + hex ceiling fixture
 *  - Synchronized inner mechanical double airlock doors + threshold seal
 *  - Area A: Central Control Room (sculpted beveled oval command table + 5 sci-fi-command-chair.glb + SW/SE sci-fi-workstation-desk.glb & bar stools)
 *  - Area B: Memory Workspace / Study Desk (beveled walnut desk + hutch + honeycomb-wall-shelf.glb + command chair + working drawers, diary, letter, photos)
 *  - Area C: Personal Archive (walnut credenza + hutch + honeycomb-wall-shelf.glb + keepsake box, photo, calendar, tape deck)
 *  - Area D: Resting Quarters & Panoramic Observation Window (sci-fi-sleep-pod-bed.glb + curved-sci-fi-sofa.glb + hexagon-coffee-table.glb + EVA boots + real Level 1 galaxy view)
 *  - Area E: Engineering Corner (workbench + sci-fi-bar-stool.glb + oscilloscope + tools + conduits)
 */
export class MemoryDeckInterior {
  public readonly rootGroup = new THREE.Group();
  public readonly galaxyView = new GalaxyWindowView();
  public readonly props: InteractiveDeskProps;
  public readonly interactiveTargets: InteractiveTargetInfo[] = [];

  private readonly circleColliders: InteriorCollider[] = [];
  private readonly boxColliders: OrientedBoxCollider2D[] = [];

  private readonly deckTex: THREE.CanvasTexture;
  private readonly walnutTex: THREE.CanvasTexture;
  private readonly chartTex: THREE.CanvasTexture;
  private readonly gaugeTex: THREE.CanvasTexture;
  private readonly exitSignTex: THREE.CanvasTexture;

  private readonly ambientWarmFill: THREE.PointLight;
  private readonly windowCoolLight: THREE.PointLight;
  private readonly restingSconceLight: THREE.PointLight;
  private readonly archiveLight: THREE.PointLight;
  private readonly engineeringLight: THREE.PointLight;

  // Animated nodes inside integrated Level 2 GLB models
  private blastDoorLeft: THREE.Object3D | null = null;
  private blastDoorRight: THREE.Object3D | null = null;
  private blastDoorLeftRestX = 0;
  private blastDoorRightRestX = 0;
  private blastDoorSlide = 0;
  private readonly valveNodes: THREE.Object3D[] = [];
  private analyzerCarousel: THREE.Object3D | null = null;
  private energyCrystal: THREE.Object3D | null = null;
  private energyCrystalBaseY = 1.7;
  private energyRing1: THREE.Object3D | null = null;
  private energyRing2: THREE.Object3D | null = null;

  private disposed = false;

  constructor(private readonly content: MemoryDeckContentData) {
    this.rootGroup.name = 'MemoryDeck_Interior';
    this.props = new InteractiveDeskProps(content);

    this.deckTex = createHexDeckTexture();
    this.walnutTex = createWalnutTexture();
    this.chartTex = createCommandChartTexture();
    this.gaugeTex = createGaugeFaceTexture();
    this.exitSignTex = createExitSignTexture();

    const hexFloorMat = new THREE.MeshStandardMaterial({
      map: this.deckTex,
      roughness: 0.72,
      metalness: 0.22,
    });
    const ivoryPanelMat = new THREE.MeshStandardMaterial({
      color: 0xd6cfc2,
      roughness: 0.54,
      metalness: 0.14,
    });
    const darkSlateMat = new THREE.MeshStandardMaterial({
      color: 0x242a34,
      roughness: 0.58,
      metalness: 0.36,
    });
    const ribMat = new THREE.MeshStandardMaterial({
      color: 0x3f4756,
      roughness: 0.42,
      metalness: 0.64,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xb78f54,
      roughness: 0.34,
      metalness: 0.76,
    });
    const walnutMat = new THREE.MeshStandardMaterial({
      map: this.walnutTex,
      roughness: 0.54,
      metalness: 0.08,
    });
    const fabricCharcoalMat = new THREE.MeshStandardMaterial({
      color: 0x313844,
      roughness: 0.88,
    });
    const cushionOchreMat = new THREE.MeshStandardMaterial({
      color: 0x9b6e4a,
      roughness: 0.86,
    });
    const amberGlowMat = new THREE.MeshBasicMaterial({ color: 0xffc278 });
    const coolGlowMat = new THREE.MeshBasicMaterial({ color: 0x86b6ea });

    const isDisposed = () => this.disposed;

    // Attach clear Fresnel Observation Glass & subtle space motes
    this.rootGroup.add(this.galaxyView.rootGroup);

    // =========================================================================
    // 1. MULTI-ZONE FLOOR & SEALED WATERTIGHT DOME ARCHITECTURE
    // =========================================================================
    const mainFloor = new THREE.Mesh(
      new THREE.CircleGeometry(DOME_MAIN_RADIUS + 0.55, 56),
      hexFloorMat
    );
    mainFloor.rotation.x = -Math.PI / 2;
    mainFloor.position.set(DOME_CENTER_X, INTERIOR_FLOOR_Y, DOME_CENTER_Z);
    mainFloor.receiveShadow = true;
    this.rootGroup.add(mainFloor);

    const obsFloor = new THREE.Mesh(
      new THREE.CircleGeometry(OBS_BAY_RADIUS + 0.45, 36),
      hexFloorMat
    );
    obsFloor.rotation.x = -Math.PI / 2;
    obsFloor.position.set(OBS_BAY_CENTER_X, INTERIOR_FLOOR_Y + 0.002, OBS_BAY_CENTER_Z);
    obsFloor.receiveShadow = true;
    this.rootGroup.add(obsFloor);

    const foyerFloor = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.08, 6.4), hexFloorMat);
    foyerFloor.position.set(0, INTERIOR_FLOOR_Y - 0.03, -82.0);
    foyerFloor.receiveShadow = true;
    this.rootGroup.add(foyerFloor);

    // Continuous Watertight Curved Outer Backing Cylinder (East Wall & West Wall)
    // CylinderGeometry theta=0 is +Z (South Airlock), +PI/2 is +X (East), PI is -Z (North), 3PI/2 is -X (West)
    const continuousWallBackMat = new THREE.MeshStandardMaterial({
      color: 0x1e242e,
      roughness: 0.65,
      metalness: 0.32,
      side: THREE.BackSide,
    });
    // East curved wall backing: from South Jamb (+0.12 rad) to North Bay Throat (PI - 0.50 rad = 2.64 rad)
    const eastBackingWall = new THREE.Mesh(
      new THREE.CylinderGeometry(
        DOME_MAIN_RADIUS + 0.24,
        DOME_MAIN_RADIUS + 0.24,
        4.65,
        28,
        1,
        true,
        0.11,
        2.54
      ),
      continuousWallBackMat
    );
    eastBackingWall.position.set(DOME_CENTER_X, INTERIOR_FLOOR_Y + 2.32, DOME_CENTER_Z);

    const westBackingWall = new THREE.Mesh(
      new THREE.CylinderGeometry(
        DOME_MAIN_RADIUS + 0.24,
        DOME_MAIN_RADIUS + 0.24,
        4.65,
        28,
        1,
        true,
        Math.PI + 0.49,
        2.54
      ),
      continuousWallBackMat
    );
    westBackingWall.position.set(DOME_CENTER_X, INTERIOR_FLOOR_Y + 2.32, DOME_CENTER_Z);
    this.rootGroup.add(eastBackingWall, westBackingWall);

    // Continuous Upper Dome Interior Canopy (y >= 4.2m, completely sealed overhead!)
    const canopyMat = darkSlateMat.clone();
    canopyMat.side = THREE.BackSide;
    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(
        DOME_MAIN_RADIUS + 0.28,
        48,
        16,
        0,
        Math.PI * 2,
        0,
        Math.PI * 0.315
      ),
      canopyMat
    );
    canopy.scale.set(1, 0.68, 1);
    canopy.position.set(DOME_CENTER_X, INTERIOR_FLOOR_Y + 0.48, DOME_CENTER_Z);
    this.rootGroup.add(canopy);

    // Architectural Perimeter Cornice Ring sealing top of wall bulkheads into dome canopy
    const corniceRing = new THREE.Mesh(
      new THREE.TorusGeometry(DOME_MAIN_RADIUS - 0.05, 0.22, 10, 56),
      ribMat
    );
    corniceRing.rotation.x = Math.PI / 2;
    corniceRing.position.set(DOME_CENTER_X, INTERIOR_FLOOR_Y + 4.35, DOME_CENTER_Z);
    this.rootGroup.add(corniceRing);

    // Sculpted Radial Architectural Ceiling Trusses + Suspended Hexagonal Canopy (References 1 & 5)
    for (let t = 0; t < 10; t++) {
      const ang = (t / 10) * Math.PI * 2;
      const trussGroup = new THREE.Group();
      trussGroup.position.set(DOME_CENTER_X, INTERIOR_FLOOR_Y + 0.48, DOME_CENTER_Z);
      trussGroup.rotation.y = ang;
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(DOME_MAIN_RADIUS - 0.1, 0.11, 8, 20, Math.PI * 0.25),
        ribMat
      );
      arch.scale.set(1, 0.68, 1);
      trussGroup.add(arch);
      this.rootGroup.add(trussGroup);
    }

    const ceilingHubGroup = new THREE.Group();
    ceilingHubGroup.position.set(CONTROL_CENTER_POS.x, INTERIOR_FLOOR_Y + 6.75, CONTROL_CENTER_POS.z);
    const hexCanopy = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 3.2, 0.34, 6), darkSlateMat);
    const hexGlowRing = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.06, 8, 6), amberGlowMat);
    hexGlowRing.rotation.x = Math.PI / 2;
    hexGlowRing.position.y = -0.18;
    const outerCeilingRing = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.13, 8, 40), ribMat);
    outerCeilingRing.rotation.x = Math.PI / 2;
    outerCeilingRing.position.y = -0.15;
    ceilingHubGroup.add(hexCanopy, hexGlowRing, outerCeilingRing);
    this.rootGroup.add(ceilingHubGroup);

    // Instanced flush-mount-ceiling-light.glb fixtures across Hex Hub, Dome Canopy & Obs Hood (3 draw calls total)
    const ceilingLightPlacements: CeilingLightPlacement[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      ceilingLightPlacements.push({
        x: CONTROL_CENTER_POS.x + Math.cos(a) * 1.95,
        yCeil: INTERIOR_FLOOR_Y + 6.58,
        z: CONTROL_CENTER_POS.z + Math.sin(a) * 1.95,
        scale: 1.0,
      });
    }
    [
      [-4.1, -4.1, -0.26, 0.26],
      [4.1, -4.1, -0.26, -0.26],
      [-4.1, 4.1, 0.26, 0.26],
      [4.1, 4.1, 0.26, -0.26],
    ].forEach(([dx, dz, rx, rz]) => {
      ceilingLightPlacements.push({
        x: DOME_CENTER_X + dx,
        yCeil: INTERIOR_FLOOR_Y + 7.36,
        z: DOME_CENTER_Z + dz,
        scale: 1.15,
        rotX: rx,
        rotZ: rz,
      });
    });
    [
      [-2.2, 0.2],
      [2.2, -0.2],
    ].forEach(([ox, rz]) => {
      ceilingLightPlacements.push({
        x: OBS_BAY_CENTER_X + ox,
        yCeil: INTERIOR_FLOOR_Y + 7.12,
        z: OBS_BAY_CENTER_Z + 0.35,
        scale: 1.05,
        rotZ: rz,
      });
    });
    mountInstancedCeilingLights(this.rootGroup, ceilingLightPlacements, isDisposed);

    // Sculpted Overlapping Perimeter Wall Bays, Structural Ribs, Recessed Lockers & Floor Cove Lights
    for (let s = 0; s < 26; s++) {
      const theta = (s / 26) * Math.PI * 2;
      // North observation throat opening (|sin(theta)| < 0.48 && cos(theta) < 0 -> ~29 deg)
      if (Math.cos(theta) < 0 && Math.abs(Math.sin(theta)) < 0.48) continue;
      // South airlock throat opening
      if (Math.cos(theta) > 0.9 && Math.abs(Math.sin(theta)) < 0.13) continue;

      const wx = DOME_CENTER_X + Math.sin(theta) * DOME_MAIN_RADIUS;
      const wz = DOME_CENTER_Z + Math.cos(theta) * DOME_MAIN_RADIUS;

      const panelGroup = new THREE.Group();
      panelGroup.position.set(wx, INTERIOR_FLOOR_Y, wz);
      panelGroup.rotation.y = theta;

      const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(2.95, 1.35, 0.32), darkSlateMat);
      lowerWall.position.y = 0.68;
      const midWall = new THREE.Mesh(new THREE.BoxGeometry(2.92, 2.85, 0.26), ivoryPanelMat);
      midWall.position.y = 2.75;
      const upperRib = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.45, 0.42), ribMat);
      upperRib.position.set(-1.38, 2.22, -0.06);
      const coveLight = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.045, 0.05), amberGlowMat);
      coveLight.position.set(0, 0.06, -0.18);
      panelGroup.add(lowerWall, midWall, upperRib, coveLight);

      // Vertical recessed amber wall lighting strips on east/west study & archive bays
      if (s === 5 || s === 8 || s === 18 || s === 21) {
        const lightStrip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.25, 0.06), amberGlowMat);
        lightStrip.position.set(0, 2.55, -0.15);
        panelGroup.add(lightStrip);
      }

      // Recessed Storage Lockers on NE / NW / SE service bays
      if (s === 3 || s === 10 || s === 16 || s === 23) {
        const locker = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.1, 0.14), ribMat);
        locker.position.set(0, 2.05, -0.16);
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.05), brassMat);
        handle.position.set(0.45, 2.05, -0.24);
        panelGroup.add(locker, handle);
      }

      // Flush-mounted wall-pipes.glb (SE Engineering s=4) & wall-console.glb (NE s=9, NW s=17, SW s=22)
      if (s === 4 || s === 9 || s === 17 || s === 22) {
        const bayMount = new THREE.Group();
        bayMount.position.set(0, 0, -0.18);
        bayMount.rotation.y = Math.PI;
        const assetKey = s === 4 ? 'wall-pipes' : 'wall-console';
        mountLevel2Asset(
          assetKey,
          bayMount,
          {
            scale: [0.61, 0.92, 0.72],
            anchorBackZ: true,
            castShadow: false,
            receiveShadow: true,
            onMounted: (_root, named) => {
              if (s === 4) {
                const v1 = named.get('Valve_1');
                const v2 = named.get('Valve_2');
                if (v1) this.valveNodes.push(v1);
                if (v2) this.valveNodes.push(v2);
              }
            },
          },
          isDisposed
        );
        panelGroup.add(bayMount);

        if (s === 4) {
          // Overhead bulkhead light-panel.glb above SE wall-pipes bay
          const wallLightMount = new THREE.Group();
          wallLightMount.position.set(0, 3.05, -0.2);
          mountLevel2Asset(
            'light-panel',
            wallLightMount,
            { scale: [0.85, 0.7, 0.65], castShadow: false, receiveShadow: false },
            isDisposed
          );
          panelGroup.add(wallLightMount);
        }
      }

      this.rootGroup.add(panelGroup);
    }

    // Sealed North Portal Cheek Walls & Archway framing Obs Bay seamlessly into Main Dome
    [-1, 1].forEach((side) => {
      const cheekWall = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.55, 2.6), ribMat);
      cheekWall.position.set(side * 5.42, INTERIOR_FLOOR_Y + 2.27, -101.6);
      cheekWall.rotation.y = side * -0.18;
      this.rootGroup.add(cheekWall);
    });
    const northPortalHeader = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.6, 0.55), ribMat);
    northPortalHeader.position.set(0, INTERIOR_FLOOR_Y + 4.35, -100.85);
    this.rootGroup.add(northPortalHeader);

    // =========================================================================
    // 2. ENGINEERED SOUTH AIRLOCK FOYER & INNER MECHANICAL DOUBLE BLAST DOORS
    // =========================================================================
    const foyerGroup = new THREE.Group();
    [-1, 1].forEach((side) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.25, 4.2), darkSlateMat);
      wall.position.set(side * 1.48, INTERIOR_FLOOR_Y + 1.62, -82.6);
      foyerGroup.add(wall);
    });
    const foyerRoof = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.45, 4.2), ribMat);
    foyerRoof.position.set(0, INTERIOR_FLOOR_Y + 3.3, -82.6);
    foyerGroup.add(foyerRoof);

    const foyerFloorPanel = new THREE.Group();
    foyerFloorPanel.position.set(0, INTERIOR_FLOOR_Y - 0.037, -82.75);
    mountLevel2Asset(
      'floor-panel',
      foyerFloorPanel,
      { scale: [0.62, 0.25, 0.86], castShadow: false, receiveShadow: true },
      isDisposed
    );
    foyerGroup.add(foyerFloorPanel);

    const foyerCeilingPanel = new THREE.Group();
    foyerCeilingPanel.position.set(0, INTERIOR_FLOOR_Y + 3.075, -82.75);
    mountLevel2Asset(
      'ceiling-panel',
      foyerCeilingPanel,
      { scale: [0.62, 0.72, 0.86], anchorTopY: true, castShadow: false, receiveShadow: true },
      isDisposed
    );
    foyerGroup.add(foyerCeilingPanel);

    [-1, 1].forEach((side) => {
      const lpMount = new THREE.Group();
      lpMount.position.set(side * 1.24, INTERIOR_FLOOR_Y + 2.08, -82.75);
      lpMount.rotation.y = side * (Math.PI / 2);
      mountLevel2Asset(
        'light-panel',
        lpMount,
        { scale: [0.85, 0.7, 0.65], castShadow: false, receiveShadow: false },
        isDisposed
      );
      foyerGroup.add(lpMount);
    });

    const fallbackDoorGroup = new THREE.Group();
    const innerDoorFrame = new THREE.Mesh(new THREE.BoxGeometry(3.0, 3.0, 0.36), ribMat);
    innerDoorFrame.position.y = 1.5;
    const innerLeftLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.14, 2.6, 0.16), darkSlateMat);
    innerLeftLeaf.position.set(-0.58, 1.32, 0.02);
    const innerRightLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.14, 2.6, 0.16), darkSlateMat);
    innerRightLeaf.position.set(0.58, 1.32, 0.02);
    const centerSeal = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.62, 0.19), brassMat);
    centerSeal.position.set(0, 1.32, 0.02);
    fallbackDoorGroup.add(innerDoorFrame, innerLeftLeaf, innerRightLeaf, centerSeal);

    const blastDoorMount = new THREE.Group();
    blastDoorMount.position.set(0, INTERIOR_FLOOR_Y, -80.95);
    mountLevel2Asset(
      'blast-door',
      blastDoorMount,
      {
        scale: [0.68, 0.73, 0.44],
        castShadow: true,
        receiveShadow: true,
        onMounted: (_root, named) => {
          const left = named.get('Blast_Door_Left') ?? null;
          const right = named.get('Blast_Door_Right') ?? null;
          this.blastDoorLeft = left;
          this.blastDoorRight = right;
          if (left) this.blastDoorLeftRestX = left.position.x;
          if (right) this.blastDoorRightRestX = right.position.x;
        },
      },
      isDisposed,
      fallbackDoorGroup
    );

    const exitSign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.65, 0.42),
      new THREE.MeshBasicMaterial({ map: this.exitSignTex })
    );
    exitSign.position.set(0, INTERIOR_FLOOR_Y + 2.86, -81.2);
    exitSign.rotation.y = Math.PI;
    foyerGroup.add(blastDoorMount, exitSign);
    this.rootGroup.add(foyerGroup);

    this.interactiveTargets.push({
      id: 'airlock_exit',
      object: blastDoorMount,
      worldPos: INTERIOR_AIRLOCK_EXIT_POS.clone().add(new THREE.Vector3(0, 1.2, 0)),
      radius: 2.35,
      label: 'Exit Airlock to Asteroid Surface',
    });

    // =========================================================================
    // AREA A — CENTRAL CONTROL ROOM (Sculpted Oval Command Table + 5 Command Chairs + Workstations)
    // =========================================================================
    const controlGroup = new THREE.Group();
    controlGroup.position.set(CONTROL_CENTER_POS.x, INTERIOR_FLOOR_Y, CONTROL_CENTER_POS.z);

    // 2-tier circular stepped command dais
    const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(3.85, 3.95, 0.06, 48), darkSlateMat);
    tier1.position.y = 0.03;
    tier1.receiveShadow = true;
    const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(3.15, 3.22, 0.06, 48), ribMat);
    tier2.position.y = 0.08;
    tier2.receiveShadow = true;
    const tierTrim = new THREE.Mesh(new THREE.TorusGeometry(3.16, 0.025, 8, 48), brassMat);
    tierTrim.rotation.x = Math.PI / 2;
    tierTrim.position.y = 0.11;
    controlGroup.add(tier1, tier2, tierTrim);

    // Multi-part Beveled Oval Command Table (Reference 5 spaceship-interior-hd + 12000000)
    const tablePedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.25, 0.72, 28),
      darkSlateMat
    );
    tablePedestal.scale.set(1.55, 1, 0.76);
    tablePedestal.position.y = 0.44;
    const pedestalBrassCollar = new THREE.Mesh(
      new THREE.TorusGeometry(1.12, 0.035, 8, 36),
      brassMat
    );
    pedestalBrassCollar.rotation.x = Math.PI / 2;
    pedestalBrassCollar.scale.set(1.45, 0.76, 1);
    pedestalBrassCollar.position.y = 0.14;

    const ovalShape = createOvalShape(1.94, 1.12);
    const apronGeo = new THREE.ExtrudeGeometry(ovalShape, {
      depth: 0.11,
      bevelEnabled: true,
      bevelThickness: 0.028,
      bevelSize: 0.045,
      bevelSegments: 3,
    });
    apronGeo.rotateX(-Math.PI / 2);
    const tableApron = new THREE.Mesh(apronGeo, ivoryPanelMat);
    tableApron.position.y = 0.77;
    tableApron.castShadow = true;
    tableApron.receiveShadow = true;

    const tableInsetRim = new THREE.Mesh(
      new THREE.TorusGeometry(1.42, 0.024, 8, 40),
      brassMat
    );
    tableInsetRim.rotation.x = Math.PI / 2;
    tableInsetRim.scale.set(1.06, 0.56, 1);
    tableInsetRim.position.y = 0.916;

    const tableRecess = new THREE.Mesh(
      new THREE.PlaneGeometry(2.55, 1.24),
      new THREE.MeshBasicMaterial({ map: this.chartTex })
    );
    tableRecess.rotation.x = -Math.PI / 2;
    tableRecess.position.y = 0.914;

    const tableGlowRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.38, 0.018, 8, 36),
      amberGlowMat
    );
    tableGlowRing.rotation.x = Math.PI / 2;
    tableGlowRing.scale.set(1.06, 0.56, 1);
    tableGlowRing.position.y = 0.915;

    // Lived-in bridge details on oval command table (tablet & cup)
    const tableSlate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.014, 0.2), darkSlateMat);
    tableSlate.position.set(1.12, 0.92, 0.62);
    tableSlate.rotation.y = -0.45;
    const tableCup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.034, 0.08, 12),
      ivoryPanelMat
    );
    tableCup.position.set(-1.35, 0.95, -0.45);

    controlGroup.add(
      tablePedestal,
      pedestalBrassCollar,
      tableApron,
      tableInsetRim,
      tableRecess,
      tableGlowRing,
      tableSlate,
      tableCup
    );

    // 5 Supplied sci-fi-command-chair.glb instances around Oval Command Table
    const chairAngles = [0.46, 1.48, 2.58, -2.35, -0.62];
    chairAngles.forEach((ang, idx) => {
      const cx = Math.cos(ang) * 2.52;
      const cz = Math.sin(ang) * 1.62;
      const chairMount = new THREE.Group();
      chairMount.position.set(cx, 0.11, cz);
      chairMount.lookAt(0, 0.11, 0);
      chairMount.rotateY((idx % 2 === 0 ? 1 : -1) * 0.08);
      const fallback = this.buildFallbackChair(fabricCharcoalMat, ribMat, ivoryPanelMat);
      mountFurnitureModel(
        'sci-fi-command-chair',
        chairMount,
        { scale: 0.78, castShadow: true, receiveShadow: true },
        isDisposed,
        fallback
      );
      controlGroup.add(chairMount);

      this.circleColliders.push({
        id: `cmd_chair_${idx}`,
        x: CONTROL_CENTER_POS.x + cx,
        z: CONTROL_CENTER_POS.z + cz,
        radius: 0.4,
      });
    });

    this.rootGroup.add(controlGroup);
    this.boxColliders.push(CENTRAL_TABLE_COLLIDER);

    // Perimeter Tactical Console Stations (SW Analog Tactile Bank + SE sci-fi-workstation-desk.glb + bar stools)
    [
      { pos: CONTROL_CONSOLE_SW_POS, yaw: 0.62, id: 'sw' },
      { pos: CONTROL_CONSOLE_SE_POS, yaw: -0.62, id: 'se' },
    ].forEach((con, idx) => {
      const cGroup = new THREE.Group();
      cGroup.position.set(con.pos.x, INTERIOR_FLOOR_Y, con.pos.z);
      cGroup.rotation.y = con.yaw;

      if (idx === 0) {
        // Tactile analog switch & dial console bank (interactive!)
        const bank = this.buildTactileConsoleBank(
          darkSlateMat,
          ribMat,
          brassMat,
          amberGlowMat,
          coolGlowMat
        );
        cGroup.add(bank);
      } else {
        // Supplied sci-fi-workstation-desk.glb for east bridge station
        mountFurnitureModel(
          'sci-fi-workstation-desk',
          cGroup,
          { scale: 1.05, castShadow: true, receiveShadow: true },
          isDisposed,
          this.buildTactileConsoleBank(darkSlateMat, ribMat, brassMat, amberGlowMat, coolGlowMat)
        );
      }

      // Companion bar stool tucked cleanly behind console
      const stoolMount = new THREE.Group();
      stoolMount.position.set(0, 0, 0.85);
      mountFurnitureModel(
        'sci-fi-bar-stool',
        stoolMount,
        { scale: 1.0, castShadow: false, receiveShadow: true },
        isDisposed
      );
      cGroup.add(stoolMount);

      this.rootGroup.add(cGroup);

      this.boxColliders.push({
        id: `console_${con.id}`,
        cx: con.pos.x,
        cz: con.pos.z,
        halfW: 1.05,
        halfD: 0.48,
        yaw: con.yaw,
      });

      if (idx === 0) {
        this.interactiveTargets.push({
          id: 'control_console',
          object: cGroup,
          worldPos: con.pos.clone().add(new THREE.Vector3(0, 1.05, 0)),
          radius: 2.2,
          label: 'Inspect Control Console Switches',
        });
      }
    });

    // =========================================================================
    // AREA B — MEMORY WORKSPACE / STUDY DESK (West Side: Walnut Craft + Hutch + Honeycomb Shelf)
    // =========================================================================
    const studyGroup = new THREE.Group();
    studyGroup.position.set(STUDY_DESK_POS.x, INTERIOR_FLOOR_Y, STUDY_DESK_POS.z);
    studyGroup.rotation.y = STUDY_DESK_YAW;

    // Beveled Walnut Desktop + Framed Apron + Steel Pedestal Frame
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.068, 1.1), walnutMat);
    deskTop.position.y = 0.76;
    deskTop.castShadow = true;
    deskTop.receiveShadow = true;
    const deskTrim = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.024, 1.12), brassMat);
    deskTrim.position.y = 0.73;
    studyGroup.add(deskTop, deskTrim);

    // Integrated Walnut Study Hutch Backdrop (anchors Magnetic Note Board cleanly — zero floating!)
    const hutchBack = new THREE.Mesh(new THREE.BoxGeometry(2.25, 1.25, 0.08), darkSlateMat);
    hutchBack.position.set(0, 1.4, -0.49);
    const hutchSideL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.25, 0.28), walnutMat);
    hutchSideL.position.set(-1.12, 1.4, -0.39);
    const hutchSideR = hutchSideL.clone();
    hutchSideR.position.x = 1.12;
    const hutchCap = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.06, 0.32), walnutMat);
    hutchCap.position.set(0, 2.04, -0.39);
    studyGroup.add(hutchBack, hutchSideL, hutchSideR, hutchCap);

    // Space display miniatures on Study Hutch top cap (y = 2.07)
    const earthMiniMount = new THREE.Group();
    earthMiniMount.position.set(-0.82, 2.07, -0.36);
    earthMiniMount.rotation.y = 0.32;
    mountLevel2Asset(
      'low-poly-earth-planet',
      earthMiniMount,
      { scale: 0.072, castShadow: true, receiveShadow: true },
      isDisposed
    );
    const satMiniMount = new THREE.Group();
    satMiniMount.position.set(0.82, 2.07, -0.36);
    satMiniMount.rotation.y = -0.35;
    mountLevel2Asset(
      'low-poly-satellite',
      satMiniMount,
      { scale: 0.034, castShadow: true, receiveShadow: true },
      isDisposed
    );
    studyGroup.add(earthMiniMount, satMiniMount);

    // Desk leather blotter pad
    const blotter = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, 0.01, 0.58),
      new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.85 })
    );
    blotter.position.set(0.05, 0.799, 0.05);
    studyGroup.add(blotter);

    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.73, 0.96), ribMat);
    legL.position.set(-1.05, 0.365, 0);
    const pedFrame = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.72, 0.98), walnutMat);
    pedFrame.position.set(0.82, 0.36, -0.02);
    studyGroup.add(legL, pedFrame);

    // Pull-out Drawers with interior cavity items
    const upperFace = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.19, 0.06), walnutMat);
    upperFace.position.set(0.82, 0.56, 0.49);
    const upperPull = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.022, 0.03), brassMat);
    upperPull.position.set(0.82, 0.56, 0.53);
    const upperBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.36), darkSlateMat);
    upperBox.position.set(0.82, 0.53, 0.3);
    const upperPocketItem = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.024, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xd6b57e, roughness: 0.55 })
    );
    upperPocketItem.position.set(0.82, 0.6, 0.32);
    this.props.upperDrawerPivot.add(upperFace, upperPull, upperBox, upperPocketItem);

    const lowerFace = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.24, 0.06), walnutMat);
    lowerFace.position.set(0.82, 0.28, 0.49);
    const lowerPull = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.022, 0.03), brassMat);
    lowerPull.position.set(0.82, 0.28, 0.53);
    const lowerBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.36), darkSlateMat);
    lowerBox.position.set(0.82, 0.25, 0.3);
    const lowerNoteBook = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.035, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x45586e, roughness: 0.72 })
    );
    lowerNoteBook.position.set(0.82, 0.34, 0.31);
    this.props.lowerDrawerPivot.add(lowerFace, lowerPull, lowerBox, lowerNoteBook);
    studyGroup.add(this.props.upperDrawerPivot, this.props.lowerDrawerPivot);

    // Desk Chair (supplied sci-fi-command-chair.glb tucked naturally in front of desk)
    const deskChairMount = new THREE.Group();
    deskChairMount.position.set(-0.22, 0, 0.92);
    deskChairMount.rotation.y = Math.PI + 0.14;
    mountFurnitureModel(
      'sci-fi-command-chair',
      deskChairMount,
      { scale: 0.74, castShadow: true, receiveShadow: true },
      isDisposed,
      this.buildFallbackChair(cushionOchreMat, ribMat, walnutMat)
    );
    studyGroup.add(deskChairMount);

    // Articulated Brass Desk Lamp
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.035, 16), brassMat);
    lampBase.position.set(-0.82, 0.815, -0.25);
    const lampArm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.36, 8), brassMat);
    lampArm1.position.set(-0.84, 0.98, -0.25);
    lampArm1.rotation.z = 0.18;
    const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.16, 18, 1, true), brassMat);
    lampShade.position.set(-0.74, 1.15, -0.2);
    lampShade.rotation.z = -0.35;
    const lampBulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 12, 12),
      this.props.getLampBulbMaterial()
    );
    lampBulb.position.set(-0.74, 1.11, -0.2);
    studyGroup.add(lampBase, lampArm1, lampShade, lampBulb);

    this.props.deskLampLight.position.set(-0.72, 1.1, -0.18);
    this.props.deskLampLight.target.position.set(0.05, 0.78, 0.05);
    studyGroup.add(this.props.deskLampLight, this.props.deskLampLight.target);

    // Lived-in Desk Stationery (Ceramic Mug, Brass Pen, Stacked Notebooks)
    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.038, 0.095, 14),
      new THREE.MeshStandardMaterial({ color: 0xccb89e, roughness: 0.48 })
    );
    mug.position.set(0.55, 0.84, -0.22);
    const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.005, 0.16, 8), brassMat);
    pen.rotation.z = Math.PI / 2;
    pen.rotation.y = 0.35;
    pen.position.set(0.32, 0.805, 0.16);
    const nb1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.18), fabricCharcoalMat);
    nb1.position.set(-0.78, 0.806, 0.22);
    nb1.rotation.y = 0.12;
    const nb2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.022, 0.17), cushionOchreMat);
    nb2.position.set(-0.76, 0.83, 0.2);
    nb2.rotation.y = -0.06;
    studyGroup.add(mug, pen, nb1, nb2);

    // West Bulkhead Honeycomb Wall Shelf right beside Study Desk
    const westHoneycombMount = new THREE.Group();
    westHoneycombMount.position.set(-10.85, INTERIOR_FLOOR_Y + 1.32, -91.2);
    westHoneycombMount.rotation.y = 1.44;
    mountFurnitureModel(
      'honeycomb-wall-shelf',
      westHoneycombMount,
      { scale: 1.05, anchorBackZ: true, castShadow: false, receiveShadow: true },
      isDisposed
    );
    this.rootGroup.add(westHoneycombMount);

    // World-mounted Study Props (Diary, Letter, Photo 1, Desk Cassette, Magnetic Board on Hutch)
    this.props.diaryGroup.position.copy(STUDY_DIARY_WORLD_POS);
    this.props.diaryGroup.rotation.y = STUDY_DESK_YAW;
    this.props.diaryHomePos.copy(STUDY_DIARY_WORLD_POS);
    this.props.diaryHomeQuat.copy(this.props.diaryGroup.quaternion);
    this.rootGroup.add(this.props.diaryGroup);

    this.props.letterGroup.position.copy(STUDY_LETTER_WORLD_POS);
    this.props.letterGroup.rotation.y = STUDY_DESK_YAW - 0.16;
    this.props.letterHomePos.copy(STUDY_LETTER_WORLD_POS);
    this.props.letterHomeQuat.copy(this.props.letterGroup.quaternion);
    this.rootGroup.add(this.props.letterGroup);

    const deskPhoto = this.props.photos.get('photo_city_rain');
    if (deskPhoto) {
      deskPhoto.group.position.copy(STUDY_PHOTO_WORLD_POS);
      deskPhoto.group.rotation.y = STUDY_DESK_YAW + 0.22;
      deskPhoto.homePos.copy(deskPhoto.group.position);
      deskPhoto.homeQuat.copy(deskPhoto.group.quaternion);
      this.rootGroup.add(deskPhoto.group);
    }

    const deskCassette = this.props.createCassetteDeckMesh();
    deskCassette.position.copy(STUDY_CASSETTE_WORLD_POS);
    deskCassette.rotation.y = STUDY_DESK_YAW - 0.3;
    this.rootGroup.add(deskCassette);

    const boardMesh = this.props.createMagneticBoardMesh(content.magneticNotes);
    boardMesh.position.copy(MAGNETIC_BOARD_WORLD_POS);
    boardMesh.rotation.y = STUDY_DESK_YAW;
    this.rootGroup.add(boardMesh);

    const boardPhoto = this.props.photos.get('photo_observatory_hill');
    if (boardPhoto) {
      boardPhoto.group.position.copy(MAGNETIC_BOARD_WORLD_POS).add(new THREE.Vector3(0.08, -0.06, 0.04));
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, STUDY_DESK_YAW, 0));
      const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
      boardPhoto.group.quaternion.copy(q).multiply(tilt);
      boardPhoto.homePos.copy(boardPhoto.group.position);
      boardPhoto.homeQuat.copy(boardPhoto.group.quaternion);
      this.rootGroup.add(boardPhoto.group);
    }

    this.rootGroup.add(studyGroup);
    this.boxColliders.push(STUDY_DESK_COLLIDER);

    this.interactiveTargets.push(
      {
        id: 'diary',
        object: this.props.diaryGroup,
        worldPos: STUDY_DIARY_WORLD_POS.clone(),
        radius: 1.85,
        label: 'Read Personal Diary',
      },
      {
        id: 'letter',
        object: this.props.letterGroup,
        worldPos: STUDY_LETTER_WORLD_POS.clone(),
        radius: 1.75,
        label: 'Read Folded Letter',
      },
      {
        id: 'photo_city_rain',
        object: deskPhoto ? deskPhoto.group : studyGroup,
        worldPos: STUDY_PHOTO_WORLD_POS.clone(),
        radius: 1.65,
        label: 'Inspect Photograph · Harbor Rain',
      },
      {
        id: 'desk_lamp',
        object: lampShade,
        worldPos: STUDY_LAMP_WORLD_POS.clone(),
        radius: 1.75,
        label: 'Toggle Brass Desk Lamp',
      },
      {
        id: 'drawer_upper',
        object: upperFace,
        worldPos: STUDY_DESK_POS.clone().add(new THREE.Vector3(0.4, 0.6, 0.6)),
        radius: 1.85,
        label: 'Open Upper Desk Drawer',
      },
      {
        id: 'drawer_lower',
        object: lowerFace,
        worldPos: STUDY_DESK_POS.clone().add(new THREE.Vector3(0.4, 0.3, 0.6)),
        radius: 1.85,
        label: 'Open Lower Desk Drawer',
      },
      {
        id: 'cassette_desk',
        object: deskCassette,
        worldPos: STUDY_CASSETTE_WORLD_POS.clone(),
        radius: 1.75,
        label: 'Play Cassette 01 · Late Watch',
      },
      {
        id: 'magnetic_board',
        object: boardMesh,
        worldPos: MAGNETIC_BOARD_WORLD_POS.clone(),
        radius: 2.35,
        label: 'Read Magnetic Note Board',
      },
      {
        id: 'photo_observatory_hill',
        object: boardPhoto ? boardPhoto.group : boardMesh,
        worldPos: MAGNETIC_BOARD_WORLD_POS.clone().add(new THREE.Vector3(0.15, 0, 0)),
        radius: 2.35,
        label: 'Inspect Pinned Photograph',
      }
    );

    // =========================================================================
    // AREA C — PERSONAL ARCHIVE (East Side: Walnut Credenza + Honeycomb Wall Shelf + Keepsake)
    // =========================================================================
    const archiveGroup = new THREE.Group();
    archiveGroup.position.set(ARCHIVE_SHELF_POS.x, INTERIOR_FLOOR_Y, ARCHIVE_SHELF_POS.z);
    archiveGroup.rotation.y = ARCHIVE_SHELF_YAW;

    const credenza = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.92, 0.86), walnutMat);
    credenza.position.y = 0.46;
    credenza.castShadow = true;
    credenza.receiveShadow = true;
    archiveGroup.add(credenza);

    const shelfBack = new THREE.Mesh(new THREE.BoxGeometry(2.62, 1.5, 0.08), darkSlateMat);
    shelfBack.position.set(0, 1.68, -0.37);
    const upperShelf = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.06, 0.46), walnutMat);
    upperShelf.position.set(0, 1.48, -0.15);
    const topShelf = upperShelf.clone();
    topShelf.position.y = 2.32;
    archiveGroup.add(shelfBack, upperShelf, topShelf);

    [-0.8, -0.25, 0.4, 0.9].forEach((bx, bi) => {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.24, 0.34),
        bi % 2 === 0 ? ivoryPanelMat : fabricCharcoalMat
      );
      box.position.set(bx, 1.63, -0.15);
      archiveGroup.add(box);
    });

    // Supplied honeycomb-wall-shelf.glb mounted right onto East Archive Hutch!
    const archiveHoneycombMount = new THREE.Group();
    archiveHoneycombMount.position.set(-0.2, 1.02, -0.32);
    mountFurnitureModel(
      'honeycomb-wall-shelf',
      archiveHoneycombMount,
      { scale: 0.96, anchorBackZ: true, castShadow: false, receiveShadow: true },
      isDisposed
    );
    archiveGroup.add(archiveHoneycombMount);

    // Space display miniatures on Archive Credenza top shelf (y = 2.35)
    const landerMiniMount = new THREE.Group();
    landerMiniMount.position.set(-0.78, 2.35, -0.15);
    landerMiniMount.rotation.y = 0.25;
    mountLevel2Asset(
      'low-poly-lunar-lander',
      landerMiniMount,
      { scale: 0.048, castShadow: true, receiveShadow: true },
      isDisposed
    );
    const ringedMiniMount = new THREE.Group();
    ringedMiniMount.position.set(0.76, 2.35, -0.15);
    ringedMiniMount.rotation.set(0.08, -0.28, 0);
    mountLevel2Asset(
      'low-poly-ringed-planet',
      ringedMiniMount,
      { scale: 0.056, castShadow: true, receiveShadow: true },
      isDisposed
    );
    archiveGroup.add(landerMiniMount, ringedMiniMount);

    this.rootGroup.add(archiveGroup);
    this.boxColliders.push(ARCHIVE_SHELF_COLLIDER);

    this.props.keepsakeBoxGroup.position.copy(ARCHIVE_KEEPSAKE_WORLD_POS);
    this.props.keepsakeBoxGroup.rotation.y = ARCHIVE_SHELF_YAW;
    this.props.keepsakeHomePos.copy(ARCHIVE_KEEPSAKE_WORLD_POS);
    this.props.keepsakeHomeQuat.copy(this.props.keepsakeBoxGroup.quaternion);
    this.rootGroup.add(this.props.keepsakeBoxGroup);

    const archivePhoto = this.props.photos.get('photo_window_two_mugs');
    if (archivePhoto) {
      archivePhoto.group.position.copy(ARCHIVE_PHOTO_WORLD_POS);
      archivePhoto.group.rotation.y = ARCHIVE_SHELF_YAW + 0.18;
      archivePhoto.homePos.copy(archivePhoto.group.position);
      archivePhoto.homeQuat.copy(archivePhoto.group.quaternion);
      this.rootGroup.add(archivePhoto.group);
    }

    const archiveCassette = this.props.createCassetteDeckMesh();
    archiveCassette.position.copy(ARCHIVE_CASSETTE_WORLD_POS);
    archiveCassette.rotation.y = ARCHIVE_SHELF_YAW - 0.18;
    this.rootGroup.add(archiveCassette);

    const calendarMesh = this.props.createCalendarMesh();
    calendarMesh.position.copy(ARCHIVE_CALENDAR_WORLD_POS);
    calendarMesh.rotation.y = ARCHIVE_SHELF_YAW;
    this.rootGroup.add(calendarMesh);

    this.interactiveTargets.push(
      {
        id: 'archive_keepsake',
        object: this.props.keepsakeBoxGroup,
        worldPos: ARCHIVE_KEEPSAKE_WORLD_POS.clone(),
        radius: 1.85,
        label: 'Open Brass Keepsake Box',
      },
      {
        id: 'photo_window_two_mugs',
        object: archivePhoto ? archivePhoto.group : archiveGroup,
        worldPos: ARCHIVE_PHOTO_WORLD_POS.clone(),
        radius: 1.75,
        label: 'Inspect Photograph · North Window',
      },
      {
        id: 'archive_cassette',
        object: archiveCassette,
        worldPos: ARCHIVE_CASSETTE_WORLD_POS.clone(),
        radius: 1.8,
        label: 'Play Tape 02 · Night Window',
      },
      {
        id: 'archive_calendar',
        object: calendarMesh,
        worldPos: ARCHIVE_CALENDAR_WORLD_POS.clone(),
        radius: 2.35,
        label: 'Examine Wall Calendar',
      }
    );

    // =========================================================================
    // AREA D — RESTING QUARTERS & PANORAMIC OBSERVATION LOUNGE (North Bay)
    // =========================================================================
    const obsGroup = new THREE.Group();

    const sillLedge = new THREE.Mesh(
      new THREE.RingGeometry(
        OBS_BAY_RADIUS - 0.58,
        OBS_BAY_RADIUS - 0.1,
        36,
        1,
        Math.PI * 0.06,
        Math.PI * 0.88
      ),
      darkSlateMat
    );
    sillLedge.rotation.x = -Math.PI / 2;
    sillLedge.position.set(OBS_BAY_CENTER_X, INTERIOR_FLOOR_Y + 0.88, OBS_BAY_CENTER_Z);
    obsGroup.add(sillLedge);

    const lowerWallSkirt = new THREE.Mesh(
      new THREE.CylinderGeometry(
        OBS_BAY_RADIUS - 0.18,
        OBS_BAY_RADIUS - 0.14,
        0.92,
        36,
        1,
        true,
        Math.PI * 0.48,
        Math.PI * 1.04
      ),
      darkSlateMat
    );
    lowerWallSkirt.material.side = THREE.BackSide;
    lowerWallSkirt.position.set(OBS_BAY_CENTER_X, INTERIOR_FLOOR_Y + 0.46, OBS_BAY_CENTER_Z);
    obsGroup.add(lowerWallSkirt);

    const transomRing = new THREE.Mesh(
      new THREE.TorusGeometry(OBS_BAY_RADIUS - 0.2, 0.12, 8, 36, Math.PI * 0.94),
      ribMat
    );
    transomRing.rotation.x = -Math.PI / 2;
    transomRing.rotation.z = Math.PI * 0.03;
    transomRing.position.set(OBS_BAY_CENTER_X, INTERIOR_FLOOR_Y + 4.08, OBS_BAY_CENTER_Z);
    obsGroup.add(transomRing);

    // Sealed interior Observation Bay roof hood joining window transom to north portal
    const obsCeilingMat = darkSlateMat.clone();
    obsCeilingMat.side = THREE.BackSide;
    const obsCeilingHood = new THREE.Mesh(
      new THREE.SphereGeometry(
        OBS_BAY_RADIUS + 0.25,
        32,
        14,
        0,
        Math.PI * 2,
        0,
        Math.PI * 0.39
      ),
      obsCeilingMat
    );
    obsCeilingHood.scale.set(1, 0.56, 1.08);
    obsCeilingHood.position.set(OBS_BAY_CENTER_X, INTERIOR_FLOOR_Y + 4.1, OBS_BAY_CENTER_Z + 0.35);
    obsGroup.add(obsCeilingHood);

    const mullionAngles = [0.22, 0.72, 1.24, 1.9, 2.42, 2.92];
    mullionAngles.forEach((ma) => {
      const mx = OBS_BAY_CENTER_X + Math.cos(ma) * (OBS_BAY_RADIUS - 0.22);
      const mz = OBS_BAY_CENTER_Z - Math.sin(ma) * (OBS_BAY_RADIUS - 0.22);
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.15, 0.24), ribMat);
      mullion.position.set(mx, INTERIOR_FLOOR_Y + 2.08, mz);
      mullion.rotation.y = Math.PI * 0.5 - ma;
      obsGroup.add(mullion);
    });

    // West Resting Alcove: Supplied sci-fi-sleep-pod-bed.glb + EVA boots + warm sconce
    const bunkGroup = new THREE.Group();
    bunkGroup.position.set(RESTING_BUNK_POS.x, INTERIOR_FLOOR_Y, RESTING_BUNK_POS.z);
    bunkGroup.rotation.y = RESTING_BUNK_YAW;

    mountFurnitureModel(
      'sci-fi-sleep-pod-bed',
      bunkGroup,
      { scale: 1.0, castShadow: true, receiveShadow: true },
      isDisposed
    );

    // Lived-in personal items beside the sleep pod: folded blanket & EVA boots on hex floor
    const foldedBlanket = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.85), cushionOchreMat);
    foldedBlanket.position.set(0.05, 0.58, 0.35);
    const sconceFixture = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.16), brassMat);
    sconceFixture.position.set(-0.62, 1.12, -0.82);
    const sconceGlow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.12), amberGlowMat);
    sconceGlow.position.set(-0.6, 1.09, -0.82);

    [-0.14, 0.14].forEach((bx, bi) => {
      const bootSole = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.06, 0.3),
        new THREE.MeshStandardMaterial({ color: 0x20242c, roughness: 0.9 })
      );
      bootSole.position.set(0.76 + bx, 0.03, 0.42 + bi * 0.04);
      const bootUpper = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.072, 0.22, 10),
        ivoryPanelMat
      );
      bootUpper.position.set(0.76 + bx, 0.16, 0.36 + bi * 0.04);
      bunkGroup.add(bootSole, bootUpper);
    });

    bunkGroup.add(foldedBlanket, sconceFixture, sconceGlow);
    obsGroup.add(bunkGroup);
    this.boxColliders.push(RESTING_BUNK_COLLIDER);

    // East Observation Lounge: Supplied curved-sci-fi-sofa.glb + hexagon-coffee-table.glb
    const sofaGroup = new THREE.Group();
    sofaGroup.position.set(LOUNGE_SOFA_POS.x, INTERIOR_FLOOR_Y, LOUNGE_SOFA_POS.z);
    sofaGroup.rotation.y = LOUNGE_SOFA_YAW;
    mountFurnitureModel(
      'curved-sci-fi-sofa',
      sofaGroup,
      { scale: 0.76, castShadow: true, receiveShadow: true },
      isDisposed
    );
    obsGroup.add(sofaGroup);
    this.boxColliders.push(LOUNGE_SOFA_COLLIDER);

    const coffeeTableGroup = new THREE.Group();
    coffeeTableGroup.position.set(
      LOUNGE_COFFEE_TABLE_POS.x,
      INTERIOR_FLOOR_Y,
      LOUNGE_COFFEE_TABLE_POS.z
    );
    coffeeTableGroup.rotation.y = LOUNGE_SOFA_YAW;
    mountFurnitureModel(
      'hexagon-coffee-table',
      coffeeTableGroup,
      { scale: 0.84, castShadow: true, receiveShadow: true },
      isDisposed
    );
    const loungeMug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.035, 0.085, 12),
      ivoryPanelMat
    );
    loungeMug.position.set(0.14, 0.37, 0.04);
    const loungeBook = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.18), cushionOchreMat);
    loungeBook.position.set(-0.14, 0.34, -0.05);
    loungeBook.rotation.y = 0.32;
    coffeeTableGroup.add(loungeMug, loungeBook);
    obsGroup.add(coffeeTableGroup);
    this.boxColliders.push(LOUNGE_TABLE_COLLIDER);

    this.rootGroup.add(obsGroup);

    this.interactiveTargets.push({
      id: 'resting_window',
      object: sillLedge,
      worldPos: WINDOW_STAND_POS.clone().add(new THREE.Vector3(0, 1.2, -1.8)),
      radius: 2.9,
      label: 'Look Out the Observation Window',
    });

    // =========================================================================
    // AREA E — ENGINEERING CORNER (South-East: Workbench + sci-fi-bar-stool.glb)
    // =========================================================================
    const engGroup = new THREE.Group();
    engGroup.position.set(ENGINEERING_BENCH_POS.x, INTERIOR_FLOOR_Y, ENGINEERING_BENCH_POS.z);
    engGroup.rotation.y = ENGINEERING_BENCH_YAW;

    const benchTop = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 0.94), ribMat);
    benchTop.position.y = 0.86;
    const benchBody = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.82, 0.84), darkSlateMat);
    benchBody.position.y = 0.41;
    const scopeBox = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.28, 0.34), ivoryPanelMat);
    scopeBox.position.set(-0.58, 1.04, -0.14);
    const scopeScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 0.16),
      new THREE.MeshBasicMaterial({ color: 0x5ca8a8 })
    );
    scopeScreen.position.set(-0.58, 1.05, 0.032);
    const toolRack = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.38, 0.06), walnutMat);
    toolRack.position.set(0.35, 1.28, -0.4);
    const sampleAnalyzerMount = new THREE.Group();
    sampleAnalyzerMount.position.set(0.26, 0.9, 0.08);
    sampleAnalyzerMount.rotation.y = -0.14;
    mountLevel2Asset(
      'sample-analyzer',
      sampleAnalyzerMount,
      {
        scale: 0.72,
        castShadow: true,
        receiveShadow: true,
        onMounted: (_root, named) => {
          this.analyzerCarousel = named.get('Carousel') ?? null;
        },
      },
      isDisposed
    );
    const conduitCoil = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.035, 8, 20), brassMat);
    conduitCoil.rotation.x = Math.PI / 2;
    conduitCoil.position.set(0.82, 0.92, -0.12);

    const engStoolMount = new THREE.Group();
    engStoolMount.position.set(-0.35, 0, 0.78);
    mountFurnitureModel(
      'sci-fi-bar-stool',
      engStoolMount,
      { scale: 1.0, castShadow: false, receiveShadow: true },
      isDisposed
    );

    engGroup.add(
      benchTop,
      benchBody,
      scopeBox,
      scopeScreen,
      toolRack,
      sampleAnalyzerMount,
      conduitCoil,
      engStoolMount
    );
    this.rootGroup.add(engGroup);
    this.boxColliders.push(ENGINEERING_BENCH_COLLIDER);

    // Recessed deck floor-grate.glb beneath Engineering Workbench
    const engGrateMount = new THREE.Group();
    engGrateMount.position.set(ENGINEERING_BENCH_POS.x, INTERIOR_FLOOR_Y, ENGINEERING_BENCH_POS.z);
    engGrateMount.rotation.y = ENGINEERING_BENCH_YAW;
    mountLevel2Asset(
      'floor-grate',
      engGrateMount,
      { scale: [0.68, 0.24, 0.68], castShadow: false, receiveShadow: true },
      isDisposed
    );
    this.rootGroup.add(engGrateMount);

    // Auxiliary Energy Core (East-Southeast Engineering Alcove)
    const energyCoreMount = new THREE.Group();
    energyCoreMount.position.copy(ENERGY_CORE_POS);
    mountLevel2Asset(
      'energy-core',
      energyCoreMount,
      {
        scale: 0.68,
        castShadow: true,
        receiveShadow: true,
        onMounted: (_root, named) => {
          const crystal = named.get('Crystal') ?? null;
          this.energyCrystal = crystal;
          if (crystal) this.energyCrystalBaseY = crystal.position.y;
          this.energyRing1 = named.get('Ring_1') ?? null;
          this.energyRing2 = named.get('Ring_2') ?? null;
        },
      },
      isDisposed
    );
    const coreGlowLight = new THREE.PointLight(0x7ac4e6, 0.85, 4.5, 1.8);
    coreGlowLight.position.set(0, 1.15, 0);
    energyCoreMount.add(coreGlowLight);
    this.rootGroup.add(energyCoreMount);
    this.circleColliders.push({
      id: 'energy_core',
      x: ENERGY_CORE_POS.x,
      z: ENERGY_CORE_POS.z,
      radius: 0.56,
      label: 'Auxiliary Energy Core',
    });

    // =========================================================================
    // AREA F — SOUTH-WEST TELEMETRY STATION (lab-terminal.glb + bar stool)
    // =========================================================================
    const swTelemetryGroup = new THREE.Group();
    swTelemetryGroup.position.copy(SW_TELEMETRY_POS);
    swTelemetryGroup.rotation.y = SW_TELEMETRY_YAW;
    mountLevel2Asset(
      'lab-terminal',
      swTelemetryGroup,
      { scale: 0.95, castShadow: true, receiveShadow: true },
      isDisposed
    );
    const swStoolMount = new THREE.Group();
    swStoolMount.position.set(0, 0, 0.72);
    mountFurnitureModel(
      'sci-fi-bar-stool',
      swStoolMount,
      { scale: 1.0, castShadow: false, receiveShadow: true },
      isDisposed
    );
    swTelemetryGroup.add(swStoolMount);
    this.rootGroup.add(swTelemetryGroup);
    this.boxColliders.push(SW_TELEMETRY_COLLIDER);

    // =========================================================================
    // CURATED INTERIOR LIGHTING (Warm Amber Study/Control vs Cool Window Starlight)
    // =========================================================================
    this.ambientWarmFill = new THREE.PointLight(0xffcb8c, 2.35, 20, 1.35);
    this.ambientWarmFill.position.set(CONTROL_CENTER_POS.x, INTERIOR_FLOOR_Y + 4.4, CONTROL_CENTER_POS.z);
    this.rootGroup.add(this.ambientWarmFill);

    this.windowCoolLight = new THREE.PointLight(0x74a3de, 2.8, 17, 1.35);
    this.windowCoolLight.position.set(OBS_BAY_CENTER_X, INTERIOR_FLOOR_Y + 2.8, OBS_BAY_CENTER_Z - 3.6);
    this.rootGroup.add(this.windowCoolLight);

    this.restingSconceLight = new THREE.PointLight(0xffb56b, 1.85, 8.5, 1.5);
    this.restingSconceLight.position.set(RESTING_BUNK_POS.x - 0.5, INTERIOR_FLOOR_Y + 1.45, RESTING_BUNK_POS.z);
    this.rootGroup.add(this.restingSconceLight);

    this.archiveLight = new THREE.PointLight(0xffcf94, 1.95, 9.5, 1.5);
    this.archiveLight.position.set(ARCHIVE_SHELF_POS.x - 1.1, INTERIOR_FLOOR_Y + 2.4, ARCHIVE_SHELF_POS.z);
    this.rootGroup.add(this.archiveLight);

    this.engineeringLight = new THREE.PointLight(0xeec08c, 1.55, 7.5, 1.6);
    this.engineeringLight.position.set(ENGINEERING_BENCH_POS.x - 0.5, INTERIOR_FLOOR_Y + 2.1, ENGINEERING_BENCH_POS.z);
    this.rootGroup.add(this.engineeringLight);
  }

  private buildFallbackChair(
    seatMat: THREE.Material,
    metalMat: THREE.Material,
    trimMat: THREE.Material
  ): THREE.Group {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.05, 16), metalMat);
    base.position.y = 0.025;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.42, 10), metalMat);
    stem.position.y = 0.24;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.09, 0.46), seatMat);
    seat.position.y = 0.46;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.08), seatMat);
    back.position.set(0, 0.7, -0.2);
    back.rotation.x = -0.14;
    const backTrim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.46, 0.04), trimMat);
    backTrim.position.set(0, 0.7, -0.24);
    backTrim.rotation.x = -0.14;
    g.add(base, stem, seat, back, backTrim);
    return g;
  }

  private buildTactileConsoleBank(
    slateMat: THREE.Material,
    ribMat: THREE.Material,
    brassMat: THREE.Material,
    amberMat: THREE.Material,
    coolMat: THREE.Material
  ): THREE.Group {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.86, 0.68), slateMat);
    base.position.y = 0.43;
    const deskSlope = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.14, 0.58), ribMat);
    deskSlope.position.set(0, 0.9, 0.04);
    deskSlope.rotation.x = 0.28;

    const backRiser = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.62, 0.22), slateMat);
    backRiser.position.set(0, 1.24, -0.22);

    for (let i = -3; i <= 3; i++) {
      const sw = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.04, 0.06),
        i % 2 === 0 ? amberMat : coolMat
      );
      sw.position.set(i * 0.24, 0.98, 0.08);
      g.add(sw);
    }

    [-0.6, 0, 0.6].forEach((gx) => {
      const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 16), brassMat);
      bezel.rotation.x = Math.PI / 2;
      bezel.position.set(gx, 1.28, -0.1);
      const face = new THREE.Mesh(
        new THREE.CircleGeometry(0.092, 16),
        new THREE.MeshBasicMaterial({ map: this.gaugeTex })
      );
      face.position.set(gx, 1.28, -0.078);
      const needle = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.075, 0.008), amberMat);
      needle.position.set(gx, 1.28, -0.074);
      this.props.registerAnalogNeedle(needle);
      g.add(bezel, face, needle);
    });

    g.add(base, deskSlope, backRiser);
    return g;
  }

  public getCircleColliders(): readonly InteriorCollider[] {
    return this.circleColliders;
  }

  public getBoxColliders(): readonly OrientedBoxCollider2D[] {
    return this.boxColliders;
  }

  public setLightingMood(
    memoryAlpha: number,
    mood: 'warm' | 'nostalgic' | 'gentle' | 'starlight' | null
  ) {
    const warmBoost = mood === 'warm' || mood === 'nostalgic' ? memoryAlpha * 0.55 : 0;
    const starBoost = mood === 'starlight' ? memoryAlpha * 0.75 : 0;
    this.ambientWarmFill.intensity = 2.35 + warmBoost - starBoost * 0.65;
    this.windowCoolLight.intensity = 2.8 + starBoost;
  }

  public update(
    delta: number,
    elapsed: number,
    tapePlaying: boolean,
    memoryAlpha = 0,
    airlockOpen = false
  ) {
    if (!this.rootGroup.visible) return;
    this.galaxyView.update(elapsed, memoryAlpha);
    this.props.update(delta, elapsed, tapePlaying);

    // Subtle procedural animations on integrated Level 2 assets
    const targetSlide = airlockOpen ? 0.62 : 0;
    this.blastDoorSlide = THREE.MathUtils.damp(this.blastDoorSlide, targetSlide, 6.5, delta);
    if (this.blastDoorLeft) {
      this.blastDoorLeft.position.x = this.blastDoorLeftRestX - this.blastDoorSlide;
    }
    if (this.blastDoorRight) {
      this.blastDoorRight.position.x = this.blastDoorRightRestX + this.blastDoorSlide;
    }

    if (this.analyzerCarousel) {
      this.analyzerCarousel.rotation.y += delta * 0.35;
    }

    for (let i = 0; i < this.valveNodes.length; i++) {
      this.valveNodes[i].rotation.y = Math.sin(elapsed * 0.45 + i * 1.4) * 0.28;
    }

    if (this.energyCrystal) {
      this.energyCrystal.position.y = this.energyCrystalBaseY + Math.sin(elapsed * 1.35) * 0.04;
      this.energyCrystal.rotation.y += delta * 0.42;
    }
    if (this.energyRing1) {
      this.energyRing1.rotation.z += delta * 0.48;
      this.energyRing1.rotation.x += delta * 0.22;
    }
    if (this.energyRing2) {
      this.energyRing2.rotation.y -= delta * 0.64;
    }
  }

  public dispose() {
    this.disposed = true;
    this.galaxyView.dispose();
    this.props.dispose();
    this.deckTex.dispose();
    this.walnutTex.dispose();
    this.chartTex.dispose();
    this.gaugeTex.dispose();
    this.exitSignTex.dispose();
    disposeObject3DTree(this.rootGroup);
  }
}
