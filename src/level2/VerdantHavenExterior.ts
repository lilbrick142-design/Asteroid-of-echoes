import * as THREE from 'three';
import { assetManager } from '../services/assetManager';
import {
  createSoftGlowTexture,
  disposeObject3DTree,
} from '../experiences/utils/proceduralShapes';

export const HAVEN_CENTER_Z = -91.0;
export const HAVEN_BASE_Y = 4.2;
export const HAVEN_WALK_RADIUS = 31.5;

export const GREENHOUSE_CENTER_X = 0.0;
export const GREENHOUSE_CENTER_Z = -92.5;
export const GREENHOUSE_DOME_RADIUS = 12.2;

export const APSE_CENTER_X = 0.0;
export const APSE_CENTER_Z = -104.8;
export const APSE_RADIUS = 8.2;

export const AIRLOCK_CENTER_Z = -79.4;
export const AIRLOCK_TRIGGER_POS = new THREE.Vector3(0, HAVEN_BASE_Y, -76.3);
export const AIRLOCK_ENTRY_POS = new THREE.Vector3(0, HAVEN_BASE_Y, -83.2);

interface CircleCollider {
  x: number;
  z: number;
  radius: number;
}

interface OrientedBoxCollider {
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  yaw: number;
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

  ctx.fillStyle = '#dde2e8';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 64) {
    const grad = ctx.createLinearGradient(0, y, 0, y + 64);
    grad.addColorStop(0, 'rgba(112, 124, 142, 0.36)');
    grad.addColorStop(0.2, 'rgba(255, 255, 255, 0.35)');
    grad.addColorStop(0.8, 'rgba(220, 226, 234, 0.14)');
    grad.addColorStop(1, 'rgba(104, 118, 136, 0.4)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, 512, 64);

    ctx.strokeStyle = 'rgba(84, 98, 116, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  for (let x = 0; x < 512; x += 64) {
    ctx.strokeStyle = 'rgba(92, 106, 124, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(54, 126, 108, 0.72)';
  ctx.fillRect(0, 416, 512, 16);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  return tex;
}

function createSolarCellTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f203d';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#47729e';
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

  ctx.fillStyle = '#151f29';
  ctx.fillRect(0, 0, 512, 160);

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.fillStyle = '#d9963b';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(20, 22 + i * 32, 16, 18);
  }

  ctx.fillStyle = '#edf3ef';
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
 * Asteroid 2 ("The Verdant Haven") exterior terrain, enlarged multi-rib biodome sanctuary,
 * northern panoramic conservatory apse, distinct cryogenic & observatory pods with
 * corrugated docking corridors, mechanical airlock blast doors, and solid architectural collision.
 */
export class VerdantHavenExterior {
  public readonly rootGroup = new THREE.Group();
  public readonly walkableGroundMeshes: THREE.Mesh[] = [];

  private readonly circleColliders: CircleCollider[] = [];
  private readonly boxColliders: OrientedBoxCollider[] = [];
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

