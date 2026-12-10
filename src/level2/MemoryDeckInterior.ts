import * as THREE from 'three';
import { disposeObject3DTree } from '../experiences/utils/proceduralShapes';
import { GalaxyWindowView } from './GalaxyWindowView';
import { InteractiveDeskProps, InteractiveTargetInfo } from './InteractiveDeskProps';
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
  ENGINEERING_BENCH_COLLIDER,
  ENGINEERING_BENCH_POS,
  ENGINEERING_BENCH_YAW,
  HAVEN_BASE_Y,
  INTERIOR_AIRLOCK_EXIT_POS,
  INTERIOR_FLOOR_Y,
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

  // Subtle Reference-1 hexagonal matte deck pattern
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
  ctx.fillStyle = '#141923';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = 'rgba(229, 177, 114, 0.35)';
  ctx.lineWidth = 1.5;
  [48, 86, 124].forEach((rx) => {
    ctx.beginPath();
    ctx.ellipse(256, 128, rx * 1.65, rx * 0.85, 0, 0, Math.PI * 2);
    ctx.stroke();
  });

  ctx.strokeStyle = 'rgba(130, 178, 224, 0.24)';
  ctx.beginPath();
  ctx.moveTo(40, 128);
  ctx.lineTo(472, 128);
  ctx.moveTo(256, 20);
  ctx.lineTo(256, 236);
  ctx.stroke();

  // Subtle brass nodes
  ctx.fillStyle = '#e8b97c';
  [
    [168, 95],
    [256, 128],
    [336, 154],
    [206, 168],
  ].forEach(([x, y]) => {
    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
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

/**
 * Complete 5-Zone Interior of The Memory Deck (Level 2):
 *  - Area A: Central Control Room (oval ivory/slate command table, 5 pedestal chairs, perimeter analog consoles)
 *  - Area B: Memory Workspace / Study Desk (walnut desk, lamp, drawers, diary, photos, letter, mug, pen, board)
 *  - Area C: Personal Archive (shelving, photo boxes, cassette player, calendar, keepsake box)
 *  - Area D: Resting Quarters & Panoramic Observation Window (living galaxy view, cushioned window nook, boots, sconce)
 *  - Area E: Engineering Corner (workbench, oscilloscope, tools, spare hull panels)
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

  private readonly ambientWarmFill: THREE.PointLight;
  private readonly windowCoolLight: THREE.PointLight;
  private readonly restingSconceLight: THREE.PointLight;
  private readonly archiveLight: THREE.PointLight;
  private readonly engineeringLight: THREE.PointLight;

  constructor(private readonly content: MemoryDeckContentData) {
    this.rootGroup.name = 'MemoryDeck_Interior';
    this.props = new InteractiveDeskProps(content);

    this.deckTex = createHexDeckTexture();
    this.walnutTex = createWalnutTexture();
    this.chartTex = createCommandChartTexture();
    this.gaugeTex = createGaugeFaceTexture();

    const hexFloorMat = new THREE.MeshStandardMaterial({
      map: this.deckTex,
      roughness: 0.72,
      metalness: 0.22,
    });
    const ivoryPanelMat = new THREE.MeshStandardMaterial({
      color: 0xd6cfc2,
      roughness: 0.56,
      metalness: 0.14,
    });
    const darkSlateMat = new THREE.MeshStandardMaterial({
      color: 0x242a34,
      roughness: 0.58,
      metalness: 0.36,
    });
    const ribMat = new THREE.MeshStandardMaterial({
      color: 0x3b424f,
      roughness: 0.44,
      metalness: 0.62,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xb78f54,
      roughness: 0.35,
      metalness: 0.76,
    });
    const walnutMat = new THREE.MeshStandardMaterial({
      map: this.walnutTex,
      roughness: 0.55,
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

    // Attach Galaxy Vista behind North Observation Window
    this.rootGroup.add(this.galaxyView.rootGroup);

    // 1. Floor Deck & Stepped Architectural Ceiling / Bulkhead Shell
    const mainFloor = new THREE.Mesh(
      new THREE.CircleGeometry(DOME_MAIN_RADIUS + 0.3, 56),
      hexFloorMat
    );
    mainFloor.rotation.x = -Math.PI / 2;
    mainFloor.position.set(DOME_CENTER_X, INTERIOR_FLOOR_Y, DOME_CENTER_Z);
    mainFloor.receiveShadow = true;
    this.rootGroup.add(mainFloor);

    const obsFloor = new THREE.Mesh(
      new THREE.CircleGeometry(OBS_BAY_RADIUS + 0.3, 36),
      hexFloorMat
    );
    obsFloor.rotation.x = -Math.PI / 2;
    obsFloor.position.set(OBS_BAY_CENTER_X, INTERIOR_FLOOR_Y + 0.002, OBS_BAY_CENTER_Z);
    obsFloor.receiveShadow = true;
    this.rootGroup.add(obsFloor);

    const foyerFloor = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.08, 6.2), hexFloorMat);
    foyerFloor.position.set(0, INTERIOR_FLOOR_Y - 0.03, -82.0);
    foyerFloor.receiveShadow = true;
    this.rootGroup.add(foyerFloor);

    // Inner Curved Dome Wall Shell (skip north observation opening & south airlock doorway!)
    const innerDomeMat = darkSlateMat.clone();
    innerDomeMat.side = THREE.BackSide;
    const innerShell = new THREE.Mesh(
      new THREE.SphereGeometry(
        DOME_MAIN_RADIUS + 0.25,
        48,
        20,
        0,
        Math.PI * 2,
        0,
        Math.PI * 0.48
      ),
      innerDomeMat
    );
    innerShell.scale.set(1, 0.72, 1);
    innerShell.position.set(DOME_CENTER_X, INTERIOR_FLOOR_Y, DOME_CENTER_Z);
    // Wait: we want the north opening clean, so let's mask north window angle via curved bulkhead segments around Main Dome!
    // Instead of solid sphere blocking north bay, build arched overhead ceiling canopy + perimeter bulkhead walls!
    innerShell.geometry.dispose();
    innerDomeMat.dispose();

    // Overhead Architectural Dome Canopy (y >= 4.2m, leaves north bay open cleanly!)
    const canopyMat = darkSlateMat.clone();
    canopyMat.side = THREE.BackSide;
    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(
        DOME_MAIN_RADIUS + 0.2,
        44,
        16,
        0,
        Math.PI * 2,
        0,
        Math.PI * 0.32
      ),
      canopyMat
    );
    canopy.scale.set(1, 0.68, 1);
    canopy.position.set(DOME_CENTER_X, INTERIOR_FLOOR_Y + 0.45, DOME_CENTER_Z);
    this.rootGroup.add(canopy);

    // Ceiling circular light ring (Reference 2 & Preview_1)
    const ceilingRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.2, 0.12, 8, 40),
      ribMat
    );
    ceilingRing.rotation.x = Math.PI / 2;
    ceilingRing.position.set(CONTROL_CENTER_POS.x, INTERIOR_FLOOR_Y + 6.9, CONTROL_CENTER_POS.z);
    this.rootGroup.add(ceilingRing);

    // Perimeter Curved Wall Segments (leaving North bay gap [-46deg..+46deg around -Z] & South Airlock gap)
    for (let s = 0; s < 24; s++) {
      const theta = (s / 24) * Math.PI * 2;
      const wx = DOME_CENTER_X + Math.sin(theta) * (DOME_MAIN_RADIUS + 0.08);
      const wz = DOME_CENTER_Z + Math.cos(theta) * (DOME_MAIN_RADIUS + 0.08);

      // Leave North Observation Bay opening wide open (cos < -0.75)
      if (Math.cos(theta) < -0.72) continue;
      // Leave South Airlock doorway open (cos > 0.94)
      if (Math.cos(theta) > 0.94 && Math.abs(Math.sin(theta)) < 0.25) continue;

      const panelGroup = new THREE.Group();
      panelGroup.position.set(wx, INTERIOR_FLOOR_Y, wz);
      panelGroup.rotation.y = theta;

      const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(3.05, 1.35, 0.28), darkSlateMat);
      lowerWall.position.y = 0.68;
      const midWall = new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.35, 0.24), ivoryPanelMat);
      midWall.position.y = 2.52;
      const upperRib = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.3, 0.36), ribMat);
      upperRib.position.set(-1.45, 2.15, -0.05);
      panelGroup.add(lowerWall, midWall, upperRib);

      // Warm amber vertical wall recess accent on selected east/west panels (Reference 2)
      if (s === 4 || s === 20) {
        const lightStrip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.1, 0.06), amberGlowMat);
        lightStrip.position.set(0, 2.45, -0.14);
        panelGroup.add(lightStrip);
      }

      this.rootGroup.add(panelGroup);
    }

    // South Airlock Inner Bulkhead Frame + Return Trigger
    const innerDoorFrame = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.95, 0.35), ribMat);
    innerDoorFrame.position.set(0, INTERIOR_FLOOR_Y + 1.48, -81.1);
    const innerDoorLeaf = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.6, 0.16), darkSlateMat);
    innerDoorLeaf.position.set(0, INTERIOR_FLOOR_Y + 1.32, -80.95);
    const exitBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.08), amberGlowMat);
    exitBeacon.position.set(0, INTERIOR_FLOOR_Y + 2.7, -80.85);
    this.rootGroup.add(innerDoorFrame, innerDoorLeaf, exitBeacon);

    this.interactiveTargets.push({
      id: 'airlock_exit',
      object: innerDoorLeaf,
      worldPos: INTERIOR_AIRLOCK_EXIT_POS.clone().add(new THREE.Vector3(0, 1.2, 0)),
      radius: 2.3,
      label: 'Exit Airlock to Asteroid Surface',
    });

    // =========================================================================
    // AREA A — CENTRAL CONTROL ROOM (Reference 2 Oval Command Table + 5 Chairs)
    // =========================================================================
    const controlGroup = new THREE.Group();
    controlGroup.position.set(CONTROL_CENTER_POS.x, INTERIOR_FLOOR_Y, CONTROL_CENTER_POS.z);

    // 2-tier circular stepped platform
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

    // Oval Ivory/Slate Command Table (Reference 2)
    const tablePedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.35, 0.72, 24),
      darkSlateMat
    );
    tablePedestal.scale.set(1.45, 1, 0.78);
    tablePedestal.position.y = 0.44;
    controlGroup.add(tablePedestal);

    const tableApron = new THREE.Mesh(
      new THREE.CylinderGeometry(1.96, 1.88, 0.14, 36),
      ivoryPanelMat
    );
    tableApron.scale.set(1, 1, 0.58);
    tableApron.position.y = 0.84;
    tableApron.castShadow = true;
    tableApron.receiveShadow = true;
    controlGroup.add(tableApron);

    const tableRecess = new THREE.Mesh(
      new THREE.PlaneGeometry(2.55, 1.25),
      new THREE.MeshBasicMaterial({ map: this.chartTex })
    );
    tableRecess.rotation.x = -Math.PI / 2;
    tableRecess.position.y = 0.916;
    controlGroup.add(tableRecess);

    const tableGlowRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.38, 0.022, 8, 36),
      amberGlowMat
    );
    tableGlowRing.rotation.x = Math.PI / 2;
    tableGlowRing.scale.set(1, 0.56, 1);
    tableGlowRing.position.y = 0.915;
    controlGroup.add(tableGlowRing);

    // 5 Swivel Pedestal Chairs around Oval Command Table
    const chairAngles = [0.45, 1.45, 2.55, -2.35, -0.65];
    chairAngles.forEach((ang, idx) => {
      const cx = Math.cos(ang) * 2.55;
      const cz = Math.sin(ang) * 1.65;
      const chair = this.buildSwivelChair(fabricCharcoalMat, ribMat, ivoryPanelMat);
      chair.position.set(cx, 0.11, cz);
      chair.lookAt(0, 0.11, 0);
      controlGroup.add(chair);

      this.circleColliders.push({
        id: `cmd_chair_${idx}`,
        x: CONTROL_CENTER_POS.x + cx,
        z: CONTROL_CENTER_POS.z + cz,
        radius: 0.38,
      });
    });

    this.rootGroup.add(controlGroup);
    this.boxColliders.push(CENTRAL_TABLE_COLLIDER);

    // Perimeter Tactile Control Console Banks (SW & SE arcs)
    [
      { pos: CONTROL_CONSOLE_SW_POS, yaw: 0.62, id: 'sw' },
      { pos: CONTROL_CONSOLE_SE_POS, yaw: -0.62, id: 'se' },
    ].forEach((con, idx) => {
      const cGroup = this.buildTactileConsoleBank(darkSlateMat, ribMat, brassMat, amberGlowMat, coolGlowMat);
      cGroup.position.set(con.pos.x, INTERIOR_FLOOR_Y, con.pos.z);
      cGroup.rotation.y = con.yaw;
      this.rootGroup.add(cGroup);

      this.boxColliders.push({
        id: `console_${con.id}`,
        cx: con.pos.x,
        cz: con.pos.z,
        halfW: 1.1,
        halfD: 0.45,
        yaw: con.yaw,
      });

      if (idx === 0) {
        this.interactiveTargets.push({
          id: 'control_console',
          object: cGroup,
          worldPos: con.pos.clone().add(new THREE.Vector3(0, 1.05, 0)),
          radius: 2.1,
          label: 'Inspect Control Console Switches',
        });
      }
    });

    // =========================================================================
    // AREA B — MEMORY WORKSPACE / STUDY DESK (West Side)
    // =========================================================================
    const studyGroup = new THREE.Group();
    studyGroup.position.set(STUDY_DESK_POS.x, INTERIOR_FLOOR_Y, STUDY_DESK_POS.z);
    studyGroup.rotation.y = STUDY_DESK_YAW;

    // Walnut Desktop Slab + Legs + Pull-Out Drawers
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.07, 1.08), walnutMat);
    deskTop.position.y = 0.76;
    deskTop.castShadow = true;
    deskTop.receiveShadow = true;
    studyGroup.add(deskTop);

    // Desk leather blotter pad
    const blotter = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.008, 0.56),
      new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.85 })
    );
    blotter.position.set(0.05, 0.799, 0.05);
    studyGroup.add(blotter);

    // Left steel leg frame + Right drawer pedestal
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.73, 0.96), ribMat);
    legL.position.set(-1.05, 0.365, 0);
    const pedFrame = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.72, 0.98), walnutMat);
    pedFrame.position.set(0.82, 0.36, -0.02);
    studyGroup.add(legL, pedFrame);

    // Pull-out Drawers (attached to props pivots!)
    const upperFace = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.19, 0.06), walnutMat);
    upperFace.position.set(0.82, 0.56, 0.49);
    const upperPull = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.022, 0.03), brassMat);
    upperPull.position.set(0.82, 0.56, 0.53);
    const upperPocketItem = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.02, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xc29e65, roughness: 0.6 })
    );
    upperPocketItem.position.set(0.82, 0.52, 0.34);
    this.props.upperDrawerPivot.add(upperFace, upperPull, upperPocketItem);

    const lowerFace = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.24, 0.06), walnutMat);
    lowerFace.position.set(0.82, 0.28, 0.49);
    const lowerPull = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.022, 0.03), brassMat);
    lowerPull.position.set(0.82, 0.28, 0.53);
    this.props.lowerDrawerPivot.add(lowerFace, lowerPull);

    studyGroup.add(this.props.upperDrawerPivot, this.props.lowerDrawerPivot);

    // Desk Chair tucked gently in front (+Z local)
    const deskChair = this.buildSwivelChair(cushionOchreMat, ribMat, walnutMat);
    deskChair.position.set(-0.22, 0, 0.85);
    deskChair.rotation.y = Math.PI;
    studyGroup.add(deskChair);

    // Articulated Brass Desk Lamp
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.035, 16), brassMat);
    lampBase.position.set(-0.82, 0.815, -0.25);
    const lampArm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.36, 8), brassMat);
    lampArm1.position.set(-0.84, 0.98, -0.25);
    lampArm1.rotation.z = 0.18;
    const lampShade = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.16, 18, 1, true),
      brassMat
    );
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

    // Ceramic Coffee Mug & Brass Pen
    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.038, 0.095, 14),
      new THREE.MeshStandardMaterial({ color: 0xccb89e, roughness: 0.48 })
    );
    mug.position.set(0.55, 0.84, -0.22);
    const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.005, 0.16, 8), brassMat);
    pen.rotation.z = Math.PI / 2;
    pen.rotation.y = 0.35;
    pen.position.set(0.32, 0.805, 0.16);
    studyGroup.add(mug, pen);

    // Place Diary, Letter, Photo 1, and Desk Cassette in world coordinates on desktop
    this.props.diaryGroup.position.copy(STUDY_DIARY_WORLD_POS);
    this.props.diaryGroup.rotation.y = STUDY_DESK_YAW;
    this.rootGroup.add(this.props.diaryGroup);

    this.props.letterGroup.position.copy(STUDY_LETTER_WORLD_POS);
    this.props.letterGroup.rotation.y = STUDY_DESK_YAW - 0.16;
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

    // Magnetic Note Board mounted on West bulkhead wall
    const boardMesh = this.props.createMagneticBoardMesh(content.magneticNotes);
    boardMesh.position.copy(MAGNETIC_BOARD_WORLD_POS);
    boardMesh.rotation.y = STUDY_DESK_YAW;
    this.rootGroup.add(boardMesh);

    const boardPhoto = this.props.photos.get('photo_observatory_hill');
    if (boardPhoto) {
      boardPhoto.group.position.copy(MAGNETIC_BOARD_WORLD_POS).add(new THREE.Vector3(0.1, -0.08, 0.05));
      boardPhoto.group.rotation.set(Math.PI / 2, 0, STUDY_DESK_YAW);
      // Orient neatly upright on magnetic board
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
        radius: 1.7,
        label: 'Read Personal Diary',
      },
      {
        id: 'letter',
        object: this.props.letterGroup,
        worldPos: STUDY_LETTER_WORLD_POS.clone(),
        radius: 1.6,
        label: 'Read Folded Letter',
      },
      {
        id: 'photo_city_rain',
        object: deskPhoto ? deskPhoto.group : studyGroup,
        worldPos: STUDY_PHOTO_WORLD_POS.clone(),
        radius: 1.5,
        label: 'Inspect Photograph · Harbor Rain',
      },
      {
        id: 'desk_lamp',
        object: lampShade,
        worldPos: STUDY_LAMP_WORLD_POS.clone(),
        radius: 1.65,
        label: 'Toggle Brass Desk Lamp',
      },
      {
        id: 'drawer_upper',
        object: upperFace,
        worldPos: STUDY_DESK_POS.clone().add(new THREE.Vector3(0.4, 0.6, 0.6)),
        radius: 1.75,
        label: 'Open Upper Desk Drawer',
      },
      {
        id: 'drawer_lower',
        object: lowerFace,
        worldPos: STUDY_DESK_POS.clone().add(new THREE.Vector3(0.4, 0.3, 0.6)),
        radius: 1.75,
        label: 'Open Lower Desk Drawer',
      },
      {
        id: 'cassette_desk',
        object: deskCassette,
        worldPos: STUDY_CASSETTE_WORLD_POS.clone(),
        radius: 1.65,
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
        radius: 2.25,
        label: 'Inspect Pinned Photograph',
      }
    );

    // =========================================================================
    // AREA C — PERSONAL ARCHIVE (East Side)
    // =========================================================================
    const archiveGroup = new THREE.Group();
    archiveGroup.position.set(ARCHIVE_SHELF_POS.x, INTERIOR_FLOOR_Y, ARCHIVE_SHELF_POS.z);
    archiveGroup.rotation.y = ARCHIVE_SHELF_YAW;

    const credenza = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.92, 0.86), walnutMat);
    credenza.position.y = 0.46;
    credenza.castShadow = true;
    credenza.receiveShadow = true;
    archiveGroup.add(credenza);

    // Upper shelving frame + archival photo boxes
    const shelfBack = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.35, 0.08), darkSlateMat);
    shelfBack.position.set(0, 1.62, -0.35);
    const upperShelf = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.06, 0.48), walnutMat);
    upperShelf.position.set(0, 1.56, -0.14);
    const topShelf = upperShelf.clone();
    topShelf.position.y = 2.15;
    archiveGroup.add(shelfBack, upperShelf, topShelf);

    [-0.75, -0.22, 0.42, 0.9].forEach((bx, bi) => {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.24, 0.34),
        bi % 2 === 0 ? ivoryPanelMat : fabricCharcoalMat
      );
      box.position.set(bx, 1.71, -0.14);
      archiveGroup.add(box);
    });

    this.rootGroup.add(archiveGroup);
    this.boxColliders.push(ARCHIVE_SHELF_COLLIDER);

    this.props.keepsakeBoxGroup.position.copy(ARCHIVE_KEEPSAKE_WORLD_POS);
    this.props.keepsakeBoxGroup.rotation.y = ARCHIVE_SHELF_YAW;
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
        radius: 1.75,
        label: 'Open Brass Keepsake Box',
      },
      {
        id: 'photo_window_two_mugs',
        object: archivePhoto ? archivePhoto.group : archiveGroup,
        worldPos: ARCHIVE_PHOTO_WORLD_POS.clone(),
        radius: 1.7,
        label: 'Inspect Photograph · North Window',
      },
      {
        id: 'archive_cassette',
        object: archiveCassette,
        worldPos: ARCHIVE_CASSETTE_WORLD_POS.clone(),
        radius: 1.75,
        label: 'Play Tape 02 · Night Window',
      },
      {
        id: 'archive_calendar',
        object: calendarMesh,
        worldPos: ARCHIVE_CALENDAR_WORLD_POS.clone(),
        radius: 2.3,
        label: 'Examine Wall Calendar',
      }
    );

    // =========================================================================
    // AREA D — RESTING QUARTERS & PANORAMIC OBSERVATION WINDOW (North Bay)
    // =========================================================================
    const obsGroup = new THREE.Group();

    // Multi-frame beveled Panoramic Window Sill & Heavy Mullions (Reference 1)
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
        0.88,
        36,
        1,
        true,
        Math.PI * 0.56,
        Math.PI * 0.88
      ),
      darkSlateMat
    );
    lowerWallSkirt.material.side = THREE.BackSide;
    lowerWallSkirt.position.set(OBS_BAY_CENTER_X, INTERIOR_FLOOR_Y + 0.44, OBS_BAY_CENTER_Z);
    obsGroup.add(lowerWallSkirt);

    const transomRing = new THREE.Mesh(
      new THREE.TorusGeometry(OBS_BAY_RADIUS - 0.2, 0.1, 8, 36, Math.PI * 0.88),
      ribMat
    );
    transomRing.rotation.x = -Math.PI / 2;
    transomRing.rotation.z = Math.PI * 0.06;
    transomRing.position.set(OBS_BAY_CENTER_X, INTERIOR_FLOOR_Y + 4.05, OBS_BAY_CENTER_Z);
    obsGroup.add(transomRing);

    const mullionAngles = [0.22, 0.72, 1.24, 1.9, 2.42, 2.92];
    mullionAngles.forEach((ma) => {
      const mx = OBS_BAY_CENTER_X + Math.cos(ma) * (OBS_BAY_RADIUS - 0.22);
      const mz = OBS_BAY_CENTER_Z - Math.sin(ma) * (OBS_BAY_RADIUS - 0.22);
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.1, 0.24), ribMat);
      mullion.position.set(mx, INTERIOR_FLOOR_Y + 2.05, mz);
      mullion.rotation.y = Math.PI * 0.5 - ma;
      obsGroup.add(mullion);
    });

    // Built-In Cushioned Resting Bunk / Reading Nook (Reference 1!)
    const bunkGroup = new THREE.Group();
    bunkGroup.position.set(RESTING_BUNK_POS.x, INTERIOR_FLOOR_Y, RESTING_BUNK_POS.z);
    bunkGroup.rotation.y = RESTING_BUNK_YAW;

    const bunkBase = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.42, 1.28), walnutMat);
    bunkBase.position.y = 0.21;
    bunkBase.castShadow = true;
    bunkBase.receiveShadow = true;

    const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.16, 1.18), fabricCharcoalMat);
    mattress.position.y = 0.5;
    mattress.receiveShadow = true;

    const foldedBlanket = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.08, 1.12), cushionOchreMat);
    foldedBlanket.position.set(0.68, 0.61, 0);

    const pillow1 = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.66), ivoryPanelMat);
    pillow1.position.set(-0.88, 0.64, -0.18);
    pillow1.rotation.z = -0.22;

    const pillow2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.52), cushionOchreMat);
    pillow2.position.set(-0.76, 0.64, 0.28);
    pillow2.rotation.z = -0.16;

    // Warm reading sconce & personal mug on side shelf
    const sconceFixture = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.16), brassMat);
    sconceFixture.position.set(-1.18, 1.05, -0.45);
    const sconceGlow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.12), amberGlowMat);
    sconceGlow.position.set(-1.15, 1.02, -0.45);

    // Pair of resting EVA boots neatly placed on the floor beside the bunk (Reference 1!)
    [-0.14, 0.14].forEach((bx, bi) => {
      const bootSole = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.06, 0.3),
        new THREE.MeshStandardMaterial({ color: 0x20242c, roughness: 0.9 })
      );
      bootSole.position.set(0.25 + bx, 0.03, 0.84 + bi * 0.04);
      const bootUpper = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.072, 0.22, 10),
        ivoryPanelMat
      );
      bootUpper.position.set(0.25 + bx, 0.16, 0.78 + bi * 0.04);
      bunkGroup.add(bootSole, bootUpper);
    });

    bunkGroup.add(
      bunkBase,
      mattress,
      foldedBlanket,
      pillow1,
      pillow2,
      sconceFixture,
      sconceGlow
    );
    obsGroup.add(bunkGroup);
    this.rootGroup.add(obsGroup);
    this.boxColliders.push(RESTING_BUNK_COLLIDER);

    this.interactiveTargets.push({
      id: 'resting_window',
      object: sillLedge,
      worldPos: WINDOW_STAND_POS.clone().add(new THREE.Vector3(0, 1.2, -1.8)),
      radius: 2.9,
      label: 'Look Out the Observation Window',
    });

    // =========================================================================
    // AREA E — ENGINEERING CORNER (South-East, Environmental Texture Only)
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
    const sparePlate = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.04, 0.55), ribMat);
    sparePlate.position.set(0.45, 0.92, 0.08);
    sparePlate.rotation.y = 0.18;
    const conduitCoil = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.035, 8, 20), brassMat);
    conduitCoil.rotation.x = Math.PI / 2;
    conduitCoil.position.set(0.82, 0.92, -0.12);

    engGroup.add(benchTop, benchBody, scopeBox, scopeScreen, toolRack, sparePlate, conduitCoil);
    this.rootGroup.add(engGroup);
    this.boxColliders.push(ENGINEERING_BENCH_COLLIDER);

    // =========================================================================
    // CURATED INTERIOR LIGHTING (Warm Amber Study/Control vs Cool Window Starlight)
    // =========================================================================
    this.ambientWarmFill = new THREE.PointLight(0xffcb8c, 2.2, 19, 1.4);
    this.ambientWarmFill.position.set(CONTROL_CENTER_POS.x, INTERIOR_FLOOR_Y + 4.4, CONTROL_CENTER_POS.z);
    this.rootGroup.add(this.ambientWarmFill);

    this.windowCoolLight = new THREE.PointLight(0x74a3de, 2.8, 17, 1.35);
    this.windowCoolLight.position.set(OBS_BAY_CENTER_X, INTERIOR_FLOOR_Y + 2.8, OBS_BAY_CENTER_Z - 3.6);
    this.rootGroup.add(this.windowCoolLight);

    this.restingSconceLight = new THREE.PointLight(0xffb56b, 1.75, 7.5, 1.5);
    this.restingSconceLight.position.set(RESTING_BUNK_POS.x - 0.8, INTERIOR_FLOOR_Y + 1.35, RESTING_BUNK_POS.z);
    this.rootGroup.add(this.restingSconceLight);

    this.archiveLight = new THREE.PointLight(0xffcf94, 1.9, 9.5, 1.5);
    this.archiveLight.position.set(ARCHIVE_SHELF_POS.x - 1.1, INTERIOR_FLOOR_Y + 2.4, ARCHIVE_SHELF_POS.z);
    this.rootGroup.add(this.archiveLight);

    this.engineeringLight = new THREE.PointLight(0xeec08c, 1.45, 7.5, 1.6);
    this.engineeringLight.position.set(ENGINEERING_BENCH_POS.x - 0.5, INTERIOR_FLOOR_Y + 2.1, ENGINEERING_BENCH_POS.z);
    this.rootGroup.add(this.engineeringLight);
  }

  private buildSwivelChair(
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

    // Tactile toggle switches & illuminated button caps
    for (let i = -3; i <= 3; i++) {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.06), i % 2 === 0 ? amberMat : coolMat);
      sw.position.set(i * 0.24, 0.98, 0.08);
      g.add(sw);
    }

    // 3 Analog Dial Gauges with animated needles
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

  public setLightingMood(memoryAlpha: number, mood: 'warm' | 'nostalgic' | 'gentle' | 'starlight' | null) {
    const warmBoost = mood === 'warm' || mood === 'nostalgic' ? memoryAlpha * 0.55 : 0;
    const starBoost = mood === 'starlight' ? memoryAlpha * 0.75 : 0;
    this.ambientWarmFill.intensity = 2.2 + warmBoost - starBoost * 0.65;
    this.windowCoolLight.intensity = 2.8 + starBoost;
  }

  public update(delta: number, elapsed: number, tapePlaying: boolean, memoryAlpha = 0) {
    if (!this.rootGroup.visible) return;
    this.galaxyView.update(elapsed, memoryAlpha);
    this.props.update(delta, elapsed, tapePlaying);
  }

  public dispose() {
    this.galaxyView.dispose();
    this.props.dispose();
    this.deckTex.dispose();
    this.walnutTex.dispose();
    this.chartTex.dispose();
    this.gaugeTex.dispose();
    disposeObject3DTree(this.rootGroup);
  }
}
