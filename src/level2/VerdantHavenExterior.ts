import * as THREE from 'three';
import { assetManager } from '../services/assetManager';
import {
  createSoftGlowTexture,
  disposeObject3DTree,
} from '../experiences/utils/proceduralShapes';

export const HAVEN_CENTER_Z = -89.0;
export const HAVEN_BASE_Y = 4.2;
export const HAVEN_WALK_RADIUS = 27.0;

export const GREENHOUSE_CENTER_X = 0.0;
export const GREENHOUSE_CENTER_Z = -90.5;
export const GREENHOUSE_DOME_RADIUS = 9.4;

export const AIRLOCK_TRIGGER_POS = new THREE.Vector3(0, HAVEN_BASE_Y, -77.6);
export const AIRLOCK_ENTRY_POS = new THREE.Vector3(0, HAVEN_BASE_Y, -82.6);

interface CircleCollider {
  x: number;
  z: number;
  radius: number;
}

export interface LockedSectorDoorInfo {
  id: string;
  title: string;
  subtitle: string;
  triggerPos: THREE.Vector3;
  ledMat: THREE.MeshStandardMaterial;
  shakeTimer: number;
  doorGroup: THREE.Group;
  basePos: THREE.Vector3;
}

function createInflatableFabricTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e7ebf0';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 64) {
    const grad = ctx.createLinearGradient(0, y, 0, y + 64);
    grad.addColorStop(0, 'rgba(130, 142, 160, 0.34)');
    grad.addColorStop(0.18, 'rgba(255, 255, 255, 0.42)');
    grad.addColorStop(0.82, 'rgba(232, 236, 244, 0.15)');
    grad.addColorStop(1, 'rgba(120, 134, 152, 0.38)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, 512, 64);

    ctx.strokeStyle = 'rgba(95, 108, 128, 0.48)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  for (let x = 0; x < 512; x += 64) {
    ctx.strokeStyle = 'rgba(105, 118, 136, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(56, 142, 124, 0.72)';
  ctx.fillRect(0, 412, 512, 18);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function createSolarCellTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#112242';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#4f7cac';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 256; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStationSignTexture(
  title: string,
  subtitle: string,
  accentColor = '#6ec49c'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#18222d';
  ctx.fillRect(0, 0, 512, 160);

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.fillStyle = '#e09f3e';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(20, 22 + i * 32, 16, 18);
  }

  ctx.fillStyle = '#f2f7f4';
  ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(title, 56, 66);

  ctx.fillStyle = accentColor;
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.fillText(subtitle, 56, 110);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Asteroid 2 ("The Verdant Haven") exterior terrain, drifting lunar regolith dust,
 * modular inflatable botanical research station, northern panoramic conservatory shell,
 * main entrance airlock, and locked future-level airlock doors.
 */
export class VerdantHavenExterior {
  public readonly rootGroup = new THREE.Group();
  public readonly walkableGroundMeshes: THREE.Mesh[] = [];

  private readonly colliders: CircleCollider[] = [];
  private readonly terrainMat: THREE.MeshStandardMaterial;
  private readonly fabricTex: THREE.CanvasTexture;
  private readonly solarTex: THREE.CanvasTexture;
  private readonly signTex: THREE.CanvasTexture;
  private readonly lockedSignTextures: THREE.CanvasTexture[] = [];
  private readonly dustTex: THREE.CanvasTexture;

  private readonly airlockLeftDoor: THREE.Mesh;
  private readonly airlockRightDoor: THREE.Mesh;
  private readonly airlockLedMat: THREE.MeshStandardMaterial;
  private readonly greenhouseWindowLight: THREE.PointLight;
  private readonly commsBeaconMat: THREE.MeshBasicMaterial;
  private readonly distantRocksGroup = new THREE.Group();
  private readonly dustPoints: THREE.Points;
  private readonly dustBasePos: Float32Array;
  private readonly lockedDoors: LockedSectorDoorInfo[] = [];

  private doorOpenProgress = 0;
  private targetDoorOpen = false;
  private disposed = false;

