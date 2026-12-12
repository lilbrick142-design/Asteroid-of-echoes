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
  ARCHITECTURAL_WALL_COLLIDERS,
  ARCHIVE_CALENDAR_WORLD_POS,
  ARCHIVE_CASSETTE_WORLD_POS,
  ARCHIVE_CHAIR_POS,
  ARCHIVE_CHAIR_YAW,
  ARCHIVE_KEEPSAKE_WORLD_POS,
  ARCHIVE_PEDESTAL_N_POS,
  ARCHIVE_PEDESTAL_S_POS,
  ARCHIVE_PHOTO_WORLD_POS,
  ARCHIVE_SHELF_COLLIDER,
  ARCHIVE_SHELF_POS,
  ARCHIVE_SHELF_YAW,
  BLAST_DOOR_COLLIDER,
  CMD_CHAIR_E_POS,
  CMD_CHAIR_W_POS,
  CMD_CONSOLE_E_COLLIDER,
  CMD_CONSOLE_W_COLLIDER,
  CMD_WALL_CONSOLE_THETA,
  CONTROL_CENTER_POS,
  CONTROL_CONSOLE_E_POS,
  CONTROL_CONSOLE_E_YAW,
  CONTROL_CONSOLE_W_POS,
  CONTROL_CONSOLE_W_YAW,
  DOME_CENTER_X,
  DOME_CENTER_Z,
  DOME_MAIN_RADIUS,
  ENERGY_CORE_POS,
  ENG_LAB_TERMINAL_COLLIDER,
  ENG_LAB_TERMINAL_POS,
  ENG_LAB_TERMINAL_YAW,
  ENGINEERING_BENCH_COLLIDER,
  ENGINEERING_BENCH_POS,
  ENGINEERING_BENCH_YAW,
  FURNITURE_CIRCLE_COLLIDERS,
  HABITAT_PALETTE,
  INNER_BLAST_DOOR_Z,
  INTERIOR_AIRLOCK_EXIT_POS,
  INTERIOR_FLOOR_Y,
  LOUNGE_CHAIR_W_POS,
  LOUNGE_CHAIR_W_YAW,
  LOUNGE_COFFEE_TABLE_POS,
  LOUNGE_SIDE_TABLE_POS,
  LOUNGE_SOFA_COLLIDER,
  LOUNGE_SOFA_POS,
  LOUNGE_SOFA_YAW,
  LOUNGE_TABLE_COLLIDER,
  MAGNETIC_BOARD_WORLD_POS,
  OBS_BAY_CENTER_X,
  OBS_BAY_CENTER_Z,
  OBS_BAY_RADIUS,
  PARTITION_ARC_COLLIDERS,
  PARTITION_RING_RADIUS,
  PARTITION_WALL_HEIGHT,
  RESTING_BUNK_COLLIDER,
  RESTING_BUNK_POS,
  RESTING_BUNK_YAW,
  STUDY_CASSETTE_WORLD_POS,
  STUDY_DESK_COLLIDER,
  STUDY_DESK_POS,
  STUDY_DESK_YAW,
  STUDY_DIARY_WORLD_POS,
  STUDY_DRAWER_LOWER_POS,
  STUDY_DRAWER_UPPER_POS,
  STUDY_HONEYCOMB_POS,
  STUDY_HONEYCOMB_YAW,
  STUDY_LAMP_WORLD_POS,
  STUDY_LETTER_WORLD_POS,
  STUDY_PHOTO_WORLD_POS,
  WINDOW_STAND_POS,
  domePolarToWorld,
} from './layout';
import {
  CurvedArcCollider2D,
  InteriorCollider,
  MemoryDeckContentData,
  OrientedBoxCollider2D,
} from './types';

function createModularDeckTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#202630';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle architectural tile seams with restrained warm-brass corner pins
  const step = 128;
  ctx.strokeStyle = 'rgba(180, 154, 104, 0.14)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 512; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(38, 61, 69, 0.24)';
  ctx.lineWidth = 1;
  for (let x = 64; x < 512; x += step) {
    ctx.strokeRect(x - 42, 22, 84, 84);
    ctx.strokeRect(x - 42, 150, 84, 84);
    ctx.strokeRect(x - 42, 278, 84, 84);
    ctx.strokeRect(x - 42, 406, 84, 84);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWalnutTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#604634';
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 3) {
    const shade = Math.sin(y * 0.08) * 8 + Math.cos(y * 0.21) * 5;
    ctx.fillStyle = `rgb(${Math.round(96 + shade)}, ${Math.round(70 + shade * 0.7)}, ${Math.round(52 + shade * 0.5)})`;
    ctx.fillRect(0, y, 512, 3);
  }
  // Subtle plank seams
  ctx.strokeStyle = 'rgba(32, 22, 16, 0.25)';
  ctx.lineWidth = 2;
  for (let y = 64; y < 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBrassCompassMedallionTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#242a34';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle walnut inset ring
  ctx.strokeStyle = '#604634';
  ctx.lineWidth = 34;
  ctx.beginPath();
  ctx.arc(256, 256, 210, 0, Math.PI * 2);
  ctx.stroke();

  // Warm brass celestial rings
  ctx.strokeStyle = '#b49a68';
  ctx.lineWidth = 3.5;
  [230, 188, 128, 62].forEach((r) => {
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Radial degree ticks
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const r0 = i % 3 === 0 ? 174 : 182;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(a) * r0, 256 + Math.sin(a) * r0);
    ctx.lineTo(256 + Math.cos(a) * 194, 256 + Math.sin(a) * 194);
    ctx.stroke();
  }

  // Cardinal alignment crosshairs
  ctx.strokeStyle = 'rgba(180, 154, 104, 0.52)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(256, 40);
  ctx.lineTo(256, 472);
  ctx.moveTo(40, 256);
  ctx.lineTo(472, 256);
  ctx.stroke();

  // Deep teal & amber orbital accent dots
  ctx.fillStyle = '#5f96a0';
  [0, Math.PI / 2, Math.PI, Math.PI * 1.5].forEach((a) => {
    ctx.beginPath();
    ctx.arc(256 + Math.cos(a) * 128, 256 + Math.sin(a) * 128, 6, 0, Math.PI * 2);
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
  ctx.fillStyle = '#181e26';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#b49a68';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(64, 64, 52, Math.PI * 0.75, Math.PI * 2.25);
  ctx.stroke();
  ctx.fillStyle = '#d8d0c0';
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
  ctx.fillStyle = '#181d25';
  ctx.fillRect(0, 0, 384, 96);
  ctx.strokeStyle = '#b49a68';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 372, 84);
  ctx.fillStyle = '#d8d0c0';
  ctx.font = '700 26px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('AIRLOCK A · SURFACE EXIT', 192, 58);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Rebuilt Concentric-Rotunda Interior for Level 2 — The Memory Deck:
 *  - Zone 1: Central Command & Circulation Rotunda (open axial vista, twin bridge consoles, brass compass floor)
 *  - Zone 2: Observation Lounge (unobstructed North Bay, window-facing curved sofa + front coffee table + reading chair)
 *  - Zone 3: Private Quarters & Study Sanctuary (West Wing behind curved acoustic bulkheads: sleep pod alcove + walnut study desk + honeycomb)
 *  - Zone 4: Memory Archive Gallery (East Wing: focal walnut credenza + tiered orbital pedestals + reflection chair)
 *  - Zone 5: Engineering & Maintenance Corner (SE enclosed alcove: wall pipes + oriented workbench + flush grate + analyzer + lab terminal + energy core)
 *  - Zone 6: Flush Sealed Airlock Foyer (South vestibule with framed dome portal & dynamic blast-door collision)
 */
export class MemoryDeckInterior {
  public readonly rootGroup = new THREE.Group();
  public readonly galaxyView = new GalaxyWindowView();
  public readonly props: InteractiveDeskProps;
  public readonly interactiveTargets: InteractiveTargetInfo[] = [];

  private readonly circleColliders: InteriorCollider[] = [...FURNITURE_CIRCLE_COLLIDERS];
  private readonly staticBoxColliders: OrientedBoxCollider2D[] = [
    ...ARCHITECTURAL_WALL_COLLIDERS,
    CMD_CONSOLE_W_COLLIDER,
    CMD_CONSOLE_E_COLLIDER,
    STUDY_DESK_COLLIDER,
    ARCHIVE_SHELF_COLLIDER,
    RESTING_BUNK_COLLIDER,
    LOUNGE_SOFA_COLLIDER,
    LOUNGE_TABLE_COLLIDER,
    ENGINEERING_BENCH_COLLIDER,
    ENG_LAB_TERMINAL_COLLIDER,
  ];
  private readonly dynamicBoxCollidersWithDoor: OrientedBoxCollider2D[] = [
    ...this.staticBoxColliders,
    BLAST_DOOR_COLLIDER,
  ];
  private readonly arcColliders: CurvedArcCollider2D[] = [...PARTITION_ARC_COLLIDERS];

  private readonly deckTex: THREE.CanvasTexture;
  private readonly walnutTex: THREE.CanvasTexture;
  private readonly compassTex: THREE.CanvasTexture;
  private readonly gaugeTex: THREE.CanvasTexture;
  private readonly exitSignTex: THREE.CanvasTexture;

  // 3-Layer Lighting Nodes
  private readonly ambientWarmFill: THREE.PointLight;
  private readonly cmdTaskLight: THREE.PointLight;
  private readonly archiveLight: THREE.PointLight;
  private readonly loungeReadingLight: THREE.PointLight;
  private readonly engineeringLight: THREE.PointLight;
  private readonly restingSconceLight: THREE.PointLight;
  private readonly windowCoolLight: THREE.PointLight;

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

    this.deckTex = createModularDeckTexture();
    this.walnutTex = createWalnutTexture();
    this.compassTex = createBrassCompassMedallionTexture();
    this.gaugeTex = createGaugeFaceTexture();
    this.exitSignTex = createExitSignTexture();

    // Strict 6-Tone Retro-Futuristic Material Palette
    const deckFloorMat = new THREE.MeshStandardMaterial({
      map: this.deckTex,
      roughness: 0.72,
      metalness: 0.22,
    });
    const walnutMat = new THREE.MeshStandardMaterial({
      map: this.walnutTex,
      roughness: 0.54,
      metalness: 0.06,
    });
    const ivoryPanelMat = new THREE.MeshStandardMaterial({
      color: HABITAT_PALETTE.ivoryHex,
      roughness: 0.58,
      metalness: 0.08,
    });
    const darkSlateMat = new THREE.MeshStandardMaterial({
      color: HABITAT_PALETTE.slateCharcoalHex,
      roughness: 0.6,
      metalness: 0.34,
    });
    const ribMat = new THREE.MeshStandardMaterial({
      color: HABITAT_PALETTE.ribSlateHex,
      roughness: 0.44,
      metalness: 0.56,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: HABITAT_PALETTE.brassHex,
      roughness: 0.34,
      metalness: 0.78,
    });
    const deepTealFabricMat = new THREE.MeshStandardMaterial({
      color: HABITAT_PALETTE.deepTealHex,
      roughness: 0.86,
      metalness: 0.04,
    });
    const mutedAmberTrimMat = new THREE.MeshStandardMaterial({
      color: HABITAT_PALETTE.mutedAmberHex,
      emissive: HABITAT_PALETTE.mutedAmberHex,
      emissiveIntensity: 0.34,
      roughness: 0.4,
    });
    const mutedTealTrimMat = new THREE.MeshStandardMaterial({
      color: HABITAT_PALETTE.mutedTealHex,
      emissive: HABITAT_PALETTE.mutedTealHex,
      emissiveIntensity: 0.24,
      roughness: 0.4,
    });

    const isDisposed = () => this.disposed;

    // Preserve Fresnel Panoramic Glass & Subtle Space Motes
    this.rootGroup.add(this.galaxyView.rootGroup);

    // =========================================================================
    // 1. MULTI-ZONE WALKABLE FLOOR PLATES & MATERIAL TRANSITIONS (Y = INTERIOR_FLOOR_Y)
    // =========================================================================
    const mainFloor = new THREE.Mesh(
      new THREE.CircleGeometry(DOME_MAIN_RADIUS + 0.55, 64),
      deckFloorMat
    );
    mainFloor.rotation.x = -Math.PI / 2;
    mainFloor.position.set(DOME_CENTER_X, INTERIOR_FLOOR_Y, DOME_CENTER_Z);
    mainFloor.receiveShadow = true;
    this.rootGroup.add(mainFloor);

    const obsFloor = new THREE.Mesh(
      new THREE.CircleGeometry(OBS_BAY_RADIUS + 0.45, 48),
      deckFloorMat
    );
    obsFloor.rotation.x = -Math.PI / 2;
    obsFloor.position.set(OBS_BAY_CENTER_X, INTERIOR_FLOOR_Y + 0.001, OBS_BAY_CENTER_Z);
    obsFloor.receiveShadow = true;
    this.rootGroup.add(obsFloor);

    // Flush Airlock threshold floor
    const foyerFloor = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 4.4), darkSlateMat);
    foyerFloor.position.set(0, INTERIOR_FLOOR_Y - 0.025, -79.7);
    foyerFloor.receiveShadow = true;
    this.rootGroup.add(foyerFloor);

    // Flush Central Rotunda Walnut Border & Brass Celestial Compass Medallion
    const rotundaWalnutRing = new THREE.Mesh(
      new THREE.RingGeometry(2.38, 3.85, 56),
      walnutMat
    );
    rotundaWalnutRing.rotation.x = -Math.PI / 2;
    rotundaWalnutRing.position.set(CONTROL_CENTER_POS.x, INTERIOR_FLOOR_Y + 0.002, CONTROL_CENTER_POS.z);
    rotundaWalnutRing.receiveShadow = true;

    const rotundaOuterBrassTrim = new THREE.Mesh(
      new THREE.RingGeometry(3.85, 3.92, 56),
      brassMat
    );
    rotundaOuterBrassTrim.rotation.x = -Math.PI / 2;
    rotundaOuterBrassTrim.position.set(CONTROL_CENTER_POS.x, INTERIOR_FLOOR_Y + 0.003, CONTROL_CENTER_POS.z);

    const compassMedallion = new THREE.Mesh(
      new THREE.CircleGeometry(2.38, 56),
      new THREE.MeshStandardMaterial({
        map: this.compassTex,
        roughness: 0.5,
        metalness: 0.35,
      })
    );
    compassMedallion.rotation.x = -Math.PI / 2;
    compassMedallion.position.set(CONTROL_CENTER_POS.x, INTERIOR_FLOOR_Y + 0.003, CONTROL_CENTER_POS.z);
    compassMedallion.receiveShadow = true;

    // Axial South-to-North Walnut & Brass Floor Runner guiding eye from Airlock toward Window
    const entryRunner = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 6.2), walnutMat);
    entryRunner.rotation.x = -Math.PI / 2;
    entryRunner.position.set(0, INTERIOR_FLOOR_Y + 0.002, -84.6);
    entryRunner.receiveShadow = true;
    [-1.12, 1.12].forEach((bx) => {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.055, 6.2), brassMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(bx, INTERIOR_FLOOR_Y + 0.003, -84.6);
      this.rootGroup.add(strip);
    });
    this.rootGroup.add(rotundaWalnutRing, rotundaOuterBrassTrim, compassMedallion, entryRunner);

    // Flush Walnut Floor Inlays inside West Private Quarters & East Memory Archive
    const westWoodInlay = new THREE.Mesh(
      new THREE.RingGeometry(5.65, 11.15, 36, 1, Math.PI * 0.24, Math.PI * 0.44),
      walnutMat
    );
    westWoodInlay.rotation.x = -Math.PI / 2;
    westWoodInlay.position.set(DOME_CENTER_X, INTERIOR_FLOOR_Y + 0.002, DOME_CENTER_Z);
    westWoodInlay.receiveShadow = true;

    const eastWoodInlay = new THREE.Mesh(
      new THREE.RingGeometry(5.65, 11.15, 28, 1, -Math.PI * 0.24, Math.PI * 0.34),
      walnutMat
    );
    eastWoodInlay.rotation.x = -Math.PI / 2;
    eastWoodInlay.position.set(DOME_CENTER_X, INTERIOR_FLOOR_Y + 0.002, DOME_CENTER_Z);
    eastWoodInlay.receiveShadow = true;
    this.rootGroup.add(westWoodInlay, eastWoodInlay);

    // Flush Deep-Teal Acoustic Lounge Rug Pad under Observation Lounge Seating
    const loungeRugPad = new THREE.Mesh(new THREE.CircleGeometry(3.65, 48), deepTealFabricMat);
    loungeRugPad.rotation.x = -Math.PI / 2;
    loungeRugPad.scale.set(1.18, 0.85, 1);
    loungeRugPad.position.set(0.0, INTERIOR_FLOOR_Y + 0.003, -103.5);
    loungeRugPad.receiveShadow = true;
    const loungeRugTrim = new THREE.Mesh(new THREE.RingGeometry(3.65, 3.72, 48), brassMat);
    loungeRugTrim.rotation.x = -Math.PI / 2;
    loungeRugTrim.scale.set(1.18, 0.85, 1);
    loungeRugTrim.position.set(0.0, INTERIOR_FLOOR_Y + 0.004, -103.5);
    this.rootGroup.add(loungeRugPad, loungeRugTrim);

    // =========================================================================
    // 2. CURVED PERIMETER HULL BULKHEADS, ACOUSTIC BAYS, CANOPY & TRUSSES
    // =========================================================================
    const continuousWallBackMat = new THREE.MeshStandardMaterial({
      color: 0x1c212a,
      roughness: 0.65,
      metalness: 0.32,
      side: THREE.BackSide,
    });
    const eastBackingWall = new THREE.Mesh(
      new THREE.CylinderGeometry(
        DOME_MAIN_RADIUS + 0.24,
        DOME_MAIN_RADIUS + 0.24,
        4.65,
        40,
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
        40,
        1,
        true,
        Math.PI + 0.49,
        2.54
      ),
      continuousWallBackMat
    );
    westBackingWall.position.set(DOME_CENTER_X, INTERIOR_FLOOR_Y + 2.32, DOME_CENTER_Z);
    this.rootGroup.add(eastBackingWall, westBackingWall);

    // Overhead Dome Canopy + Brass-Trimmed Cornice Ring
    const canopyMat = darkSlateMat.clone();
    canopyMat.side = THREE.BackSide;
    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(
        DOME_MAIN_RADIUS + 0.28,
        56,
        18,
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

    const corniceRing = new THREE.Mesh(
      new THREE.TorusGeometry(DOME_MAIN_RADIUS - 0.05, 0.2, 10, 64),
      ribMat
    );
    corniceRing.rotation.x = Math.PI / 2;
    corniceRing.position.set(DOME_CENTER_X, INTERIOR_FLOOR_Y + 4.35, DOME_CENTER_Z);
    const corniceBrassBand = new THREE.Mesh(
      new THREE.TorusGeometry(DOME_MAIN_RADIUS - 0.16, 0.032, 8, 64),
      brassMat
    );
    corniceBrassBand.rotation.x = Math.PI / 2;
    corniceBrassBand.position.set(DOME_CENTER_X, INTERIOR_FLOOR_Y + 4.18, DOME_CENTER_Z);
    this.rootGroup.add(corniceRing, corniceBrassBand);

    // 10 Radial Ceiling Trusses & Central Coffered Hexagonal Canopy Hub
    for (let t = 0; t < 10; t++) {
      const ang = (t / 10) * Math.PI * 2;
      const trussGroup = new THREE.Group();
      trussGroup.position.set(DOME_CENTER_X, INTERIOR_FLOOR_Y + 0.48, DOME_CENTER_Z);
      trussGroup.rotation.y = ang;
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(DOME_MAIN_RADIUS - 0.1, 0.1, 8, 24, Math.PI * 0.25),
        ribMat
      );
      arch.scale.set(1, 0.68, 1);
      trussGroup.add(arch);
      this.rootGroup.add(trussGroup);
    }

    const ceilingHubGroup = new THREE.Group();
    ceilingHubGroup.position.set(CONTROL_CENTER_POS.x, INTERIOR_FLOOR_Y + 6.75, CONTROL_CENTER_POS.z);
    const hexCanopy = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.15, 0.34, 6), darkSlateMat);
    const hexWalnutInlay = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.35, 0.04, 6), walnutMat);
    hexWalnutInlay.position.y = -0.17;
    const hexGlowRing = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.045, 8, 6), mutedAmberTrimMat);
    hexGlowRing.rotation.x = Math.PI / 2;
    hexGlowRing.position.y = -0.18;
    const outerCeilingRing = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.12, 8, 48), brassMat);
    outerCeilingRing.rotation.x = Math.PI / 2;
    outerCeilingRing.position.y = -0.15;
    ceilingHubGroup.add(hexCanopy, hexWalnutInlay, hexGlowRing, outerCeilingRing);
    this.rootGroup.add(ceilingHubGroup);

    // Instanced flush-mount-ceiling-light.glb fixtures aligned with hub, wings & portals
    const ceilingLightPlacements: CeilingLightPlacement[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      ceilingLightPlacements.push({
        x: CONTROL_CENTER_POS.x + Math.cos(a) * 1.92,
        yCeil: INTERIOR_FLOOR_Y + 6.56,
        z: CONTROL_CENTER_POS.z + Math.sin(a) * 1.92,
        scale: 0.95,
      });
    }
    [
      [-7.6, -91.2, 0, 0.22], // West Study
      [-7.6, -96.5, 0, 0.22], // NW Quarters
      [7.6, -95.2, 0, -0.22], // East Archive
      [7.2, -85.4, 0.18, -0.18], // SE Engineering
    ].forEach(([wx, wz, rx, rz]) => {
      ceilingLightPlacements.push({
        x: wx,
        yCeil: INTERIOR_FLOOR_Y + 5.75,
        z: wz,
        scale: 1.05,
        rotX: rx,
        rotZ: rz,
      });
    });
    [
      [-2.2, 0.18],
      [2.2, -0.18],
    ].forEach(([ox, rz]) => {
      ceilingLightPlacements.push({
        x: OBS_BAY_CENTER_X + ox,
        yCeil: INTERIOR_FLOOR_Y + 7.12,
        z: OBS_BAY_CENTER_Z + 0.35,
        scale: 1.0,
        rotZ: rz,
      });
    });
    mountInstancedCeilingLights(this.rootGroup, ceilingLightPlacements, isDisposed);

    // 36 Refined Perimeter Architectural Bays around R = 11.4m
    const bayCount = 36;
    for (let s = 0; s < bayCount; s++) {
      const theta = (s / bayCount) * Math.PI * 2;
      // North observation throat opening
      if (Math.cos(theta) < 0 && Math.abs(Math.sin(theta)) < 0.46) continue;
      // South airlock throat opening
      if (Math.cos(theta) > 0.9 && Math.abs(Math.sin(theta)) < 0.14) continue;

      const normTheta = theta > Math.PI ? theta - Math.PI * 2 : theta;
      const isEastEng = normTheta > 0.42 && normTheta < 1.15;
      const isWestQuarters = normTheta < -0.55 && normTheta > -2.35;
      const isEastArchive = normTheta >= 1.22 && normTheta <= 2.35;

      const wx = DOME_CENTER_X + Math.sin(theta) * DOME_MAIN_RADIUS;
      const wz = DOME_CENTER_Z + Math.cos(theta) * DOME_MAIN_RADIUS;

      const panelGroup = new THREE.Group();
      panelGroup.position.set(wx, INTERIOR_FLOOR_Y, wz);
      panelGroup.rotation.y = theta;

      const lowerDado = new THREE.Mesh(new THREE.BoxGeometry(2.14, 1.18, 0.3), darkSlateMat);
      lowerDado.position.y = 0.59;
      const dadoBrassTrim = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.045, 0.34), brassMat);
      dadoBrassTrim.position.y = 1.19;
      const midPanelMat = isEastEng ? ribMat : ivoryPanelMat;
      const midPanel = new THREE.Mesh(new THREE.BoxGeometry(2.08, 2.98, 0.24), midPanelMat);
      midPanel.position.y = 2.7;
      const verticalRib = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.4, 0.38), ribMat);
      verticalRib.position.set(-1.02, 2.2, -0.05);
      const coveLight = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, 0.035, 0.045),
        isEastEng ? mutedTealTrimMat : mutedAmberTrimMat
      );
      coveLight.position.set(0, 0.055, -0.17);
      panelGroup.add(lowerDado, dadoBrassTrim, midPanel, verticalRib, coveLight);

      // Warm fluted walnut pilasters on residential & archive bays (visual rhythm without clutter)
      if ((isWestQuarters || isEastArchive) && s % 2 === 0) {
        const walnutInsert = new THREE.Mesh(new THREE.BoxGeometry(1.36, 2.55, 0.06), walnutMat);
        walnutInsert.position.set(0, 2.6, -0.14);
        panelGroup.add(walnutInsert);
      }

      // Built-in personal wardrobe lockers on NW Private Quarters curved wall
      if (s === 23 || s === 24) {
        const locker = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.15, 0.18), walnutMat);
        locker.position.set(0, 2.28, -0.16);
        const lockerFrame = new THREE.Mesh(new THREE.BoxGeometry(1.48, 2.2, 0.14), darkSlateMat);
        lockerFrame.position.set(0, 2.28, -0.14);
        const handleL = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.22, 0.04), brassMat);
        handleL.position.set(-0.08, 2.22, -0.26);
        const handleR = handleL.clone();
        handleR.position.x = 0.08;
        panelGroup.add(lockerFrame, locker, handleL, handleR);
      }

      // Vertical recessed sconce strip on selected focal Archive & Study bays
      if (s === 10 || s === 26) {
        const lightStrip = new THREE.Mesh(new THREE.BoxGeometry(0.065, 2.1, 0.05), mutedAmberTrimMat);
        lightStrip.position.set(0, 2.55, -0.16);
        panelGroup.add(lightStrip);
      }

      this.rootGroup.add(panelGroup);
    }

    // Wall-Pipes & Light-Panel mounted squarely behind Engineering Workbench (theta = 0.76 rad)
    const pipeBayPos = domePolarToWorld(DOME_MAIN_RADIUS - 0.14, 0.76, 0);
    const pipeBayGroup = new THREE.Group();
    pipeBayGroup.position.copy(pipeBayPos);
    pipeBayGroup.rotation.y = 0.76 + Math.PI;
    mountLevel2Asset(
      'wall-pipes',
      pipeBayGroup,
      {
        scale: [0.64, 0.92, 0.72],
        anchorBackZ: true,
        castShadow: false,
        receiveShadow: true,
        onMounted: (_root, named) => {
          const v1 = named.get('Valve_1');
          const v2 = named.get('Valve_2');
          if (v1) this.valveNodes.push(v1);
          if (v2) this.valveNodes.push(v2);
        },
      },
      isDisposed
    );
    const engHeaderLight = new THREE.Group();
    engHeaderLight.position.set(0, 3.05, 0.12);
    engHeaderLight.rotation.y = Math.PI;
    mountLevel2Asset(
      'light-panel',
      engHeaderLight,
      { scale: [0.85, 0.7, 0.65], castShadow: false, receiveShadow: false },
      isDisposed
    );
    pipeBayGroup.add(engHeaderLight);
    this.rootGroup.add(pipeBayGroup);

    // =========================================================================
    // 3. CONCENTRIC CURVED PARTITION RING (R = 5.45m) & FRAMED PORTAL ARCHWAYS
    // =========================================================================
    this.buildCurvedPartitionArchitecture(
      darkSlateMat,
      ribMat,
      ivoryPanelMat,
      walnutMat,
      brassMat,
      deepTealFabricMat,
      mutedAmberTrimMat,
      isDisposed
    );

    // =========================================================================
    // 4. FLUSH SEALED SOUTH AIRLOCK FOYER & INNER BLAST DOORS (Z = -81.4..-77.6)
    // =========================================================================
    const foyerGroup = new THREE.Group();
    [-1, 1].forEach((side) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.38, 3.25, 3.85), darkSlateMat);
      wall.position.set(side * 1.48, INTERIOR_FLOOR_Y + 1.62, -79.5);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 3.8), brassMat);
      trim.position.set(side * 1.28, INTERIOR_FLOOR_Y + 1.15, -79.5);
      foyerGroup.add(wall, trim);
    });
    const foyerRoof = new THREE.Mesh(new THREE.BoxGeometry(3.34, 0.42, 3.9), ribMat);
    foyerRoof.position.set(0, INTERIOR_FLOOR_Y + 3.28, -79.5);
    foyerGroup.add(foyerRoof);

    const foyerFloorPanel = new THREE.Group();
    foyerFloorPanel.position.set(0, INTERIOR_FLOOR_Y - 0.036, -79.55);
    mountLevel2Asset(
      'floor-panel',
      foyerFloorPanel,
      { scale: [0.62, 0.25, 0.86], castShadow: false, receiveShadow: true },
      isDisposed
    );
    foyerGroup.add(foyerFloorPanel);

    const foyerCeilingPanel = new THREE.Group();
    foyerCeilingPanel.position.set(0, INTERIOR_FLOOR_Y + 3.06, -79.55);
    mountLevel2Asset(
      'ceiling-panel',
      foyerCeilingPanel,
      { scale: [0.62, 0.72, 0.86], anchorTopY: true, castShadow: false, receiveShadow: true },
      isDisposed
    );
    foyerGroup.add(foyerCeilingPanel);

    [-1, 1].forEach((side) => {
      const lpMount = new THREE.Group();
      lpMount.position.set(side * 1.24, INTERIOR_FLOOR_Y + 2.08, -79.45);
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
    blastDoorMount.position.set(0, INTERIOR_FLOOR_Y, INNER_BLAST_DOOR_Z);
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
    exitSign.position.set(0, INTERIOR_FLOOR_Y + 2.95, INNER_BLAST_DOOR_Z - 0.25);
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
    // ZONE 1 — CENTRAL COMMAND ROTUNDA (Twin Flank Consoles + 2 Command Chairs)
    // =========================================================================
    const westConsoleGroup = new THREE.Group();
    westConsoleGroup.position.copy(CONTROL_CONSOLE_W_POS);
    westConsoleGroup.rotation.y = CONTROL_CONSOLE_W_YAW;
    westConsoleGroup.add(
      this.buildTactileConsoleBank(
        darkSlateMat,
        ribMat,
        brassMat,
        mutedAmberTrimMat,
        mutedTealTrimMat
      )
    );
    this.rootGroup.add(westConsoleGroup);

    this.interactiveTargets.push({
      id: 'control_console',
      object: westConsoleGroup,
      worldPos: CONTROL_CONSOLE_W_POS.clone().add(new THREE.Vector3(0, 1.05, 0)),
      radius: 2.35,
      label: 'Inspect Command Console Switches',
    });

    const eastConsoleGroup = new THREE.Group();
    eastConsoleGroup.position.copy(CONTROL_CONSOLE_E_POS);
    eastConsoleGroup.rotation.y = CONTROL_CONSOLE_E_YAW;
    mountFurnitureModel(
      'sci-fi-workstation-desk',
      eastConsoleGroup,
      { scale: 1.02, castShadow: true, receiveShadow: true },
      isDisposed,
      this.buildTactileConsoleBank(
        darkSlateMat,
        ribMat,
        brassMat,
        mutedAmberTrimMat,
        mutedTealTrimMat
      )
    );
    this.rootGroup.add(eastConsoleGroup);

    // 2 Command Chairs cleanly seated facing each bridge console (3.7m open aisle between them)
    [
      { pos: CMD_CHAIR_W_POS, look: CONTROL_CONSOLE_W_POS },
      { pos: CMD_CHAIR_E_POS, look: CONTROL_CONSOLE_E_POS },
    ].forEach((c) => {
      const chairMount = new THREE.Group();
      chairMount.position.copy(c.pos);
      chairMount.lookAt(c.look.x, c.pos.y, c.look.z);
      mountFurnitureModel(
        'sci-fi-command-chair',
        chairMount,
        { scale: 0.76, castShadow: true, receiveShadow: true },
        isDisposed,
        this.buildFallbackChair(deepTealFabricMat, ribMat, brassMat)
      );
      this.rootGroup.add(chairMount);
    });

    // =========================================================================
    // ZONE 2 — PANORAMIC OBSERVATION LOUNGE (North Bay, Unobstructed Window)
    // =========================================================================
    const obsGroup = new THREE.Group();

    const sillLedge = new THREE.Mesh(
      new THREE.RingGeometry(
        OBS_BAY_RADIUS - 0.58,
        OBS_BAY_RADIUS - 0.1,
        40,
        1,
        Math.PI * 0.06,
        Math.PI * 0.88
      ),
      darkSlateMat
    );
    sillLedge.rotation.x = -Math.PI / 2;
    sillLedge.position.set(OBS_BAY_CENTER_X, INTERIOR_FLOOR_Y + 0.88, OBS_BAY_CENTER_Z);
    const sillBrassEdge = new THREE.Mesh(
      new THREE.RingGeometry(
        OBS_BAY_RADIUS - 0.6,
        OBS_BAY_RADIUS - 0.54,
        40,
        1,
        Math.PI * 0.06,
        Math.PI * 0.88
      ),
      brassMat
    );
    sillBrassEdge.rotation.x = -Math.PI / 2;
    sillBrassEdge.position.set(OBS_BAY_CENTER_X, INTERIOR_FLOOR_Y + 0.885, OBS_BAY_CENTER_Z);
    obsGroup.add(sillLedge, sillBrassEdge);

    const lowerWallSkirt = new THREE.Mesh(
      new THREE.CylinderGeometry(
        OBS_BAY_RADIUS - 0.18,
        OBS_BAY_RADIUS - 0.14,
        0.92,
        40,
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
      new THREE.TorusGeometry(OBS_BAY_RADIUS - 0.2, 0.12, 8, 40, Math.PI * 0.94),
      ribMat
    );
    transomRing.rotation.x = -Math.PI / 2;
    transomRing.rotation.z = Math.PI * 0.03;
    transomRing.position.set(OBS_BAY_CENTER_X, INTERIOR_FLOOR_Y + 4.08, OBS_BAY_CENTER_Z);
    obsGroup.add(transomRing);

    const obsCeilingMat = darkSlateMat.clone();
    obsCeilingMat.side = THREE.BackSide;
    const obsCeilingHood = new THREE.Mesh(
      new THREE.SphereGeometry(
        OBS_BAY_RADIUS + 0.25,
        36,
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

    // Curved Observation Sofa facing NNW directly out the panoramic window
    const sofaGroup = new THREE.Group();
    sofaGroup.position.copy(LOUNGE_SOFA_POS);
    sofaGroup.rotation.y = LOUNGE_SOFA_YAW;
    mountFurnitureModel(
      'curved-sci-fi-sofa',
      sofaGroup,
      { scale: 0.78, castShadow: true, receiveShadow: true },
      isDisposed
    );
    obsGroup.add(sofaGroup);

    // Hexagonal Coffee Table properly placed IN FRONT (+Z seat side) of the sofa
    const coffeeTableGroup = new THREE.Group();
    coffeeTableGroup.position.copy(LOUNGE_COFFEE_TABLE_POS);
    coffeeTableGroup.rotation.y = LOUNGE_SOFA_YAW;
    mountFurnitureModel(
      'hexagon-coffee-table',
      coffeeTableGroup,
      { scale: 0.86, castShadow: true, receiveShadow: true },
      isDisposed
    );
    const loungeMug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.035, 0.085, 12),
      ivoryPanelMat
    );
    loungeMug.position.set(0.14, 0.38, 0.04);
    const loungeBook = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.18), walnutMat);
    loungeBook.position.set(-0.14, 0.35, -0.05);
    loungeBook.rotation.y = 0.32;
    coffeeTableGroup.add(loungeMug, loungeBook);
    obsGroup.add(coffeeTableGroup);

    // Companion Lounge Chair (West side of Observation Bay, angled toward window & table)
    const loungeChairMount = new THREE.Group();
    loungeChairMount.position.copy(LOUNGE_CHAIR_W_POS);
    loungeChairMount.rotation.y = LOUNGE_CHAIR_W_YAW;
    mountFurnitureModel(
      'sci-fi-command-chair',
      loungeChairMount,
      { scale: 0.75, castShadow: true, receiveShadow: true },
      isDisposed,
      this.buildFallbackChair(deepTealFabricMat, ribMat, brassMat)
    );
    obsGroup.add(loungeChairMount);

    // Low Brass & Walnut Reading Side-Table + Warm Reading Lamp + Satellite Keepsake (below sill 0.88m!)
    const sideTableGroup = new THREE.Group();
    sideTableGroup.position.copy(LOUNGE_SIDE_TABLE_POS);
    const stCol = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.52, 16), brassMat);
    stCol.position.y = 0.26;
    const stBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.04, 20), darkSlateMat);
    stBase.position.y = 0.02;
    const stTop = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 24), walnutMat);
    stTop.position.y = 0.54;
    const stTrim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.014, 8, 24), brassMat);
    stTrim.rotation.x = Math.PI / 2;
    stTrim.position.y = 0.54;
    // Compact warm reading lamp
    const rLampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.025, 14), brassMat);
    rLampBase.position.set(-0.12, 0.57, -0.06);
    const rLampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8), brassMat);
    rLampStem.position.set(-0.12, 0.68, -0.06);
    const rLampShade = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.12, 16, 1, true), brassMat);
    rLampShade.position.set(-0.1, 0.78, -0.05);
    const rLampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), mutedAmberTrimMat);
    rLampBulb.position.set(-0.1, 0.75, -0.05);
    const satMiniMount = new THREE.Group();
    satMiniMount.position.set(0.11, 0.56, 0.08);
    satMiniMount.rotation.y = 0.45;
    mountLevel2Asset(
      'low-poly-satellite',
      satMiniMount,
      { scale: 0.03, castShadow: true, receiveShadow: true },
      isDisposed
    );
    sideTableGroup.add(stCol, stBase, stTop, stTrim, rLampBase, rLampStem, rLampShade, rLampBulb, satMiniMount);
    obsGroup.add(sideTableGroup);

    this.rootGroup.add(obsGroup);

    this.interactiveTargets.push({
      id: 'resting_window',
      object: sillLedge,
      worldPos: WINDOW_STAND_POS.clone().add(new THREE.Vector3(0, 1.2, -1.8)),
      radius: 2.9,
      label: 'Look Out the Observation Window',
    });

    // =========================================================================
    // ZONE 3 — PRIVATE QUARTERS & STUDY SANCTUARY (West Wing)
    // =========================================================================
    // 3A. Sleeping Alcove (Sleep Pod + Upholstered Acoustic Headboard Pier + Grounded Sconce + Boots)
    const bunkGroup = new THREE.Group();
    bunkGroup.position.copy(RESTING_BUNK_POS);
    bunkGroup.rotation.y = RESTING_BUNK_YAW;
    mountFurnitureModel(
      'sci-fi-sleep-pod-bed',
      bunkGroup,
      { scale: 1.0, castShadow: true, receiveShadow: true },
      isDisposed
    );

    // Upholstered acoustic headboard pier backing the sleep pod (fixes floating sconce!)
    const headboardPier = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.65, 0.16), walnutMat);
    headboardPier.position.set(0, 0.825, -1.2);
    const acousticPad = new THREE.Mesh(new THREE.BoxGeometry(1.32, 1.38, 0.06), deepTealFabricMat);
    acousticPad.position.set(0, 0.85, -1.11);
    const sconceFixture = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.1), brassMat);
    sconceFixture.position.set(-0.46, 1.22, -1.06);
    const sconceGlow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.04), mutedAmberTrimMat);
    sconceGlow.position.set(-0.46, 1.21, -1.01);

    // Folded blanket positioned cleanly at lower mattress foot (clears Glass_Tint canopy!)
    const foldedBlanket = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.07, 0.42), deepTealFabricMat);
    foldedBlanket.position.set(0.0, 0.505, 0.82);

    // EVA Boots neatly beside step of sleep pod
    [-0.14, 0.14].forEach((bx, bi) => {
      const bootSole = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.06, 0.3),
        darkSlateMat
      );
      bootSole.position.set(0.78 + bx, 0.03, 0.48 + bi * 0.04);
      const bootUpper = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.072, 0.22, 10),
        ivoryPanelMat
      );
      bootUpper.position.set(0.78 + bx, 0.16, 0.42 + bi * 0.04);
      bunkGroup.add(bootSole, bootUpper);
    });

    bunkGroup.add(headboardPier, acousticPad, sconceFixture, sconceGlow, foldedBlanket);
    this.rootGroup.add(bunkGroup);

    // 3B. Walnut Study Desk + Hutch + Drawers + Lamp + Props
    const studyGroup = new THREE.Group();
    studyGroup.position.copy(STUDY_DESK_POS);
    studyGroup.rotation.y = STUDY_DESK_YAW;

    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.068, 1.1), walnutMat);
    deskTop.position.y = 0.76;
    deskTop.castShadow = true;
    deskTop.receiveShadow = true;
    const deskTrim = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.024, 1.12), brassMat);
    deskTrim.position.y = 0.73;
    studyGroup.add(deskTop, deskTrim);

    const hutchBack = new THREE.Mesh(new THREE.BoxGeometry(2.25, 1.25, 0.08), darkSlateMat);
    hutchBack.position.set(0, 1.4, -0.49);
    const hutchSideL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.25, 0.28), walnutMat);
    hutchSideL.position.set(-1.12, 1.4, -0.39);
    const hutchSideR = hutchSideL.clone();
    hutchSideR.position.x = 1.12;
    const hutchCap = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.06, 0.32), walnutMat);
    hutchCap.position.set(0, 2.04, -0.39);
    studyGroup.add(hutchBack, hutchSideL, hutchSideR, hutchCap);

    // Personal study books on top cap of hutch (space miniatures moved down to eye-level pedestals)
    [-0.88, -0.78, -0.68, 0.72, 0.82].forEach((bx, bi) => {
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.065, 0.24 + (bi % 2) * 0.04, 0.2),
        bi % 2 === 0 ? deepTealFabricMat : walnutMat
      );
      book.position.set(bx, 2.19 + (bi % 2) * 0.02, -0.39);
      studyGroup.add(book);
    });

    const blotter = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, 0.01, 0.58),
      deepTealFabricMat
    );
    blotter.position.set(0.05, 0.799, 0.05);
    studyGroup.add(blotter);

    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.73, 0.96), ribMat);
    legL.position.set(-1.05, 0.365, 0);
    const pedFrame = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.72, 0.98), walnutMat);
    pedFrame.position.set(0.82, 0.36, -0.02);
    studyGroup.add(legL, pedFrame);

    const upperFace = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.19, 0.06), walnutMat);
    upperFace.position.set(0.82, 0.56, 0.49);
    const upperPull = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.022, 0.03), brassMat);
    upperPull.position.set(0.82, 0.56, 0.53);
    const upperBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.36), darkSlateMat);
    upperBox.position.set(0.82, 0.53, 0.3);
    const upperPocketItem = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.024, 0.18),
      brassMat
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
      deepTealFabricMat
    );
    lowerNoteBook.position.set(0.82, 0.34, 0.31);
    this.props.lowerDrawerPivot.add(lowerFace, lowerPull, lowerBox, lowerNoteBook);
    studyGroup.add(this.props.upperDrawerPivot, this.props.lowerDrawerPivot);

    const deskChairMount = new THREE.Group();
    deskChairMount.position.set(-0.22, 0, 0.94);
    deskChairMount.rotation.y = Math.PI + 0.12;
    mountFurnitureModel(
      'sci-fi-command-chair',
      deskChairMount,
      { scale: 0.74, castShadow: true, receiveShadow: true },
      isDisposed,
      this.buildFallbackChair(deepTealFabricMat, ribMat, walnutMat)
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

    // Desk stationery
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.095, 14), ivoryPanelMat);
    mug.position.set(0.55, 0.84, -0.22);
    const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.005, 0.16, 8), brassMat);
    pen.rotation.z = Math.PI / 2;
    pen.rotation.y = 0.35;
    pen.position.set(0.32, 0.805, 0.16);
    const nb1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.18), darkSlateMat);
    nb1.position.set(-0.78, 0.806, 0.22);
    nb1.rotation.y = 0.12;
    const nb2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.022, 0.17), deepTealFabricMat);
    nb2.position.set(-0.76, 0.83, 0.2);
    nb2.rotation.y = -0.06;
    studyGroup.add(mug, pen, nb1, nb2);

    this.rootGroup.add(studyGroup);

    // Honeycomb Wall Shelf mounted cleanly on SW Study bulkhead bay (zero dead gap!)
    const westHoneycombMount = new THREE.Group();
    westHoneycombMount.position.copy(STUDY_HONEYCOMB_POS);
    westHoneycombMount.rotation.y = STUDY_HONEYCOMB_YAW;
    mountFurnitureModel(
      'honeycomb-wall-shelf',
      westHoneycombMount,
      { scale: 1.0, anchorBackZ: true, castShadow: false, receiveShadow: true },
      isDisposed
    );
    this.rootGroup.add(westHoneycombMount);

    // Interactive Study Desk Props mounted seamlessly from localToWorld coordinates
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
      boardPhoto.group.position.copy(MAGNETIC_BOARD_WORLD_POS).add(
        new THREE.Vector3(Math.sin(STUDY_DESK_YAW) * 0.04, -0.05, Math.cos(STUDY_DESK_YAW) * 0.04)
      );
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, STUDY_DESK_YAW, 0));
      const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
      boardPhoto.group.quaternion.copy(q).multiply(tilt);
      boardPhoto.homePos.copy(boardPhoto.group.position);
      boardPhoto.homeQuat.copy(boardPhoto.group.quaternion);
      this.rootGroup.add(boardPhoto.group);
    }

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
        radius: 1.85,
        label: 'Toggle Brass Desk Lamp',
      },
      {
        id: 'drawer_upper',
        object: upperFace,
        worldPos: STUDY_DRAWER_UPPER_POS.clone(),
        radius: 1.85,
        label: 'Open Upper Desk Drawer',
      },
      {
        id: 'drawer_lower',
        object: lowerFace,
        worldPos: STUDY_DRAWER_LOWER_POS.clone(),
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
        worldPos: MAGNETIC_BOARD_WORLD_POS.clone(),
        radius: 2.35,
        label: 'Inspect Pinned Photograph',
      }
    );

    // =========================================================================
    // ZONE 4 — MEMORY ARCHIVE GALLERY (East Wing: Focal Niche + Tiered Pedestals)
    // =========================================================================
    const archiveGroup = new THREE.Group();
    archiveGroup.position.copy(ARCHIVE_SHELF_POS);
    archiveGroup.rotation.y = ARCHIVE_SHELF_YAW;

    const credenza = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.92, 0.86), walnutMat);
    credenza.position.y = 0.46;
    credenza.castShadow = true;
    credenza.receiveShadow = true;
    const credenzaBrassTrim = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.03, 0.89), brassMat);
    credenzaBrassTrim.position.y = 0.91;
    archiveGroup.add(credenza, credenzaBrassTrim);

    const shelfBack = new THREE.Mesh(new THREE.BoxGeometry(2.62, 1.55, 0.08), darkSlateMat);
    shelfBack.position.set(0, 1.7, -0.37);
    const upperShelf = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.055, 0.44), walnutMat);
    upperShelf.position.set(0, 1.48, -0.15);
    const topShelf = upperShelf.clone();
    topShelf.position.y = 2.35;
    archiveGroup.add(shelfBack, upperShelf, topShelf);

    [-0.82, -0.25, 0.38, 0.88].forEach((bx, bi) => {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.24, 0.34),
        bi % 2 === 0 ? ivoryPanelMat : deepTealFabricMat
      );
      box.position.set(bx, 1.63, -0.15);
      archiveGroup.add(box);
    });

    const archiveHoneycombMount = new THREE.Group();
    archiveHoneycombMount.position.set(0.15, 1.02, -0.32);
    mountFurnitureModel(
      'honeycomb-wall-shelf',
      archiveHoneycombMount,
      { scale: 0.94, anchorBackZ: true, castShadow: false, receiveShadow: true },
      isDisposed
    );
    archiveGroup.add(archiveHoneycombMount);
    this.rootGroup.add(archiveGroup);

    // Tiered Eye-Level Walnut & Brass Display Pedestals (non-linear visual depth!)
    const pedNorth = this.buildArchivePedestal(
      0.98,
      walnutMat,
      darkSlateMat,
      brassMat,
      mutedAmberTrimMat
    );
    pedNorth.position.copy(ARCHIVE_PEDESTAL_N_POS);
    const ringedMiniMount = new THREE.Group();
    ringedMiniMount.position.set(-0.08, 1.0, 0.02);
    ringedMiniMount.rotation.set(0.08, -0.28, 0);
    mountLevel2Asset(
      'low-poly-ringed-planet',
      ringedMiniMount,
      { scale: 0.068, castShadow: true, receiveShadow: true },
      isDisposed
    );
    const landerMiniMount = new THREE.Group();
    landerMiniMount.position.set(0.14, 1.0, -0.1);
    landerMiniMount.rotation.y = 0.25;
    mountLevel2Asset(
      'low-poly-lunar-lander',
      landerMiniMount,
      { scale: 0.048, castShadow: true, receiveShadow: true },
      isDisposed
    );
    pedNorth.add(ringedMiniMount, landerMiniMount);
    this.rootGroup.add(pedNorth);

    const pedSouth = this.buildArchivePedestal(
      1.18,
      walnutMat,
      darkSlateMat,
      brassMat,
      mutedAmberTrimMat
    );
    pedSouth.position.copy(ARCHIVE_PEDESTAL_S_POS);
    const earthMiniMount = new THREE.Group();
    earthMiniMount.position.set(0.0, 1.2, 0.0);
    earthMiniMount.rotation.y = 0.42;
    mountLevel2Asset(
      'low-poly-earth-planet',
      earthMiniMount,
      { scale: 0.082, castShadow: true, receiveShadow: true },
      isDisposed
    );
    pedSouth.add(earthMiniMount);
    this.rootGroup.add(pedSouth);

    // Gallery Reflection Chair
    const archiveChairMount = new THREE.Group();
    archiveChairMount.position.copy(ARCHIVE_CHAIR_POS);
    archiveChairMount.rotation.y = ARCHIVE_CHAIR_YAW;
    mountFurnitureModel(
      'sci-fi-command-chair',
      archiveChairMount,
      { scale: 0.74, castShadow: true, receiveShadow: true },
      isDisposed,
      this.buildFallbackChair(deepTealFabricMat, ribMat, brassMat)
    );
    this.rootGroup.add(archiveChairMount);

    // Archive Interactive Props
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
    // ZONE 5 — ENGINEERING & MAINTENANCE CORNER (South-East Alcove)
    // =========================================================================
    const engGroup = new THREE.Group();
    engGroup.position.copy(ENGINEERING_BENCH_POS);
    engGroup.rotation.y = ENGINEERING_BENCH_YAW;

    const benchTop = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 0.94), ribMat);
    benchTop.position.y = 0.86;
    const benchBody = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.82, 0.84), darkSlateMat);
    benchBody.position.y = 0.41;
    const scopeBox = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.28, 0.34), ivoryPanelMat);
    scopeBox.position.set(-0.58, 1.04, -0.14);
    const scopeScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 0.16),
      mutedTealTrimMat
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
    engStoolMount.position.set(-0.35, 0, 0.8);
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

    // Flush-recessed Floor Grate beneath Engineering Workbench
    const engGrateMount = new THREE.Group();
    engGrateMount.position.set(ENGINEERING_BENCH_POS.x, INTERIOR_FLOOR_Y - 0.042, ENGINEERING_BENCH_POS.z);
    engGrateMount.rotation.y = ENGINEERING_BENCH_YAW;
    mountLevel2Asset(
      'floor-grate',
      engGrateMount,
      { scale: [0.68, 0.22, 0.68], castShadow: false, receiveShadow: true },
      isDisposed
    );
    this.rootGroup.add(engGrateMount);

    // Auxiliary Energy Core on dedicated brass-trimmed service plinth
    const energyCoreMount = new THREE.Group();
    energyCoreMount.position.copy(ENERGY_CORE_POS);
    const corePlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.6, 0.08, 24), darkSlateMat);
    corePlinth.position.y = 0.04;
    const coreBrassRing = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.02, 8, 24), brassMat);
    coreBrassRing.rotation.x = Math.PI / 2;
    coreBrassRing.position.y = 0.08;
    const coreAssetHolder = new THREE.Group();
    coreAssetHolder.position.y = 0.08;
    mountLevel2Asset(
      'energy-core',
      coreAssetHolder,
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
    const coreGlowLight = new THREE.PointLight(HABITAT_PALETTE.mutedTealHex, 0.65, 4.2, 1.8);
    coreGlowLight.position.set(0, 1.15, 0);
    energyCoreMount.add(corePlinth, coreBrassRing, coreAssetHolder, coreGlowLight);
    this.rootGroup.add(energyCoreMount);

    // Consolidated Diagnostic Lab Terminal + Stool inside SE Engineering Alcove
    const engLabGroup = new THREE.Group();
    engLabGroup.position.copy(ENG_LAB_TERMINAL_POS);
    engLabGroup.rotation.y = ENG_LAB_TERMINAL_YAW;
    mountLevel2Asset(
      'lab-terminal',
      engLabGroup,
      { scale: 0.95, castShadow: true, receiveShadow: true },
      isDisposed
    );
    const engLabStool = new THREE.Group();
    engLabStool.position.set(0, 0, 0.74);
    mountFurnitureModel(
      'sci-fi-bar-stool',
      engLabStool,
      { scale: 1.0, castShadow: false, receiveShadow: true },
      isDisposed
    );
    engLabGroup.add(engLabStool);
    this.rootGroup.add(engLabGroup);

    // =========================================================================
    // 5. 3-LAYER RETRO-FUTURISTIC HABITAT LIGHTING
    // =========================================================================
    // Layer 1: Subdued Warm Ambient (low base so zones retain shadow & intimacy)
    this.ambientWarmFill = new THREE.PointLight(0xffe0b8, 1.25, 24, 1.35);
    this.ambientWarmFill.position.set(CONTROL_CENTER_POS.x, INTERIOR_FLOOR_Y + 4.8, CONTROL_CENTER_POS.z);
    this.rootGroup.add(this.ambientWarmFill);

    // Layer 2: Focused Warm Task Pools
    this.cmdTaskLight = new THREE.PointLight(0xffd7a4, 1.05, 8.5, 1.5);
    this.cmdTaskLight.position.set(CONTROL_CENTER_POS.x, INTERIOR_FLOOR_Y + 3.2, CONTROL_CENTER_POS.z - 1.2);
    this.rootGroup.add(this.cmdTaskLight);

    this.archiveLight = new THREE.PointLight(0xffd39a, 1.55, 8.5, 1.5);
    this.archiveLight.position.set(ARCHIVE_SHELF_POS.x - 1.8, INTERIOR_FLOOR_Y + 2.55, ARCHIVE_SHELF_POS.z);
    this.rootGroup.add(this.archiveLight);

    this.loungeReadingLight = new THREE.PointLight(0xffbe76, 1.0, 5.2, 1.6);
    this.loungeReadingLight.position.set(LOUNGE_SIDE_TABLE_POS.x + 0.15, INTERIOR_FLOOR_Y + 1.15, LOUNGE_SIDE_TABLE_POS.z);
    this.rootGroup.add(this.loungeReadingLight);

    this.engineeringLight = new THREE.PointLight(0xf0cca0, 1.3, 7.2, 1.55);
    this.engineeringLight.position.set(ENGINEERING_BENCH_POS.x - 0.85, INTERIOR_FLOOR_Y + 2.25, ENGINEERING_BENCH_POS.z - 0.65);
    this.rootGroup.add(this.engineeringLight);

    this.restingSconceLight = new THREE.PointLight(0xffb56b, 1.15, 6.8, 1.55);
    this.restingSconceLight.position.set(RESTING_BUNK_POS.x + 0.55, INTERIOR_FLOOR_Y + 1.55, RESTING_BUNK_POS.z);
    this.rootGroup.add(this.restingSconceLight);

    // Layer 3 / Observation Bay: Gentle starlight tint so Level 1 Earth/Moon/Aurora stay vivid
    this.windowCoolLight = new THREE.PointLight(0x6d9cd4, 1.15, 14, 1.45);
    this.windowCoolLight.position.set(OBS_BAY_CENTER_X, INTERIOR_FLOOR_Y + 2.8, OBS_BAY_CENTER_Z - 3.6);
    this.rootGroup.add(this.windowCoolLight);
  }

  private buildCurvedPartitionArchitecture(
    darkSlateMat: THREE.Material,
    ribMat: THREE.Material,
    ivoryPanelMat: THREE.Material,
    walnutMat: THREE.Material,
    brassMat: THREE.Material,
    deepTealMat: THREE.Material,
    amberTrimMat: THREE.Material,
    isDisposed: () => boolean
  ) {
    // Curved Partition Bulkhead Segments matching PARTITION_ARC_COLLIDERS
    const arcGeoOuterMat = [ivoryPanelMat, darkSlateMat];
    void arcGeoOuterMat;

    PARTITION_ARC_COLLIDERS.forEach((arc, idx) => {
      const lenTheta = arc.thetaEnd - arc.thetaStart;
      const segs = Math.max(8, Math.round(lenTheta * 16));
      const thickness = arc.outerR - arc.innerR;

      // Build curved wall chord slices smoothly along the true circle R = PARTITION_RING_RADIUS
      for (let i = 0; i < segs; i++) {
        const t0 = arc.thetaStart + (i / segs) * lenTheta;
        const t1 = arc.thetaStart + ((i + 1) / segs) * lenTheta;
        const tm = 0.5 * (t0 + t1);
        const chordLen = 2 * PARTITION_RING_RADIUS * Math.sin((t1 - t0) * 0.5) + 0.03;

        const slice = new THREE.Group();
        slice.position.copy(domePolarToWorld(PARTITION_RING_RADIUS, tm, 0));
        slice.rotation.y = tm;

        const base = new THREE.Mesh(
          new THREE.BoxGeometry(chordLen, 1.02, thickness),
          darkSlateMat
        );
        base.position.y = 0.51;
        const brassRail = new THREE.Mesh(
          new THREE.BoxGeometry(chordLen, 0.045, thickness + 0.04),
          brassMat
        );
        brassRail.position.y = 1.03;

        const upperMat =
          idx === 1 && i % 2 === 0 ? deepTealMat : i % 2 === 0 ? ivoryPanelMat : walnutMat;
        const upper = new THREE.Mesh(
          new THREE.BoxGeometry(chordLen, PARTITION_WALL_HEIGHT - 1.15, thickness - 0.04),
          upperMat
        );
        upper.position.y = 1.05 + (PARTITION_WALL_HEIGHT - 1.15) * 0.5;
        upper.castShadow = true;
        upper.receiveShadow = true;

        const topCap = new THREE.Mesh(
          new THREE.BoxGeometry(chordLen, 0.14, thickness + 0.05),
          ribMat
        );
        topCap.position.y = PARTITION_WALL_HEIGHT - 0.04;

        const cove = new THREE.Mesh(
          new THREE.BoxGeometry(chordLen * 0.92, 0.035, 0.04),
          amberTrimMat
        );
        cove.position.set(0, 0.05, -thickness * 0.5 - 0.01);

        slice.add(base, brassRail, upper, topCap, cove);
        this.rootGroup.add(slice);
      }
    });

    // Single Command Wall-Console recessed cleanly on concave face of SW Partition (Arc 1)
    const wallConMount = new THREE.Group();
    wallConMount.position.copy(domePolarToWorld(PARTITION_RING_RADIUS - 0.14, CMD_WALL_CONSOLE_THETA, 0));
    wallConMount.rotation.y = CMD_WALL_CONSOLE_THETA + Math.PI;
    mountLevel2Asset(
      'wall-console',
      wallConMount,
      { scale: [0.6, 0.9, 0.7], anchorBackZ: true, castShadow: false, receiveShadow: true },
      isDisposed
    );
    this.rootGroup.add(wallConMount);

    // Framed Structural Portal Jambs & Overhead Lintels at every Rotunda Opening
    const portals: { tA: number; tB: number; isEng?: boolean }[] = [
      { tA: -1.79, tB: -1.35 }, // West Quarters Portal
      { tA: 1.48, tB: 1.98 }, // East Archive Portal
      { tA: 0.56, tB: 0.98, isEng: true }, // SE Engineering Portal
      { tA: -0.38, tB: 0.38 }, // South Grand Entrance Portal
    ];
    portals.forEach((p) => {
      const pA = domePolarToWorld(PARTITION_RING_RADIUS, p.tA, 0);
      const pB = domePolarToWorld(PARTITION_RING_RADIUS, p.tB, 0);
      const midTheta = 0.5 * (p.tA + p.tB);
      const span = Math.hypot(pB.x - pA.x, pB.z - pA.z);

      [pA, pB].forEach((pos) => {
        const jamb = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, PARTITION_WALL_HEIGHT + 0.15, 0.44),
          ribMat
        );
        jamb.position.set(pos.x, INTERIOR_FLOOR_Y + (PARTITION_WALL_HEIGHT + 0.15) * 0.5, pos.z);
        jamb.rotation.y = midTheta;
        const jambBrass = new THREE.Mesh(
          new THREE.BoxGeometry(0.05, PARTITION_WALL_HEIGHT - 0.35, 0.48),
          brassMat
        );
        jambBrass.position.set(pos.x, INTERIOR_FLOOR_Y + (PARTITION_WALL_HEIGHT - 0.25) * 0.5, pos.z);
        jambBrass.rotation.y = midTheta;
        this.rootGroup.add(jamb, jambBrass);
      });

      // Overhead portal lintel beam (walkable head clearance = 3.05m!)
      const midX = 0.5 * (pA.x + pB.x);
      const midZ = 0.5 * (pA.z + pB.z);
      const beamYaw = Math.atan2(-(pB.z - pA.z), pB.x - pA.x);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(span + 0.28, 0.65, 0.44), ribMat);
      lintel.position.set(midX, INTERIOR_FLOOR_Y + 3.4, midZ);
      lintel.rotation.y = beamYaw;
      const lintelLight = new THREE.Mesh(
        new THREE.BoxGeometry(span * 0.82, 0.04, 0.18),
        p.isEng ? amberTrimMat : amberTrimMat
      );
      lintelLight.position.set(midX, INTERIOR_FLOOR_Y + 3.06, midZ);
      lintelLight.rotation.y = beamYaw;
      const floorThreshold = new THREE.Mesh(
        new THREE.BoxGeometry(span, 0.006, 0.24),
        brassMat
      );
      floorThreshold.position.set(midX, INTERIOR_FLOOR_Y + 0.003, midZ);
      floorThreshold.rotation.y = beamYaw;
      this.rootGroup.add(lintel, lintelLight, floorThreshold);
    });

    // Radial Structural Walls (Symmetric Flared Entry Gallery + Eng/Archive Divider + Obs Cheeks)
    const radialWalls: {
      x1: number;
      z1: number;
      x2: number;
      z2: number;
      h: number;
      t: number;
      mat: THREE.Material;
    }[] = [
      { x1: -1.48, z1: -81.35, x2: -2.15, z2: -87.5, h: PARTITION_WALL_HEIGHT, t: 0.32, mat: walnutMat },
      { x1: 1.48, z1: -81.35, x2: 2.15, z2: -87.5, h: PARTITION_WALL_HEIGHT, t: 0.32, mat: walnutMat },
      { x1: 5.04, z1: -90.52, x2: 10.36, z2: -88.33, h: PARTITION_WALL_HEIGHT, t: 0.32, mat: ivoryPanelMat },
      { x1: -4.95, z1: -100.4, x2: -4.55, z2: -99.0, h: 4.35, t: 0.42, mat: ribMat },
      { x1: 4.95, z1: -100.4, x2: 4.55, z2: -99.0, h: 4.35, t: 0.42, mat: ribMat },
      { x1: -5.42, z1: -102.9, x2: -5.05, z2: -100.3, h: 4.45, t: 0.5, mat: ribMat },
      { x1: 5.42, z1: -102.9, x2: 5.05, z2: -100.3, h: 4.45, t: 0.5, mat: ribMat },
    ];
    radialWalls.forEach((rw) => {
      const dx = rw.x2 - rw.x1;
      const dz = rw.z2 - rw.z1;
      const len = Math.hypot(dx, dz);
      const yaw = Math.atan2(-dz, dx);
      const cx = 0.5 * (rw.x1 + rw.x2);
      const cz = 0.5 * (rw.z1 + rw.z2);

      const wallGrp = new THREE.Group();
      wallGrp.position.set(cx, INTERIOR_FLOOR_Y, cz);
      wallGrp.rotation.y = yaw;

      const dado = new THREE.Mesh(new THREE.BoxGeometry(len, 1.02, rw.t + 0.02), darkSlateMat);
      dado.position.y = 0.51;
      const body = new THREE.Mesh(new THREE.BoxGeometry(len, rw.h - 1.08, rw.t), rw.mat);
      body.position.y = 1.04 + (rw.h - 1.08) * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(len + 0.04, 0.14, rw.t + 0.06), brassMat);
      cap.position.y = rw.h - 0.04;
      wallGrp.add(dado, body, cap);
      this.rootGroup.add(wallGrp);
    });

    // Overhead Framing Archways for NW & NE Quarters/Archive -> Observation Lounge Walkways (2.63m clear!)
    [
      { x1: -4.55, z1: -99.0, x2: -3.84, z2: -96.47 },
      { x1: 4.55, z1: -99.0, x2: 3.84, z2: -96.47 },
    ].forEach((b) => {
      const dx = b.x2 - b.x1;
      const dz = b.z2 - b.z1;
      const len = Math.hypot(dx, dz);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(len + 0.2, 0.65, 0.42), ribMat);
      beam.position.set(0.5 * (b.x1 + b.x2), INTERIOR_FLOOR_Y + 3.4, 0.5 * (b.z1 + b.z2));
      beam.rotation.y = Math.atan2(-dz, dx);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(len, 0.04, 0.46), brassMat);
      trim.position.set(0.5 * (b.x1 + b.x2), INTERIOR_FLOOR_Y + 3.07, 0.5 * (b.z1 + b.z2));
      trim.rotation.y = beam.rotation.y;
      this.rootGroup.add(beam, trim);
    });

    // Grand North Observation Portal Header Beam
    const northPortalHeader = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.55, 0.52), ribMat);
    northPortalHeader.position.set(0, INTERIOR_FLOOR_Y + 4.32, -100.35);
    const northPortalBrass = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.06, 0.56), brassMat);
    northPortalBrass.position.set(0, INTERIOR_FLOOR_Y + 4.04, -100.35);
    this.rootGroup.add(northPortalHeader, northPortalBrass);
  }

  private buildArchivePedestal(
    height: number,
    walnutMat: THREE.Material,
    slateMat: THREE.Material,
    brassMat: THREE.Material,
    amberTrimMat: THREE.Material
  ): THREE.Group {
    const g = new THREE.Group();
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.44, 0.1, 8), slateMat);
    plinth.position.y = 0.05;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, height - 0.16, 8), walnutMat);
    shaft.position.y = 0.1 + (height - 0.16) * 0.5;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.36, 0.06, 8), slateMat);
    cap.position.y = height - 0.03;
    const brassRing = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.016, 8, 24), brassMat);
    brassRing.rotation.x = Math.PI / 2;
    brassRing.position.y = height - 0.06;
    const accentBand = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.012, 8, 24), amberTrimMat);
    accentBand.rotation.x = Math.PI / 2;
    accentBand.position.y = height - 0.14;
    g.add(plinth, shaft, cap, brassRing, accentBand);
    return g;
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
    return this.blastDoorSlide < 0.35
      ? this.dynamicBoxCollidersWithDoor
      : this.staticBoxColliders;
  }

  public getArcColliders(): readonly CurvedArcCollider2D[] {
    return this.arcColliders;
  }

  public setLightingMood(
    memoryAlpha: number,
    mood: 'warm' | 'nostalgic' | 'gentle' | 'starlight' | null
  ) {
    const warmBoost = mood === 'warm' || mood === 'nostalgic' ? memoryAlpha * 0.45 : 0;
    const starBoost = mood === 'starlight' ? memoryAlpha * 0.65 : 0;
    this.ambientWarmFill.intensity = 1.25 + warmBoost - starBoost * 0.45;
    this.windowCoolLight.intensity = 1.15 + starBoost;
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

    const targetSlide = airlockOpen ? 0.68 : 0;
    this.blastDoorSlide = THREE.MathUtils.damp(this.blastDoorSlide, targetSlide, 7.0, delta);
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
    this.compassTex.dispose();
    this.gaugeTex.dispose();
    this.exitSignTex.dispose();
    disposeObject3DTree(this.rootGroup);
  }
}