    // 1. Asteroid 2 Rocky Regolith Terrain (wide 32.5m radius plateau centered at z = -91)
    const islandGeo = new THREE.CylinderGeometry(32.5, 25.5, 7.6, 68, 12);
    const posAttr = islandGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const lx = posAttr.getX(i);
      const ly = posAttr.getY(i);
      const lz = posAttr.getZ(i);
      const worldX = lx;
      const worldZ = lz + HAVEN_CENTER_Z;
      if (ly > 2.4) {
        posAttr.setY(i, ly + this.computeTerrainOffsetY(worldX, worldZ));
      } else {
        const crag =
          Math.sin(lx * 0.38) * Math.cos(lz * 0.34) * 1.25 +
          Math.sin(lx * 0.17 - lz * 0.22) * 0.9;
        posAttr.setY(i, ly + crag);
      }
    }
    islandGeo.computeVertexNormals();

    this.terrainMat = new THREE.MeshStandardMaterial({
      color: 0x9198a1,
      roughness: 0.92,
      metalness: 0.06,
    });
    const asteroidMesh = new THREE.Mesh(islandGeo, this.terrainMat);
    asteroidMesh.position.set(0, HAVEN_BASE_Y - 3.8, HAVEN_CENTER_Z);
    asteroidMesh.receiveShadow = !isSoftwareGl;
    this.rootGroup.add(asteroidMesh);
    this.walkableGroundMeshes.push(asteroidMesh);

    assetManager
      .loadPbrTextureSet('/assets/textures/moon_01', 'moon_01', 6, Math.min(4, maxAniso))
      .then((pbr) => {
        if (!pbr || this.disposed) return;
        this.terrainMat.map = pbr.map;
        this.terrainMat.normalMap = pbr.normalMap;
        this.terrainMat.normalScale.set(0.85, 0.85);
        this.terrainMat.roughnessMap = pbr.roughnessMap;
        this.terrainMat.color.setHex(0xb4b8be);
        this.terrainMat.needsUpdate = true;
      });

    // Wide grand architectural landing apron & paver slabs connecting pathway to airlock
    const pathSlabMat = new THREE.MeshStandardMaterial({
      color: 0x555e6a,
      roughness: 0.76,
      metalness: 0.18,
    });
    const slabTrimMat = new THREE.MeshStandardMaterial({
      color: 0x3b434f,
      roughness: 0.55,
      metalness: 0.5,
    });
    for (let i = 0; i < 6; i++) {
      const z = -62.2 - i * 2.58;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.14, 2.3), pathSlabMat);
      slab.position.set(0, HAVEN_BASE_Y + 0.05, z);
      slab.receiveShadow = true;
      this.rootGroup.add(slab);
      this.walkableGroundMeshes.push(slab);

      const borderL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 2.34), slabTrimMat);
      borderL.position.set(-2.34, HAVEN_BASE_Y + 0.07, z);
      const borderR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 2.34), slabTrimMat);
      borderR.position.set(2.34, HAVEN_BASE_Y + 0.07, z);
      this.rootGroup.add(borderL, borderR);
    }

    // 2. Architectural Materials (restrained aerospace composite, anodized ribs & translucent glass)
    const inflatableMat = new THREE.MeshStandardMaterial({
      color: 0xe6eaf0,
      map: this.fabricTex,
      roughness: 0.68,
      metalness: 0.08,
    });
    const compositeWallMat = new THREE.MeshStandardMaterial({
      color: 0xd0d6de,
      roughness: 0.52,
      metalness: 0.24,
    });
    const darkCompositeMat = new THREE.MeshStandardMaterial({
      color: 0x768292,
      roughness: 0.48,
      metalness: 0.42,
    });
    const structuralSteelMat = new THREE.MeshStandardMaterial({
      color: 0x3f4957,
      roughness: 0.36,
      metalness: 0.76,
    });
    const rubberSealMat = new THREE.MeshStandardMaterial({
      color: 0x1d2229,
      roughness: 0.88,
      metalness: 0.05,
    });
    const domeGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xcbeee2,
      roughness: 0.14,
      metalness: 0.04,
      transparent: true,
      opacity: 0.23,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const doorMat = new THREE.MeshStandardMaterial({
      color: 0xc6cfd9,
      roughness: 0.42,
      metalness: 0.52,
    });

    // 3. Enlarged Main Greenhouse Biodome Shell (r = 12.2m, apex height ~13.5m)
    const domeGroup = new THREE.Group();
    domeGroup.position.set(GREENHOUSE_CENTER_X, HAVEN_BASE_Y, GREENHOUSE_CENTER_Z);
    this.rootGroup.add(domeGroup);

    const baseCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(
        GREENHOUSE_DOME_RADIUS + 0.38,
        GREENHOUSE_DOME_RADIUS + 0.78,
        1.35,
        48,
        1,
        true
      ),
      compositeWallMat
    );
    baseCollar.position.y = 0.66;
    domeGroup.add(baseCollar);

    const compressionRing = new THREE.Mesh(
      new THREE.TorusGeometry(GREENHOUSE_DOME_RADIUS + 0.36, 0.28, 12, 56),
      inflatableMat
    );
    compressionRing.rotation.x = Math.PI / 2;
    compressionRing.position.y = 1.28;
    domeGroup.add(compressionRing);

    const flangeRing = new THREE.Mesh(
      new THREE.TorusGeometry(GREENHOUSE_DOME_RADIUS + 0.68, 0.14, 8, 56),
      structuralSteelMat
    );
    flangeRing.rotation.x = Math.PI / 2;
    flangeRing.position.y = 0.12;
    domeGroup.add(flangeRing);

    // 14 external buttress piers & diagonal tension braces around perimeter (skipping south doorway & north apse opening)
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const sinA = Math.sin(a);
      const cosA = Math.cos(a);
      // Skip south entrance airlock & north conservatory junction
      if (cosA > 0.85 || cosA < -0.78) continue;

      const buttress = new THREE.Group();
      buttress.position.set(
        sinA * (GREENHOUSE_DOME_RADIUS + 0.62),
        0,
        cosA * (GREENHOUSE_DOME_RADIUS + 0.62)
      );
      buttress.rotation.y = a;

      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.55, 0.72), darkCompositeMat);
      pier.position.set(0, 0.76, 0.14);
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 2.25, 8), structuralSteelMat);
      strut.position.set(0, 1.75, 0.18);
      strut.rotation.x = 0.42;
      buttress.add(pier, strut);
      domeGroup.add(buttress);
    }

    const glassShell = new THREE.Mesh(
      new THREE.SphereGeometry(
        GREENHOUSE_DOME_RADIUS,
        44,
        22,
        0,
        Math.PI * 2,
        0,
        Math.PI * 0.48
      ),
      domeGlassMat
    );
    glassShell.position.y = 1.15;
    domeGroup.add(glassShell);

    const ribCount = 16;
    for (let i = 0; i < ribCount; i++) {
      const a = (i / ribCount) * Math.PI * 2;
      const rib = new THREE.Mesh(
        new THREE.TorusGeometry(GREENHOUSE_DOME_RADIUS + 0.06, 0.1, 8, 32, Math.PI),
        structuralSteelMat
      );
      rib.position.y = 1.15;
      rib.rotation.y = a;
      domeGroup.add(rib);
    }

    [3.1, 6.2, 9.2, 11.4].forEach((ringY) => {
      const dy = ringY - 1.15;
      const r = Math.sqrt(
        Math.max(0.6, GREENHOUSE_DOME_RADIUS * GREENHOUSE_DOME_RADIUS - dy * dy)
      );
      const hRing = new THREE.Mesh(
        new THREE.TorusGeometry(r + 0.07, 0.08, 8, 48),
        structuralSteelMat
      );
      hRing.rotation.x = Math.PI / 2;
      hRing.position.y = ringY;
      domeGroup.add(hRing);
    });

    const apexHub = new THREE.Mesh(
      new THREE.CylinderGeometry(1.9, 2.25, 0.58, 24),
      structuralSteelMat
    );
    apexHub.position.y = 13.25;
    domeGroup.add(apexHub);

    const apexCap = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 1.65, 0.34, 24),
      compositeWallMat
    );
    apexCap.position.y = 13.62;
    domeGroup.add(apexCap);

    // Northern Panoramic Conservatory & Heaven's Garden Apse (r = 8.2m centered at z = -104.8)
    const obsApseGroup = new THREE.Group();
    obsApseGroup.position.set(APSE_CENTER_X, HAVEN_BASE_Y, APSE_CENTER_Z);
    this.rootGroup.add(obsApseGroup);

    const apseBase = new THREE.Mesh(
      new THREE.CylinderGeometry(
        APSE_RADIUS + 0.2,
        APSE_RADIUS + 0.6,
        1.05,
        32,
        1,
        false,
        Math.PI * 0.5,
        Math.PI
      ),
      compositeWallMat
    );
    apseBase.position.y = 0.52;
    obsApseGroup.add(apseBase);

    const apseRim = new THREE.Mesh(
      new THREE.TorusGeometry(APSE_RADIUS + 0.12, 0.16, 10, 32, Math.PI),
      structuralSteelMat
    );
    apseRim.rotation.x = Math.PI / 2;
    apseRim.rotation.z = Math.PI;
    apseRim.position.y = 1.02;
    obsApseGroup.add(apseRim);

    const apseGlass = new THREE.Mesh(
      new THREE.SphereGeometry(APSE_RADIUS, 32, 18, Math.PI, Math.PI, 0, Math.PI * 0.48),
      domeGlassMat
    );
    apseGlass.position.y = 0.95;
    obsApseGroup.add(apseGlass);

    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * Math.PI;
      const rib = new THREE.Mesh(
        new THREE.TorusGeometry(APSE_RADIUS + 0.06, 0.09, 8, 24, Math.PI * 0.5),
        structuralSteelMat
      );
      rib.position.y = 0.95;
      rib.rotation.y = a;
      obsApseGroup.add(rib);
    }

    this.greenhouseWindowLight = new THREE.PointLight(0x9ae8b4, 1.85, 34);
    this.greenhouseWindowLight.position.set(0, 5.4, 0);
    domeGroup.add(this.greenhouseWindowLight);

    // 4. Pressurized Front Airlock Bulkhead Module & Mechanical Blast Doors
    const airlockGroup = new THREE.Group();
    airlockGroup.position.set(0, HAVEN_BASE_Y, AIRLOCK_CENTER_Z);
    this.rootGroup.add(airlockGroup);

    const archWallLeft = new THREE.Mesh(new THREE.BoxGeometry(1.0, 3.45, 4.2), compositeWallMat);
    archWallLeft.position.set(-1.72, 1.72, 0);
    const archWallRight = new THREE.Mesh(new THREE.BoxGeometry(1.0, 3.45, 4.2), compositeWallMat);
    archWallRight.position.set(1.72, 1.72, 0);
    const archRoof = new THREE.Mesh(new THREE.BoxGeometry(4.55, 0.68, 4.35), compositeWallMat);
    archRoof.position.set(0, 3.65, 0);
    const collarTrim = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.24, 0.55), structuralSteelMat);
    collarTrim.position.set(0, 3.22, 1.98);
    airlockGroup.add(archWallLeft, archWallRight, archRoof, collarTrim);

    const sealLeft = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.15, 0.3), rubberSealMat);
    sealLeft.position.set(-1.18, 1.58, 1.92);
    const sealRight = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.15, 0.3), rubberSealMat);
    sealRight.position.set(1.18, 1.58, 1.92);
    const sealTop = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.2, 0.3), rubberSealMat);
    sealTop.position.set(0, 3.06, 1.92);
    airlockGroup.add(sealLeft, sealRight, sealTop);

    const ramp = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.18, 2.0), structuralSteelMat);
    ramp.position.set(0, 0.06, 2.65);
    ramp.rotation.x = 0.04;
    airlockGroup.add(ramp);

    const doorGeo = new THREE.BoxGeometry(1.22, 3.02, 0.2);
    this.airlockLeftDoor = new THREE.Mesh(doorGeo, doorMat);
    this.airlockLeftDoor.position.set(-0.61, 1.52, 1.88);
    this.airlockRightDoor = new THREE.Mesh(doorGeo, doorMat);
    this.airlockRightDoor.position.set(0.61, 1.52, 1.88);

    // Beveled frame ribs on doors for mechanical depth
    const doorRibGeo = new THREE.BoxGeometry(1.06, 0.14, 0.26);
    [-0.75, 0.92].forEach((ry) => {
      const rL = new THREE.Mesh(doorRibGeo, structuralSteelMat);
      rL.position.set(0, ry, 0);
      this.airlockLeftDoor.add(rL);
      const rR = new THREE.Mesh(doorRibGeo, structuralSteelMat);
      rR.position.set(0, ry, 0);
      this.airlockRightDoor.add(rR);
    });

    const portholeGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.24, 18);
    portholeGeo.rotateX(Math.PI / 2);
    const portholeMat = new THREE.MeshBasicMaterial({
      color: 0x7fd1ab,
      transparent: true,
      opacity: 0.58,
    });
    const portL = new THREE.Mesh(portholeGeo, portholeMat);
    portL.position.set(0.16, 0.34, 0);
    this.airlockLeftDoor.add(portL);
    const portR = new THREE.Mesh(portholeGeo, portholeMat);
    portR.position.set(-0.16, 0.34, 0);
    this.airlockRightDoor.add(portR);

    airlockGroup.add(this.airlockLeftDoor, this.airlockRightDoor);

    const signBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(2.9, 0.86),
      new THREE.MeshBasicMaterial({ map: this.signTex })
    );
    signBoard.position.set(0, 3.68, 2.2);
    airlockGroup.add(signBoard);

    this.airlockLedMat = new THREE.MeshStandardMaterial({
      color: 0x62cf97,
      emissive: 0x3ec986,
      emissiveIntensity: 0.78,
      roughness: 0.22,
    });
    const airlockLed = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.12, 0.14), this.airlockLedMat);
    airlockLed.position.set(0, 3.2, 2.22);
    airlockGroup.add(airlockLed);

    const doorLight = new THREE.PointLight(0x96ebbb, 1.25, 10);
    doorLight.position.set(0, 2.9, 2.9);
    airlockGroup.add(doorLight);

    // Solid colliders for Front Airlock Side Walls
    this.boxColliders.push(
      { cx: -1.72, cz: AIRLOCK_CENTER_Z, halfW: 0.52, halfD: 2.15, yaw: 0 },
      { cx: 1.72, cz: AIRLOCK_CENTER_Z, halfW: 0.52, halfD: 2.15, yaw: 0 }
    );

    // 5. Distinct Engineered Secondary Sector Pods + Corrugated Pressurized Corridors + Solid Locked Doors
    const buildSectorPod = (
      x: number,
      z: number,
      radius: number,
      style: 'cryo' | 'observatory',
      label: string,
      sectorTitle: string,
      sectorSubtitle: string,
      doorYaw: number
    ) => {
      const pod = new THREE.Group();
      pod.position.set(x, HAVEN_BASE_Y, z);

      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(radius + 0.24, radius + 0.45, 0.85, 28),
        compositeWallMat
      );
      base.position.y = 0.425;
      pod.add(base);

      if (style === 'cryo') {
        // Cryogenic Archive: low ribbed armored geodesic vault + frosted cryogenic manifolds
        const vault = new THREE.Mesh(
          new THREE.SphereGeometry(radius, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.54),
          inflatableMat
        );
        vault.scale.set(1, 0.84, 1);
        vault.position.y = 0.65;
        vault.castShadow = !isSoftwareGl;
        vault.receiveShadow = !isSoftwareGl;
        pod.add(vault);

        const cryoBelt = new THREE.Mesh(
          new THREE.TorusGeometry(radius + 0.08, 0.18, 10, 32),
          darkCompositeMat
        );
        cryoBelt.rotation.x = Math.PI / 2;
        cryoBelt.position.y = 1.15;
        pod.add(cryoBelt);

        for (let i = 0; i < 6; i++) {
          const rib = new THREE.Mesh(
            new THREE.TorusGeometry(radius + 0.05, 0.075, 8, 28, Math.PI),
            structuralSteelMat
          );
          rib.scale.set(1, 0.84, 1);
          rib.position.y = 0.65;
          rib.rotation.y = (i / 6) * Math.PI;
          pod.add(rib);
        }

        // Exterior cryo heat-exchanger radiator fins & tank
        const cryoTank = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.45, 2.2, 14),
          darkCompositeMat
        );
        cryoTank.position.set(-radius + 0.1, 1.5, -1.6);
        pod.add(cryoTank);
      } else {
        // Deep Observatory: tall tiered cupola shell + astronomical optical turret mast
        const cupola = new THREE.Mesh(
          new THREE.SphereGeometry(radius, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.58),
          compositeWallMat
        );
        cupola.scale.set(1, 1.06, 1);
        cupola.position.y = 0.72;
        cupola.castShadow = !isSoftwareGl;
        cupola.receiveShadow = !isSoftwareGl;
        pod.add(cupola);

        for (let i = 0; i < 5; i++) {
          const rib = new THREE.Mesh(
            new THREE.TorusGeometry(radius + 0.06, 0.075, 8, 28, Math.PI),
            structuralSteelMat
          );
          rib.scale.set(1, 1.06, 1);
          rib.position.y = 0.72;
          rib.rotation.y = (i / 5) * Math.PI;
          pod.add(rib);
        }

        const azimuthRing = new THREE.Mesh(
          new THREE.CylinderGeometry(1.55, 1.75, 0.55, 20),
          structuralSteelMat
        );
        azimuthRing.position.y = radius * 1.06 + 0.52;
        pod.add(azimuthRing);

        const scopeTube = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.38, 1.85, 14),
          darkCompositeMat
        );
        scopeTube.position.set(0.35, radius * 1.06 + 1.05, -0.35);
        scopeTube.rotation.set(-0.55, 0.35, 0);
        pod.add(scopeTube);
      }

      // Docked Locked Sector Vestibule + Reinforced Blast Door
      const futureDoorRoot = new THREE.Group();
      futureDoorRoot.rotation.y = doorYaw;
      pod.add(futureDoorRoot);

      const vestibuleZ = radius + 0.65;
      const vestibule = new THREE.Group();
      vestibule.position.set(0, 0, vestibuleZ);
      futureDoorRoot.add(vestibule);

      const vSideL = new THREE.Mesh(new THREE.BoxGeometry(0.48, 2.75, 1.65), compositeWallMat);
      vSideL.position.set(-1.12, 1.375, 0);
      const vSideR = new THREE.Mesh(new THREE.BoxGeometry(0.48, 2.75, 1.65), compositeWallMat);
      vSideR.position.set(1.12, 1.375, 0);
      const vRoof = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.44, 1.72), compositeWallMat);
      vRoof.position.set(0, 2.86, 0);
      const vFloor = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.16, 1.95), structuralSteelMat);
      vFloor.position.set(0, 0.08, 0.25);
      vestibule.add(vSideL, vSideR, vRoof, vFloor);

      const lockDoorGroup = new THREE.Group();
      const sealFrame = new THREE.Mesh(new THREE.BoxGeometry(1.84, 2.52, 0.2), rubberSealMat);
      sealFrame.position.set(0, 1.28, 0.64);
      lockDoorGroup.add(sealFrame);

      const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.62, 2.34, 0.24), doorMat);
      doorPanel.position.set(0, 1.24, 0.64);
      lockDoorGroup.add(doorPanel);

      const lockBar = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.18, 0.3), structuralSteelMat);
      lockBar.position.set(0, 1.24, 0.66);
      lockDoorGroup.add(lockBar);

      vestibule.add(lockDoorGroup);

      // Keypad & Locked Status LEDs
      const padBox = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.44, 0.16), structuralSteelMat);
      padBox.position.set(1.1, 1.38, 0.88);
      vestibule.add(padBox);

      const ledMat = new THREE.MeshStandardMaterial({
        color: 0xf46049,
        emissive: 0xe63946,
        emissiveIntensity: 0.82,
        roughness: 0.28,
      });
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.04), ledMat);
      led.position.set(1.1, 1.5, 0.96);
      vestibule.add(led);

      const headerLed = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.1, 0.08), ledMat);
      headerLed.position.set(0, 2.58, 0.88);
      vestibule.add(headerLed);

      const sectorTex = createStationSignTexture(sectorTitle, sectorSubtitle, '#f4a261');
      this.lockedSignTextures.push(sectorTex);
      const sectorSign = new THREE.Mesh(
        new THREE.PlaneGeometry(1.96, 0.48),
        new THREE.MeshBasicMaterial({ map: sectorTex })
      );
      sectorSign.position.set(0, 2.88, 0.89);
      vestibule.add(sectorSign);

      // World-space OBB collider covering the entire protruding vestibule + locked door
      const vestCenterLocal = new THREE.Vector3(0, 0, vestibuleZ + 0.1);
      vestCenterLocal.applyAxisAngle(new THREE.Vector3(0, 1, 0), doorYaw);
      this.boxColliders.push({
        cx: x + vestCenterLocal.x,
        cz: z + vestCenterLocal.z,
        halfW: 1.44,
        halfD: 1.05,
        yaw: doorYaw,
      });

      const trigLocal = new THREE.Vector3(0, 0, radius + 2.25);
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
      this.circleColliders.push({ x, z, radius: radius + 0.55 });
    };

    buildSectorPod(
      -19.2,
      -93.2,
      4.8,
      'cryo',
      'inflatable_lab_pod',
      'SECTOR 03 · CRYOGENIC ARCHIVE',
      'LOCKED · FUTURE EXPEDITION',
      0.42
    );
    buildSectorPod(
      19.2,
      -93.2,
      4.6,
      'observatory',
      'inflatable_hydro_pod',
      'SECTOR 04 · DEEP OBSERVATORY',
      'LOCKED · FUTURE EXPEDITION',
      -0.42
    );

    // Corrugated Pressurized Tunnels connecting Enlarged Main Dome <-> Pods (with structural stanchions & solid colliders)
    const buildTunnel = (x1: number, z1: number, x2: number, z2: number) => {
      const p1 = new THREE.Vector3(x1, HAVEN_BASE_Y + 1.55, z1);
      const p2 = new THREE.Vector3(x2, HAVEN_BASE_Y + 1.55, z2);
      const dist = p1.distanceTo(p2);
      const mid = p1.clone().add(p2).multiplyScalar(0.5);

      const tunnelGroup = new THREE.Group();
      tunnelGroup.position.copy(mid);
      tunnelGroup.lookAt(p2);

      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(1.26, 1.26, dist, 20),
        inflatableMat
      );
      cyl.rotation.x = Math.PI / 2;
      tunnelGroup.add(cyl);

      // End docking collars
      [-dist * 0.48, dist * 0.48].forEach((cz) => {
        const collar = new THREE.Mesh(
          new THREE.CylinderGeometry(1.42, 1.42, 0.34, 20),
          compositeWallMat
        );
        collar.rotation.x = Math.PI / 2;
        collar.position.z = cz;
        tunnelGroup.add(collar);
      });

      const ringCount = Math.max(4, Math.floor(dist / 0.85));
      for (let i = 0; i <= ringCount; i++) {
        const rz = -dist * 0.45 + (i / ringCount) * (dist * 0.9);
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.3, 0.08, 8, 22),
          structuralSteelMat
        );
        ring.position.z = rz;
        tunnelGroup.add(ring);
      }

      [-1.42, 1.42].forEach((px) => {
        const pipe = new THREE.Mesh(
          new THREE.CylinderGeometry(0.085, 0.085, dist, 8),
          structuralSteelMat
        );
        pipe.rotation.x = Math.PI / 2;
        pipe.position.set(px, -0.35, 0);
        tunnelGroup.add(pipe);

        // Support stanchions to asteroid surface
        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.09, 0.14, 1.65, 8),
          structuralSteelMat
        );
        leg.position.set(px * 0.8, -1.0, 0);
        tunnelGroup.add(leg);
      });

      this.rootGroup.add(tunnelGroup);

      // Solid OBB collider for the tunnel span
      const yaw = Math.atan2(x2 - x1, z2 - z1);
      this.boxColliders.push({
        cx: mid.x,
        cz: mid.z,
        halfW: 1.55,
        halfD: dist * 0.5 + 0.3,
        yaw,
      });
    };

    buildTunnel(-11.8, -92.6, -15.0, -93.2);
    buildTunnel(11.8, -92.6, 15.0, -93.2);

    // 6. Solar Wings, External Water Tanks & Deep-Space Comms Array
    const buildSolarWing = (x: number, z: number, rotY: number) => {
      const wing = new THREE.Group();
      wing.position.set(x, HAVEN_BASE_Y, z);
      wing.rotation.y = rotY;

      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.24, 2.3, 10),
        structuralSteelMat
      );
      mast.position.y = 1.15;
      wing.add(mast);

      const panelMat = new THREE.MeshStandardMaterial({
        map: this.solarTex,
        roughness: 0.26,
        metalness: 0.65,
      });
      const panel = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.09, 2.0), panelMat);
      panel.position.y = 2.28;
      panel.rotation.x = 0.42;
      wing.add(panel);

      this.rootGroup.add(wing);
      this.boxColliders.push({ cx: x, cz: z, halfW: 2.35, halfD: 0.95, yaw: rotY });
    };

    buildSolarWing(-16.8, -79.2, 0.34);
    buildSolarWing(16.8, -79.2, -0.34);

    for (let i = 0; i < 2; i++) {
      const tx = 13.4 + i * 1.45;
      const tz = -84.2;
      const tank = new THREE.Mesh(
        new THREE.CylinderGeometry(0.58, 0.58, 2.8, 16),
        compositeWallMat
      );
      tank.position.set(tx, HAVEN_BASE_Y + 1.4, tz);
      this.rootGroup.add(tank);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.58, 14, 10), structuralSteelMat);
      cap.position.set(tx, HAVEN_BASE_Y + 2.8, tz);
      this.rootGroup.add(cap);
      this.circleColliders.push({ x: tx, z: tz, radius: 0.72 });
    }

    const commsGroup = new THREE.Group();
    commsGroup.position.set(13.8, HAVEN_BASE_Y, -104.2);
    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.18, 4.9, 10),
      structuralSteelMat
    );
    mast.position.y = 2.45;
    commsGroup.add(mast);

    const dish = new THREE.Mesh(
      new THREE.SphereGeometry(1.25, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.38),
      compositeWallMat
    );
    dish.position.set(0, 4.35, 0);
    dish.rotation.set(-0.65, 0.4, 0);
    commsGroup.add(dish);

    this.commsBeaconMat = new THREE.MeshBasicMaterial({ color: 0x5cd0d0 });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), this.commsBeaconMat);
    beacon.position.set(0, 4.95, 0);
    commsGroup.add(beacon);
    this.rootGroup.add(commsGroup);
    this.circleColliders.push({ x: 13.8, z: -104.2, radius: 1.05 });

    // 7. Subtle Drifting Lunar Dust / Environmental Particles on Asteroid 2 Exterior
    const dustCount = 105;
    const dustPos = new Float32Array(dustCount * 3);
    this.dustBasePos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 14.2 + Math.random() * 15.0;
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
        color: 0xd0d7e0,
        size: 0.14,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      })
    );
    this.rootGroup.add(this.dustPoints);

    // 8. Distant Orbital Asteroid Formations & Local CC0 Crater Boulders (with solid colliders)
    this.rootGroup.add(this.distantRocksGroup);
    const scatterAngles = [0.38, 0.85, 1.38, 1.92, 2.48, 3.12, 3.74, 4.38, 5.08, 5.72];
    scatterAngles.forEach((a, idx) => {
      const dist = 24.5 + (idx % 3) * 2.0;
      const bx = Math.cos(a) * dist;
      const bz = HAVEN_CENTER_Z + Math.sin(a) * dist;
      this.circleColliders.push({ x: bx, z: bz, radius: 1.35 + (idx % 3) * 0.25 });
    });

    Promise.all([
      assetManager.loadModelClone('/assets/models/moon_rock_02/moon_rock_02_1k.gltf', 2.4),
      assetManager.loadModelClone('/assets/models/moon_rock_03/moon_rock_03_1k.gltf', 2.8),
    ]).then(([rockA, rockB]) => {
      if (this.disposed) return;
      scatterAngles.forEach((a, idx) => {
        const template = idx % 2 === 0 ? rockA : rockB;
        if (!template) return;
        const dist = 24.5 + (idx % 3) * 2.0;
        const bx = Math.cos(a) * dist;
        const bz = HAVEN_CENTER_Z + Math.sin(a) * dist;
        const by = HAVEN_BASE_Y + this.computeTerrainOffsetY(bx, bz) - 0.35;
        const b = template.clone(true);
        b.userData.sharedAsset = true;
        b.position.set(bx, by, bz);
        b.rotation.y = a * 2.3;
        b.scale.setScalar(0.7 + (idx % 3) * 0.22);
        this.distantRocksGroup.add(b);
      });

      if (rockA) {
        const bgPositions: [number, number, number, number][] = [
          [-42, 16, -142, 4.0],
          [46, 20, -148, 4.6],
          [-28, -6, -155, 3.4],
          [32, -4, -135, 2.8],
          [-6, 12, -166, 3.6],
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

    // Keep greenhouse + apse + side pods + walkway smoothly graded
    if (distDome < 18.2) return 0;
    if (Math.abs(worldX) < 10.5 && worldZ > -115 && worldZ < -96) return 0;
    if (Math.abs(worldX) < 4.2 && worldZ > -85 && worldZ < -59) return 0;

    const edgeBlend = THREE.MathUtils.smoothstep(distDome, 18.2, 23.0);
    const relief =
      Math.sin(worldX * 0.24 + 0.5) * Math.cos(worldZ * 0.22) * 0.5 +
      Math.cos(worldX * 0.13 - worldZ * 0.16) * 0.32;
    const craterDist = Math.hypot(worldX + 21.0, worldZ + 75.0);
    const crater =
      craterDist < 5.5 ? -Math.cos((craterDist / 5.5) * Math.PI * 0.5) * 0.8 : 0;

    return (relief + crater) * edgeBlend;
  }

  public getWalkableHeight(x: number, z: number): number | null {
    const dCenter = Math.hypot(x, z - HAVEN_CENTER_Z);
    if (dCenter <= HAVEN_WALK_RADIUS + 1.4) {
      if (Math.abs(x) <= 2.3 && z <= -60.5 && z >= -77.6) {
        return HAVEN_BASE_Y + 0.12;
      }
      return HAVEN_BASE_Y + this.computeTerrainOffsetY(x, z);
    }
    return null;
  }

  /**
   * Solid geometric collision enforcement across the entire Asteroid 2 exterior:
   * blocks clipping through the dome walls, closed blast doors, airlock walls,
   * pressurized corridors, locked future-sector doors, equipment, and boulders.
   */
  public resolveExteriorCollision(pos: THREE.Vector3, allowEnterMainAirlock = false) {
    const PLAYER_R = 0.58;
    const dzCenter = pos.z - HAVEN_CENTER_Z;
    const dCenter = Math.hypot(pos.x, dzCenter);
    const onPathEntrance = Math.abs(pos.x) <= 2.75 && pos.z > -66 && pos.z <= -58;

    // 1. Asteroid 2 outer plateau perimeter clamp
    if (!onPathEntrance && dCenter > HAVEN_WALK_RADIUS - 0.7) {
      const a = Math.atan2(dzCenter, pos.x);
      pos.x = Math.cos(a) * (HAVEN_WALK_RADIUS - 0.7);
      pos.z = HAVEN_CENTER_Z + Math.sin(a) * (HAVEN_WALK_RADIUS - 0.7);
    }

    // 2. Main Airlock sliding blast doors (blocks unless opened, never traps transitioning player)
    const doorOpenAndAllowed = this.isDoorMostlyOpen() || allowEnterMainAirlock;
    if (!doorOpenAndAllowed && Math.abs(pos.x) < 1.55) {
      // Front face of doors is at z = -77.52 -> push exterior player back to z >= -76.84
      if (pos.z < -76.84 && pos.z > -78.35) {
        pos.z = -76.84;
      }
    }

    // 3. Oriented Box Colliders (airlock side walls, corridors, protruding locked vestibules, solar wings)
    for (let i = 0; i < this.boxColliders.length; i++) {
      const b = this.boxColliders[i];
      const dx = pos.x - b.cx;
      const dz = pos.z - b.cz;
      const cos = Math.cos(-b.yaw);
      const sin = Math.sin(-b.yaw);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;

      const ex = b.halfW + PLAYER_R;
      const ez = b.halfD + PLAYER_R;
      if (Math.abs(lx) < ex && Math.abs(lz) < ez) {
        const penX = ex - Math.abs(lx);
        const penZ = ez - Math.abs(lz);
        let pushLx = lx;
        let pushLz = lz;
        if (penX < penZ) {
          pushLx = lx >= 0 ? ex : -ex;
        } else {
          pushLz = lz >= 0 ? ez : -ez;
        }
        const invCos = Math.cos(b.yaw);
        const invSin = Math.sin(b.yaw);
        pos.x = b.cx + pushLx * invCos - pushLz * invSin;
        pos.z = b.cz + pushLx * invSin + pushLz * invCos;
      }
    }

    // 4. Main Greenhouse Dome Wall & Northern Conservatory Apse Exterior Push-Out
    // (Allowed to pass into the airlock entrance vestibule ONLY within x in [-1.18, 1.18] and z > -81.8 when open)
    const inFrontAirlockCorridor =
      Math.abs(pos.x) < 1.2 && pos.z > -81.8 && pos.z < -76.8 && doorOpenAndAllowed;
    if (!inFrontAirlockCorridor) {
      const dDome = Math.hypot(pos.x - GREENHOUSE_CENTER_X, pos.z - GREENHOUSE_CENTER_Z);
      const domeBlockR = GREENHOUSE_DOME_RADIUS + 0.55 + PLAYER_R;
      if (dDome < domeBlockR && dDome > 0.0001) {
        // Check if on southern airlock doorway line while closed — handled cleanly by door push above,
        // otherwise push radially outward around the dome circumference
        const scale = domeBlockR / dDome;
        pos.x = GREENHOUSE_CENTER_X + (pos.x - GREENHOUSE_CENTER_X) * scale;
        pos.z = GREENHOUSE_CENTER_Z + (pos.z - GREENHOUSE_CENTER_Z) * scale;
      }
    }

    const dApse = Math.hypot(pos.x - APSE_CENTER_X, pos.z - APSE_CENTER_Z);
    const apseBlockR = APSE_RADIUS + 0.45 + PLAYER_R;
    if (dApse < apseBlockR && dApse > 0.0001) {
      const scale = apseBlockR / dApse;
      pos.x = APSE_CENTER_X + (pos.x - APSE_CENTER_X) * scale;
      pos.z = APSE_CENTER_Z + (pos.z - APSE_CENTER_Z) * scale;
    }

    // 5. Circular Colliders (pods, tanks, comms dish, crater boulders)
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
      Math.hypot(pos.x - AIRLOCK_TRIGGER_POS.x, pos.z - AIRLOCK_TRIGGER_POS.z) < 3.6
    );
  }

  public getNearbyLockedDoor(pos: THREE.Vector3): LockedSectorDoorInfo | null {
    for (const d of this.lockedDoors) {
      const dist = Math.hypot(pos.x - d.triggerPos.x, pos.z - d.triggerPos.z);
      if (dist < 2.95) return d;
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

  public isAirlockDoorBlocking(): boolean {
    return !this.isDoorMostlyOpen();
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
    this.airlockLeftDoor.position.x = -0.61 - slideOffset;
    this.airlockRightDoor.position.x = 0.61 + slideOffset;

    this.airlockLedMat.emissive.setHex(this.targetDoorOpen ? 0x52f29e : 0xf4a261);
    this.greenhouseWindowLight.intensity = 1.82 + Math.sin(elapsed * 1.4) * 0.14;
    this.commsBeaconMat.color.setHex(Math.sin(elapsed * 3.0) > 0.3 ? 0x5cd0d0 : 0x26547c);

    for (const d of this.lockedDoors) {
      if (d.shakeTimer > 0) {
        d.shakeTimer = Math.max(0, d.shakeTimer - delta);
        const s = Math.sin(d.shakeTimer * 48) * 0.024 * (d.shakeTimer / 0.55);
        d.doorGroup.position.x = d.basePos.x + s;
        d.ledMat.emissiveIntensity = 1.9;
      } else {
        d.doorGroup.position.x = d.basePos.x;
        d.ledMat.emissiveIntensity = 0.72 + Math.sin(elapsed * 2.2) * 0.16;
      }
    }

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