  constructor(isSoftwareGl: boolean, maxAniso: number) {
    this.rootGroup.name = 'verdant_haven_exterior';
    this.rootGroup.visible = false;

    this.fabricTex = createInflatableFabricTexture();
    this.fabricTex.anisotropy = Math.min(4, maxAniso);
    this.solarTex = createSolarCellTexture();
    this.signTex = createStationSignTexture(
      'VH-02 · THE VERDANT HAVEN',
      'BOTANICAL RESEARCH BIODOME'
    );
    this.dustTex = createSoftGlowTexture(64);

    // 1. Asteroid 2 Rocky Regolith Terrain (radius 28.5 centered at -89 so southern landing stays -60.5 and northern conservatory extends cleanly to -108)
    const islandGeo = new THREE.CylinderGeometry(28.5, 22.8, 7.2, 60, 10);
    const posAttr = islandGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const lx = posAttr.getX(i);
      const ly = posAttr.getY(i);
      const lz = posAttr.getZ(i);
      const worldX = lx;
      const worldZ = lz + HAVEN_CENTER_Z;
      if (ly > 2.2) {
        posAttr.setY(i, ly + this.computeTerrainOffsetY(worldX, worldZ));
      } else {
        const crag =
          Math.sin(lx * 0.42) * Math.cos(lz * 0.36) * 1.15 +
          Math.sin(lx * 0.19 - lz * 0.24) * 0.85;
        posAttr.setY(i, ly + crag);
      }
    }
    islandGeo.computeVertexNormals();

    this.terrainMat = new THREE.MeshStandardMaterial({
      color: 0x9aa0a8,
      roughness: 0.92,
      metalness: 0.06,
    });
    const asteroidMesh = new THREE.Mesh(islandGeo, this.terrainMat);
    asteroidMesh.position.set(0, HAVEN_BASE_Y - 3.6, HAVEN_CENTER_Z);
    asteroidMesh.receiveShadow = !isSoftwareGl;
    this.rootGroup.add(asteroidMesh);
    this.walkableGroundMeshes.push(asteroidMesh);

    assetManager
      .loadPbrTextureSet('/assets/textures/moon_01', 'moon_01', 5, Math.min(4, maxAniso))
      .then((pbr) => {
        if (!pbr || this.disposed) return;
        this.terrainMat.map = pbr.map;
        this.terrainMat.normalMap = pbr.normalMap;
        this.terrainMat.normalScale.set(0.85, 0.85);
        this.terrainMat.roughnessMap = pbr.roughnessMap;
        this.terrainMat.color.setHex(0xb8bcc2);
        this.terrainMat.needsUpdate = true;
      });

    // Walkable stone walkway slabs from pathway landing to airlock
    const pathSlabMat = new THREE.MeshStandardMaterial({
      color: 0x626a75,
      roughness: 0.78,
      metalness: 0.16,
    });
    for (let i = 0; i < 6; i++) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 2.2), pathSlabMat);
      slab.position.set(0, HAVEN_BASE_Y + 0.04, -63.0 - i * 2.55);
      slab.receiveShadow = true;
      this.rootGroup.add(slab);
      this.walkableGroundMeshes.push(slab);
    }

    // 2. Architectural Materials
    const inflatableMat = new THREE.MeshStandardMaterial({
      color: 0xf0f2f5,
      map: this.fabricTex,
      roughness: 0.62,
      metalness: 0.08,
    });
    const compositeWallMat = new THREE.MeshStandardMaterial({
      color: 0xdce1e8,
      roughness: 0.48,
      metalness: 0.22,
    });
    const structuralSteelMat = new THREE.MeshStandardMaterial({
      color: 0x454f5e,
      roughness: 0.36,
      metalness: 0.74,
    });
    const rubberSealMat = new THREE.MeshStandardMaterial({
      color: 0x20252c,
      roughness: 0.88,
      metalness: 0.05,
    });
    const domeGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xd9f5ec,
      roughness: 0.12,
      metalness: 0.04,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    // 3. Main Greenhouse Biodome Shell
    const domeGroup = new THREE.Group();
    domeGroup.position.set(GREENHOUSE_CENTER_X, HAVEN_BASE_Y, GREENHOUSE_CENTER_Z);
    this.rootGroup.add(domeGroup);

    const baseCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(
        GREENHOUSE_DOME_RADIUS + 0.35,
        GREENHOUSE_DOME_RADIUS + 0.65,
        1.15,
        36,
        1,
        true
      ),
      compositeWallMat
    );
    baseCollar.position.y = 0.56;
    domeGroup.add(baseCollar);

    const thermalRing = new THREE.Mesh(
      new THREE.TorusGeometry(GREENHOUSE_DOME_RADIUS + 0.35, 0.26, 12, 42),
      inflatableMat
    );
    thermalRing.rotation.x = Math.PI / 2;
    thermalRing.position.y = 1.1;
    domeGroup.add(thermalRing);

    const glassShell = new THREE.Mesh(
      new THREE.SphereGeometry(
        GREENHOUSE_DOME_RADIUS,
        36,
        18,
        0,
        Math.PI * 2,
        0,
        Math.PI * 0.48
      ),
      domeGlassMat
    );
    glassShell.position.y = 1.0;
    domeGroup.add(glassShell);

    const ribCount = 12;
    for (let i = 0; i < ribCount; i++) {
      const a = (i / ribCount) * Math.PI * 2;
      const rib = new THREE.Mesh(
        new THREE.TorusGeometry(GREENHOUSE_DOME_RADIUS + 0.05, 0.09, 8, 28, Math.PI),
        structuralSteelMat
      );
      rib.position.y = 1.0;
      rib.rotation.y = a;
      domeGroup.add(rib);
    }

    [2.7, 5.4, 7.9].forEach((ringY) => {
      const dy = ringY - 1.0;
      const r = Math.sqrt(
        Math.max(0.5, GREENHOUSE_DOME_RADIUS * GREENHOUSE_DOME_RADIUS - dy * dy)
      );
      const hRing = new THREE.Mesh(
        new THREE.TorusGeometry(r + 0.05, 0.075, 8, 42),
        structuralSteelMat
      );
      hRing.rotation.x = Math.PI / 2;
      hRing.position.y = ringY;
      domeGroup.add(hRing);
    });

    const apexRing = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.75, 0.45, 20),
      structuralSteelMat
    );
    apexRing.position.y = 10.3;
    domeGroup.add(apexRing);

    // Northern Panoramic Observation & Heaven's Garden Conservatory Apse (z = -98 to -107)
    const obsApseGroup = new THREE.Group();
    obsApseGroup.position.set(0, HAVEN_BASE_Y, -100.6);
    this.rootGroup.add(obsApseGroup);

    const apseBase = new THREE.Mesh(
      new THREE.CylinderGeometry(6.6, 7.0, 0.85, 28, 1, false, Math.PI * 0.5, Math.PI),
      compositeWallMat
    );
    apseBase.position.y = 0.42;
    obsApseGroup.add(apseBase);

    const apseGlass = new THREE.Mesh(
      new THREE.SphereGeometry(6.5, 28, 16, Math.PI, Math.PI, 0, Math.PI * 0.48),
      domeGlassMat
    );
    apseGlass.position.y = 0.8;
    obsApseGroup.add(apseGlass);

    for (let i = 0; i <= 5; i++) {
      const a = (i / 5) * Math.PI;
      const rib = new THREE.Mesh(
        new THREE.TorusGeometry(6.54, 0.08, 8, 22, Math.PI * 0.5),
        structuralSteelMat
      );
      rib.position.y = 0.8;
      rib.rotation.y = a;
      obsApseGroup.add(rib);
    }

    this.greenhouseWindowLight = new THREE.PointLight(0x9ef0b8, 2.1, 28);
    this.greenhouseWindowLight.position.set(0, 4.4, 0);
    domeGroup.add(this.greenhouseWindowLight);

    // 4. Pressurized Front Airlock Module & Mechanical Blast Doors
    const airlockGroup = new THREE.Group();
    airlockGroup.position.set(0, HAVEN_BASE_Y, -79.4);
    this.rootGroup.add(airlockGroup);

    const archWallLeft = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.2, 3.4), compositeWallMat);
    archWallLeft.position.set(-1.65, 1.6, 0);
    airlockGroup.add(archWallLeft);

    const archWallRight = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.2, 3.4), compositeWallMat);
    archWallRight.position.set(1.65, 1.6, 0);
    airlockGroup.add(archWallRight);

    const archRoof = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.65, 3.5), compositeWallMat);
    archRoof.position.set(0, 3.35, 0);
    airlockGroup.add(archRoof);

    const sealLeft = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.95, 0.25), rubberSealMat);
    sealLeft.position.set(-1.14, 1.48, 1.62);
    const sealRight = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.95, 0.25), rubberSealMat);
    sealRight.position.set(1.14, 1.48, 1.62);
    airlockGroup.add(sealLeft, sealRight);

    const ramp = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 1.8), structuralSteelMat);
    ramp.position.set(0, 0.06, 2.2);
    ramp.rotation.x = 0.05;
    airlockGroup.add(ramp);

    const doorGeo = new THREE.BoxGeometry(1.16, 2.88, 0.16);
    const doorMat = new THREE.MeshStandardMaterial({
      color: 0xd0d7e0,
      roughness: 0.42,
      metalness: 0.48,
    });
    this.airlockLeftDoor = new THREE.Mesh(doorGeo, doorMat);
    this.airlockLeftDoor.position.set(-0.59, 1.46, 1.52);
    this.airlockRightDoor = new THREE.Mesh(doorGeo, doorMat);
    this.airlockRightDoor.position.set(0.59, 1.46, 1.52);

    const portholeGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.2, 16);
    portholeGeo.rotateX(Math.PI / 2);
    const portholeMat = new THREE.MeshBasicMaterial({
      color: 0x8de0b6,
      transparent: true,
      opacity: 0.65,
    });
    const portL = new THREE.Mesh(portholeGeo, portholeMat);
    portL.position.set(0.15, 0.35, 0);
    this.airlockLeftDoor.add(portL);
    const portR = new THREE.Mesh(portholeGeo, portholeMat);
    portR.position.set(-0.15, 0.35, 0);
    this.airlockRightDoor.add(portR);

    airlockGroup.add(this.airlockLeftDoor, this.airlockRightDoor);

    const signBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 0.78),
      new THREE.MeshBasicMaterial({ map: this.signTex })
    );
    signBoard.position.set(0, 3.35, 1.78);
    airlockGroup.add(signBoard);

    this.airlockLedMat = new THREE.MeshStandardMaterial({
      color: 0x70e0a8,
      emissive: 0x3ec986,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const airlockLed = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.12), this.airlockLedMat);
    airlockLed.position.set(0, 2.98, 1.76);
    airlockGroup.add(airlockLed);

    const doorLight = new THREE.PointLight(0xa3f7bf, 1.4, 9);
    doorLight.position.set(0, 2.8, 2.4);
    airlockGroup.add(doorLight);

    // 5. Interconnected Inflatable Habitat Pods + Pressurized Corridors + Future Locked Doors
    const buildInflatablePod = (
      x: number,
      z: number,
      radius: number,
      label: string,
      sectorTitle: string,
      sectorSubtitle: string,
      doorYaw: number
    ) => {
      const pod = new THREE.Group();
      pod.position.set(x, HAVEN_BASE_Y, z);

      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(radius + 0.18, radius + 0.35, 0.72, 24),
        compositeWallMat
      );
      base.position.y = 0.36;
      pod.add(base);

      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(radius, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
        inflatableMat
      );
      dome.scale.set(1, 0.86, 1);
      dome.position.y = 0.55;
      dome.castShadow = !isSoftwareGl;
      dome.receiveShadow = !isSoftwareGl;
      pod.add(dome);

      for (let i = 0; i < 4; i++) {
        const rib = new THREE.Mesh(
          new THREE.TorusGeometry(radius + 0.04, 0.065, 8, 28, Math.PI),
          structuralSteelMat
        );
        rib.scale.set(1, 0.86, 1);
        rib.position.y = 0.55;
        rib.rotation.y = (i / 4) * Math.PI;
        pod.add(rib);
      }

      // Future-Level Locked Sector Airlock Module mounted cleanly onto each Pod
      const futureDoorRoot = new THREE.Group();
      futureDoorRoot.rotation.y = doorYaw;
      pod.add(futureDoorRoot);

      const vestibule = new THREE.Group();
      vestibule.position.set(0, 0, radius + 0.55);
      futureDoorRoot.add(vestibule);

      const vSideL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.65, 1.5), compositeWallMat);
      vSideL.position.set(-1.05, 1.325, 0);
      const vSideR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.65, 1.5), compositeWallMat);
      vSideR.position.set(1.05, 1.325, 0);
      const vRoof = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.42, 1.55), compositeWallMat);
      vRoof.position.set(0, 2.75, 0);
      const vFloor = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 1.8), structuralSteelMat);
      vFloor.position.set(0, 0.07, 0.25);
      vestibule.add(vSideL, vSideR, vRoof, vFloor);

      // Thick armored double door panels + central lock bar + rubber pressure seal
      const lockDoorGroup = new THREE.Group();
      const sealFrame = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.45, 0.18), rubberSealMat);
      sealFrame.position.set(0, 1.25, 0.56);
      lockDoorGroup.add(sealFrame);

      const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.52, 2.28, 0.22), doorMat);
      doorPanel.position.set(0, 1.22, 0.56);
      lockDoorGroup.add(doorPanel);

      const lockBar = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.16, 0.28), structuralSteelMat);
      lockBar.position.set(0, 1.22, 0.58);
      lockDoorGroup.add(lockBar);

      vestibule.add(lockDoorGroup);

      // Keypad Control Panel & Amber/Red Locked Status LEDs
      const padBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.14), structuralSteelMat);
      padBox.position.set(1.02, 1.35, 0.78);
      vestibule.add(padBox);

      const ledMat = new THREE.MeshStandardMaterial({
        color: 0xf46049,
        emissive: 0xe63946,
        emissiveIntensity: 0.9,
        roughness: 0.25,
      });
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.04), ledMat);
      led.position.set(1.02, 1.48, 0.85);
      vestibule.add(led);

      const headerLed = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.08), ledMat);
      headerLed.position.set(0, 2.52, 0.78);
      vestibule.add(headerLed);

      const sectorTex = createStationSignTexture(sectorTitle, sectorSubtitle, '#f4a261');
      this.lockedSignTextures.push(sectorTex);
      const sectorSign = new THREE.Mesh(
        new THREE.PlaneGeometry(1.85, 0.46),
        new THREE.MeshBasicMaterial({ map: sectorTex })
      );
      sectorSign.position.set(0, 2.78, 0.79);
      vestibule.add(sectorSign);

      // Compute world-space trigger point 2.1m in front of the locked airlock vestibule
      const trigLocal = new THREE.Vector3(0, 0, radius + 2.1);
      trigLocal.applyAxisAngle(new THREE.Vector3(0, 1, 0), doorYaw);
      const trigWorld = new THREE.Vector3(x + trigLocal.x, HAVEN_BASE_Y, z + trigLocal.z);

      this.lockedDoors.push({
        id: label,
        title: sectorTitle,
        subtitle: sectorSubtitle,
        triggerPos: trigWorld,
        ledMat,
        shakeTimer: 0,
        doorGroup: lockDoorGroup,
        basePos: lockDoorGroup.position.clone(),
      });

      pod.name = label;
      this.rootGroup.add(pod);
      this.colliders.push({ x, z, radius: radius + 0.95 });
    };

    buildInflatablePod(
      -13.2,
      -91.2,
      4.0,
      'inflatable_lab_pod',
      'SECTOR 03 · CRYOGENIC ARCHIVE',
      'LOCKED · FUTURE EXPEDITION',
      0.55
    );
    buildInflatablePod(
      13.2,
      -91.2,
      3.8,
      'inflatable_hydro_pod',
      'SECTOR 04 · DEEP OBSERVATORY',
      'LOCKED · FUTURE EXPEDITION',
      -0.55
    );

    // Corrugated Pressurized Tunnels connecting Pods <-> Main Greenhouse
    const buildTunnel = (x1: number, z1: number, x2: number, z2: number) => {
      const p1 = new THREE.Vector3(x1, HAVEN_BASE_Y + 1.4, z1);
      const p2 = new THREE.Vector3(x2, HAVEN_BASE_Y + 1.4, z2);
      const dist = p1.distanceTo(p2);
      const mid = p1.clone().add(p2).multiplyScalar(0.5);

      const tunnelGroup = new THREE.Group();
      tunnelGroup.position.copy(mid);
      tunnelGroup.lookAt(p2);

      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 1.15, dist, 18),
        inflatableMat
      );
      cyl.rotation.x = Math.PI / 2;
      tunnelGroup.add(cyl);

      const ringCount = Math.max(3, Math.floor(dist / 1.1));
      for (let i = 0; i <= ringCount; i++) {
        const rz = -dist * 0.5 + (i / ringCount) * dist;
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.2, 0.075, 8, 20),
          structuralSteelMat
        );
        ring.position.z = rz;
        tunnelGroup.add(ring);
      }

      [-1.32, 1.32].forEach((px) => {
        const pipe = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, dist, 8),
          structuralSteelMat
        );
        pipe.rotation.x = Math.PI / 2;
        pipe.position.set(px, -0.35, 0);
        tunnelGroup.add(pipe);
      });

      this.rootGroup.add(tunnelGroup);
    };

    buildTunnel(-9.1, -90.8, -10.8, -91.2);
    buildTunnel(9.1, -90.8, 10.8, -91.2);

    // 6. Solar Wings, External Water Tanks & Comms Dish
    const buildSolarWing = (x: number, z: number, rotY: number) => {
      const wing = new THREE.Group();
      wing.position.set(x, HAVEN_BASE_Y, z);
      wing.rotation.y = rotY;

      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.22, 2.2, 10),
        structuralSteelMat
      );
      mast.position.y = 1.1;
      wing.add(mast);

      const panelMat = new THREE.MeshStandardMaterial({
        map: this.solarTex,
        roughness: 0.24,
        metalness: 0.65,
      });
      const panel = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.08, 1.9), panelMat);
      panel.position.y = 2.2;
      panel.rotation.x = 0.42;
      wing.add(panel);

      this.rootGroup.add(wing);
      this.colliders.push({ x, z, radius: 1.6 });
    };

    buildSolarWing(-14.6, -80.4, 0.35);
    buildSolarWing(14.6, -80.4, -0.35);

    for (let i = 0; i < 2; i++) {
      const tx = 10.2 + i * 1.4;
      const tz = -84.2;
      const tank = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.55, 2.7, 16),
        compositeWallMat
      );
      tank.position.set(tx, HAVEN_BASE_Y + 1.35, tz);
      this.rootGroup.add(tank);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), structuralSteelMat);
      cap.position.set(tx, HAVEN_BASE_Y + 2.7, tz);
      this.rootGroup.add(cap);
      this.colliders.push({ x: tx, z: tz, radius: 0.95 });
    }

    const commsGroup = new THREE.Group();
    commsGroup.position.set(10.8, HAVEN_BASE_Y, -101.5);
    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.16, 4.6, 10),
      structuralSteelMat
    );
    mast.position.y = 2.3;
    commsGroup.add(mast);

    const dish = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.38),
      compositeWallMat
    );
    dish.position.set(0, 4.1, 0);
    dish.rotation.set(-0.65, 0.4, 0);
    commsGroup.add(dish);

    this.commsBeaconMat = new THREE.MeshBasicMaterial({ color: 0x64dfdf });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), this.commsBeaconMat);
    beacon.position.set(0, 4.7, 0);
    commsGroup.add(beacon);
    this.rootGroup.add(commsGroup);
    this.colliders.push({ x: 10.8, z: -101.5, radius: 1.1 });

    // Exterior collision for the main greenhouse dome shell & northern observation apse
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const cx = GREENHOUSE_CENTER_X + Math.sin(a) * (GREENHOUSE_DOME_RADIUS + 0.35);
      const cz = GREENHOUSE_CENTER_Z + Math.cos(a) * (GREENHOUSE_DOME_RADIUS + 0.35);
      if (cz > -82.0 && Math.abs(cx) < 2.2) continue;
      this.colliders.push({ x: cx, z: cz, radius: 1.55 });
    }
    this.colliders.push({ x: 0, z: -103.5, radius: 6.4 });

    // 7. Subtle Drifting Lunar Dust / Environmental Particles on Asteroid 2 Exterior
    const dustCount = 95;
    const dustPos = new Float32Array(dustCount * 3);
    this.dustBasePos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 11.5 + Math.random() * 14.0;
      const x = Math.cos(a) * r;
      const y = HAVEN_BASE_Y + 0.25 + Math.random() * 2.8;
      const z = HAVEN_CENTER_Z + Math.sin(a) * r;
      dustPos[i * 3] = x;
      dustPos[i * 3 + 1] = y;
      dustPos[i * 3 + 2] = z;
      this.dustBasePos[i * 3] = x;
      this.dustBasePos[i * 3 + 1] = y;
      this.dustBasePos[i * 3 + 2] = z;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    this.dustPoints = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        map: this.dustTex,
        color: 0xd5dce6,
        size: 0.14,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      })
    );
    this.rootGroup.add(this.dustPoints);

    // 8. Distant Orbital Asteroid Formations & Local CC0 Crater Boulders
    this.rootGroup.add(this.distantRocksGroup);
    Promise.all([
      assetManager.loadModelClone('/assets/models/moon_rock_02/moon_rock_02_1k.gltf', 2.4),
      assetManager.loadModelClone('/assets/models/moon_rock_03/moon_rock_03_1k.gltf', 2.8),
    ]).then(([rockA, rockB]) => {
      if (this.disposed) return;
      const scatterAngles = [0.45, 0.92, 1.35, 1.9, 2.45, 3.05, 3.7, 4.35, 5.0, 5.65];
      scatterAngles.forEach((a, idx) => {
        const template = idx % 2 === 0 ? rockA : rockB;
        if (!template) return;
        const dist = 20.5 + (idx % 3) * 2.2;
        const bx = Math.cos(a) * dist;
        const bz = HAVEN_CENTER_Z + Math.sin(a) * dist;
        const by = HAVEN_BASE_Y + this.computeTerrainOffsetY(bx, bz) - 0.35;
        const b = template.clone(true);
        b.userData.sharedAsset = true;
        b.position.set(bx, by, bz);
        b.rotation.y = a * 2.3;
        b.scale.setScalar(0.65 + (idx % 3) * 0.25);
        this.distantRocksGroup.add(b);
      });

      if (rockA) {
        const bgPositions: [number, number, number, number][] = [
          [-38, 15, -135, 3.8],
          [42, 19, -142, 4.4],
          [-26, -6, -148, 3.2],
          [29, -4, -128, 2.6],
          [-4, 11, -158, 3.5],
        ];
        bgPositions.forEach(([x, y, z, s], idx) => {
          const rock = rockA.clone(true);
          rock.userData.sharedAsset = true;
          rock.position.set(x, y, z);
          rock.rotation.set(idx * 0.7, idx * 1.1, 0.3);
          rock.scale.setScalar(s);
          this.distantRocksGroup.add(rock);
        });
      }
    });
  }

  public computeTerrainOffsetY(worldX: number, worldZ: number): number {
    const dx = worldX - GREENHOUSE_CENTER_X;
    const dz = worldZ - GREENHOUSE_CENTER_Z;
    const distDome = Math.hypot(dx, dz);

    // Keep greenhouse + apse + side pods smoothly flat for solid architecture contact
    if (distDome < 14.5) return 0;
    if (Math.abs(worldX) < 8.5 && worldZ > -109 && worldZ < -94) return 0;
    if (Math.abs(worldX) < 3.4 && worldZ > -84 && worldZ < -59) return 0;

    const edgeBlend = THREE.MathUtils.smoothstep(distDome, 14.5, 19.0);
    const relief =
      Math.sin(worldX * 0.28 + 0.5) * Math.cos(worldZ * 0.24) * 0.52 +
      Math.cos(worldX * 0.14 - worldZ * 0.17) * 0.34;
    const craterDist = Math.hypot(worldX + 18.0, worldZ + 76.0);
    const crater =
      craterDist < 5.5 ? -Math.cos((craterDist / 5.5) * Math.PI * 0.5) * 0.85 : 0;

    return (relief + crater) * edgeBlend;
  }

  public getWalkableHeight(x: number, z: number): number | null {
    const dCenter = Math.hypot(x, z - HAVEN_CENTER_Z);
    if (dCenter <= HAVEN_WALK_RADIUS + 1.2) {
      if (Math.abs(x) <= 1.72 && z <= -61.8 && z >= -77.4) {
        return HAVEN_BASE_Y + 0.1;
      }
      return HAVEN_BASE_Y + this.computeTerrainOffsetY(x, z);
    }
    return null;
  }

  public resolveExteriorCollision(pos: THREE.Vector3) {
    const dz = pos.z - HAVEN_CENTER_Z;
    const dCenter = Math.hypot(pos.x, dz);
    const onPathEntrance = Math.abs(pos.x) <= 2.3 && pos.z > -65 && pos.z <= -58;

    if (!onPathEntrance && dCenter > HAVEN_WALK_RADIUS - 0.8) {
      const a = Math.atan2(dz, pos.x);
      pos.x = Math.cos(a) * (HAVEN_WALK_RADIUS - 0.8);
      pos.z = HAVEN_CENTER_Z + Math.sin(a) * (HAVEN_WALK_RADIUS - 0.8);
    }

    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      const dx = pos.x - c.x;
      const dzc = pos.z - c.z;
      const dist = Math.hypot(dx, dzc);
      if (dist < c.radius && dist > 0.0001) {
        const push = (c.radius - dist) / dist;
        pos.x += dx * push;
        pos.z += dzc * push;
      }
    }
  }

  public isNearExteriorAirlock(pos: THREE.Vector3): boolean {
    return (
      Math.hypot(pos.x - AIRLOCK_TRIGGER_POS.x, pos.z - AIRLOCK_TRIGGER_POS.z) < 3.4
    );
  }

  public getNearbyLockedDoor(pos: THREE.Vector3): LockedSectorDoorInfo | null {
    for (const d of this.lockedDoors) {
      const dist = Math.hypot(pos.x - d.triggerPos.x, pos.z - d.triggerPos.z);
      if (dist < 2.8) return d;
    }
    return null;
  }

  public triggerLockedDoorFeedback(door: LockedSectorDoorInfo) {
    door.shakeTimer = 0.55;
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
    const slideOffset = this.doorOpenProgress * 1.05;
    this.airlockLeftDoor.position.x = -0.59 - slideOffset;
    this.airlockRightDoor.position.x = 0.59 + slideOffset;

    this.airlockLedMat.emissive.setHex(this.targetDoorOpen ? 0x52f29e : 0xf4a261);
    this.greenhouseWindowLight.intensity = 2.05 + Math.sin(elapsed * 1.4) * 0.16;
    this.commsBeaconMat.color.setHex(Math.sin(elapsed * 3.0) > 0.3 ? 0x64dfdf : 0x26547c);

    // Gentle mechanical rattle & status flash when player tests a locked future-sector door
    for (const d of this.lockedDoors) {
      if (d.shakeTimer > 0) {
        d.shakeTimer = Math.max(0, d.shakeTimer - delta);
        const s = Math.sin(d.shakeTimer * 48) * 0.024 * (d.shakeTimer / 0.55);
        d.doorGroup.position.x = d.basePos.x + s;
        d.ledMat.emissiveIntensity = 2.0;
      } else {
        d.doorGroup.position.x = d.basePos.x;
        d.ledMat.emissiveIntensity = 0.75 + Math.sin(elapsed * 2.2) * 0.18;
      }
    }

    // Subtle exterior dust drift
    const arr = this.dustPoints.geometry.attributes.position.array as Float32Array;
    for (let i = 0; i < arr.length / 3; i++) {
      arr[i * 3] = this.dustBasePos[i * 3] + Math.sin(elapsed * 0.35 + i) * 0.65;
      arr[i * 3 + 1] = this.dustBasePos[i * 3 + 1] + Math.cos(elapsed * 0.45 + i * 0.7) * 0.18;
    }
    this.dustPoints.geometry.attributes.position.needsUpdate = true;
  }

  public dispose() {
    this.disposed = true;
    this.fabricTex.dispose();
    this.solarTex.dispose();
    this.signTex.dispose();
    this.dustTex.dispose();
    this.lockedSignTextures.forEach((t) => t.dispose());
    disposeObject3DTree(this.rootGroup);
  }
}
