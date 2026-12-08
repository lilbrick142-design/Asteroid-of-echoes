import * as THREE from 'three';
import { disposeObject3DTree } from '../experiences/utils/proceduralShapes';
import { EnvironmentStatus } from './types';
import { isInRobotKeepClear } from './InteriorWalkArea';
import { ROBOT_KEEP_CLEAR } from './layout';

const _toPlayer = new THREE.Vector3();
const _toTarget = new THREE.Vector3();

/**
 * Autonomous 6-wheel botanical maintenance rover inside The Verdant Haven.
 * Features rocker-bogie wheel suspension, dual multi-joint manipulator arms,
 * optical gimbal mast, diagnostic display, and smooth obstacle-free patrolling
 * around the expanded greenhouse beds and Heaven's Garden.
 */
export class GreenhouseRobot {
  public readonly rootGroup = new THREE.Group();
  public readonly position = new THREE.Vector3(-3.3, 0, -86.4);

  private readonly headGroup = new THREE.Group();
  private readonly armLeft = new THREE.Group();
  private readonly armRight = new THREE.Group();
  private readonly forearmLeft = new THREE.Group();
  private readonly forearmRight = new THREE.Group();
  private readonly wheels: THREE.Mesh[] = [];
  private readonly statusLedMat: THREE.MeshStandardMaterial;
  private readonly scannerLensMat: THREE.MeshStandardMaterial;

  private readonly screenCanvas: HTMLCanvasElement;
  private readonly screenCtx: CanvasRenderingContext2D;
  private readonly screenTex: THREE.CanvasTexture;

  private baseWaypoints: THREE.Vector3[] = [];
  private gardenWaypoints: THREE.Vector3[] = [];
  private companionParkPos: THREE.Vector3;
  private gardenUnlocked = false;
  private levelCompleted = false;
  private waypointIndex = 0;
  private dwellTimer = 2.0;
  private currentYaw = 0;
  private messageTimer = 0;
  private currentStatusText = 'Humidity levels stable.';
  private inspectNoteIdx = 0;

  constructor(floorY: number) {
    this.rootGroup.name = 'greenhouse_maintenance_robot';
    this.position.set(-3.3, floorY, -86.4);
    this.rootGroup.position.copy(this.position);
    // Companion parking spot beside the Hero Rose mound (-1.65, -106.8), outside portal keep-clear & inside wall arc r<=4.0
    this.companionParkPos = new THREE.Vector3(0.15, floorY, -106.75);

    this.baseWaypoints = [
      new THREE.Vector3(-3.3, floorY, -86.4),
      new THREE.Vector3(-3.8, floorY, -90.8),
      new THREE.Vector3(-3.2, floorY, -95.4),
      new THREE.Vector3(3.2, floorY, -95.4),
      new THREE.Vector3(3.8, floorY, -90.8),
      new THREE.Vector3(3.3, floorY, -86.4),
    ];
    this.gardenWaypoints = [
      ...this.baseWaypoints,
      new THREE.Vector3(2.85, floorY, -99.8),
      new THREE.Vector3(2.45, floorY, -104.2),
      new THREE.Vector3(-2.65, floorY, -102.2),
    ];

    const whiteMat = new THREE.MeshStandardMaterial({
      color: 0xe2e7ec,
      roughness: 0.44,
      metalness: 0.16,
    });
    const sageTrimMat = new THREE.MeshStandardMaterial({
      color: 0x5c8b76,
      roughness: 0.48,
      metalness: 0.22,
    });
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x454f5e,
      roughness: 0.34,
      metalness: 0.76,
    });
    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0x1d232a,
      roughness: 0.88,
      metalness: 0.05,
    });
    this.statusLedMat = new THREE.MeshStandardMaterial({
      color: 0x58cf9e,
      emissive: 0x3ec986,
      emissiveIntensity: 0.78,
      roughness: 0.25,
    });
    this.scannerLensMat = new THREE.MeshStandardMaterial({
      color: 0x264b5c,
      emissive: 0x4cc9c9,
      emissiveIntensity: 0.4,
      roughness: 0.18,
      metalness: 0.72,
    });

    // Lower titanium wheel bogie chassis + rocker struts
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.56), metalMat);
    chassis.position.y = 0.13;
    this.rootGroup.add(chassis);

    const sideBarGeo = new THREE.BoxGeometry(0.04, 0.04, 0.46);
    [-0.22, 0.22].forEach((sx) => {
      const bar = new THREE.Mesh(sideBarGeo, metalMat);
      bar.position.set(sx, 0.11, 0);
      this.rootGroup.add(bar);
    });

    const wheelGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.052, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.06, 12);
    hubGeo.rotateZ(Math.PI / 2);
    [
      [-0.26, 0.072, 0.2],
      [0.26, 0.072, 0.2],
      [-0.26, 0.072, 0.0],
      [0.26, 0.072, 0.0],
      [-0.26, 0.072, -0.2],
      [0.26, 0.072, -0.2],
    ].forEach(([wx, wy, wz]) => {
      const w = new THREE.Mesh(wheelGeo, rubberMat);
      w.position.set(wx, wy, wz);
      const hub = new THREE.Mesh(hubGeo, metalMat);
      w.add(hub);
      this.rootGroup.add(w);
      this.wheels.push(w);
    });

    // Instrument chassis shell + sage collar + dorsal handle
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.34, 20), whiteMat);
    body.position.y = 0.34;
    this.rootGroup.add(body);

    const midBand = new THREE.Mesh(new THREE.CylinderGeometry(0.238, 0.242, 0.065, 20), sageTrimMat);
    midBand.position.y = 0.24;
    this.rootGroup.add(midBand);

    const upperTrim = new THREE.Mesh(new THREE.TorusGeometry(0.222, 0.018, 8, 24), metalMat);
    upperTrim.rotation.x = Math.PI / 2;
    upperTrim.position.y = 0.5;
    this.rootGroup.add(upperTrim);

    // Sample tray pocket mounted on back
    const backPack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.12), metalMat);
    backPack.position.set(0, 0.33, -0.23);
    this.rootGroup.add(backPack);

    // Recessed diagnostic display
    this.screenCanvas = document.createElement('canvas');
    this.screenCanvas.width = 320;
    this.screenCanvas.height = 128;
    this.screenCtx = this.screenCanvas.getContext('2d')!;
    this.screenTex = new THREE.CanvasTexture(this.screenCanvas);
    this.screenTex.colorSpace = THREE.SRGBColorSpace;
    this.renderScreen(this.currentStatusText);

    const screenBezel = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.125, 0.045), metalMat);
    screenBezel.position.set(0, 0.37, 0.23);
    this.rootGroup.add(screenBezel);

    const screenFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 0.098),
      new THREE.MeshBasicMaterial({ map: this.screenTex })
    );
    screenFace.position.set(0, 0.37, 0.254);
    this.rootGroup.add(screenFace);

    // Dual 2-segment articulated botanical manipulator arms
    const buildArm = (side: -1 | 1, armPivot: THREE.Group, forearmPivot: THREE.Group) => {
      armPivot.position.set(side * 0.255, 0.4, 0.02);
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), metalMat);
      armPivot.add(shoulder);

      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.015, 0.16, 8), metalMat);
      upper.position.set(0, -0.075, 0.045);
      upper.rotation.x = 0.5;
      armPivot.add(upper);

      forearmPivot.position.set(0, -0.145, 0.088);
      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), sageTrimMat);
      forearmPivot.add(elbow);

      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.011, 0.13, 8), whiteMat);
      lower.position.set(0, -0.02, 0.062);
      lower.rotation.x = 1.25;
      forearmPivot.add(lower);

      const clawBase = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.022, 0.048), metalMat);
      clawBase.position.set(0, -0.038, 0.13);
      forearmPivot.add(clawBase);

      armPivot.add(forearmPivot);
      this.rootGroup.add(armPivot);
    };
    buildArm(-1, this.armLeft, this.forearmLeft);
    buildArm(1, this.armRight, this.forearmRight);

    // Neck post + Pan-Tilt Botanical Sensor Head
    const neckPost = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.12, 12), metalMat);
    neckPost.position.set(0, 0.54, 0);
    this.rootGroup.add(neckPost);

    this.headGroup.position.set(0, 0.64, 0);
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.13, 18), whiteMat);
    this.headGroup.add(turret);

    const sensorVisor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.058, 0.09), metalMat);
    sensorVisor.position.set(0, 0.01, 0.09);
    this.headGroup.add(sensorVisor);

    const lensMain = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.034, 14),
      this.scannerLensMat
    );
    lensMain.rotation.x = Math.PI / 2;
    lensMain.position.set(-0.025, 0.01, 0.128);
    this.headGroup.add(lensMain);

    const lensAux = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.032, 12),
      this.scannerLensMat
    );
    lensAux.rotation.x = Math.PI / 2;
    lensAux.position.set(0.035, 0.01, 0.128);
    this.headGroup.add(lensAux);

    const statusBar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.014, 0.02), this.statusLedMat);
    statusBar.position.set(0, 0.06, 0.108);
    this.headGroup.add(statusBar);

    this.rootGroup.add(this.headGroup);
  }

  public setGardenUnlocked(unlocked: boolean) {
    this.gardenUnlocked = unlocked;
  }

  public setLevelCompleted(completed: boolean) {
    if (this.levelCompleted === completed) return;
    this.levelCompleted = completed;
    if (completed) {
      this.currentStatusText = 'Sanctuary in full bloom.';
      this.renderScreen(this.currentStatusText);
    }
  }

  public getStatusText(): string {
    return this.currentStatusText;
  }

  public cycleManualInspection(): string {
    const messages = [
      'Humidity levels stable.',
      'New growth detected.',
      'Soil oxygenation nominal.',
      this.gardenUnlocked ? "Heaven's Garden thriving." : 'Greenhouse conditions optimal.',
    ];
    this.inspectNoteIdx = (this.inspectNoteIdx + 1) % messages.length;
    this.currentStatusText = messages[this.inspectNoteIdx];
    this.renderScreen(this.currentStatusText);
    return this.currentStatusText;
  }

  private renderScreen(text: string) {
    const ctx = this.screenCtx;
    ctx.fillStyle = '#0c1922';
    ctx.fillRect(0, 0, 320, 128);
    ctx.strokeStyle = '#4ea88a';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 308, 116);

    ctx.fillStyle = '#6ee7b7';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText('UNIT VH-R2 · BOTANY', 18, 36);

    ctx.fillStyle = '#e2f1ea';
    ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(text, 18, 82, 284);
    this.screenTex.needsUpdate = true;
  }

  public update(
    delta: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    env: EnvironmentStatus,
    maturedCount: number
  ) {
    this.messageTimer += delta;
    if (this.messageTimer > 6.5) {
      this.messageTimer = 0;
      let nextMsg = 'Greenhouse conditions optimal.';
      if (this.levelCompleted) {
        nextMsg = env.reservoirPct < 35
          ? 'Reservoir low — garden resting.'
          : 'Sanctuary in full bloom.';
      } else if (env.reservoirPct < 35) {
        nextMsg = 'Water reservoir needs attention.';
      } else if (env.humidityPct > 80) {
        nextMsg = 'Elevated misting humidity.';
      } else if (maturedCount >= 1) {
        nextMsg = this.gardenUnlocked ? "Heaven's Garden thriving." : 'New growth detected.';
      } else {
        nextMsg = 'Humidity levels stable.';
      }
      if (nextMsg !== this.currentStatusText) {
        this.currentStatusText = nextMsg;
        this.renderScreen(nextMsg);
      }
    }

    const inKeepClear = isInRobotKeepClear(this.position.x, this.position.z);
    const distToPlayer = Math.hypot(playerPos.x - this.position.x, playerPos.z - this.position.z);

    // If stopped inside the portal keep-clear zone near the player, sidestep smoothly to the nearer flank
    if (distToPlayer < 2.35 && inKeepClear) {
      const sideSign = this.position.x >= 0 ? 1 : -1;
      const escapeX = sideSign * (ROBOT_KEEP_CLEAR.maxX + 0.55);
      const dx = escapeX - this.position.x;
      const step = Math.sign(dx) * Math.min(Math.abs(dx), 0.95 * delta);
      this.position.x += step;
      this.rootGroup.position.copy(this.position);
      this.wheels.forEach((w) => {
        w.rotation.x += Math.abs(step) * 6.8;
      });
    } else if (distToPlayer < 2.35) {
      _toPlayer.set(playerPos.x - this.position.x, 0, playerPos.z - this.position.z);
      if (_toPlayer.lengthSq() > 0.001) {
        const targetYaw = Math.atan2(_toPlayer.x, _toPlayer.z);
        let diff = targetYaw - this.currentYaw;
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        this.currentYaw += diff * Math.min(1, delta * 3.5);
        this.rootGroup.rotation.y = this.currentYaw;
      }
      this.headGroup.rotation.y = Math.sin(elapsed * 1.4) * 0.08;
      this.armLeft.rotation.x = Math.sin(elapsed * 2.0) * 0.04;
      this.armRight.rotation.x = -Math.sin(elapsed * 2.0) * 0.04;
      this.scannerLensMat.emissiveIntensity = this.levelCompleted ? 0.68 : 0.55;
      return;
    }

    // Companion mode after level completion: cruise via outer flank (never linger in portal) and park beside the Hero Rose
    if (this.levelCompleted) {
      let goalX = this.companionParkPos.x;
      let goalZ = this.companionParkPos.z;
      // Route around the keep-clear rectangle if approaching from the south main dome
      if (this.position.z > -103.2 && Math.abs(this.position.x) < ROBOT_KEEP_CLEAR.maxX + 0.35) {
        goalX = this.position.x >= 0 ? 2.85 : -2.85;
        goalZ = -103.6;
      }
      _toTarget.set(goalX - this.position.x, 0, goalZ - this.position.z);
      const distGoal = _toTarget.length();
      if (distGoal < 0.22 && Math.hypot(this.companionParkPos.x - this.position.x, this.companionParkPos.z - this.position.z) < 0.3) {
        // Gently face the Hero Rose mound (-1.65, -106.8) with warm attentive motion
        const roseYaw = Math.atan2(-1.65 - this.position.x, -106.8 - this.position.z);
        let diff = roseYaw - this.currentYaw;
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        this.currentYaw += diff * Math.min(1, delta * 2.6);
        this.rootGroup.rotation.y = this.currentYaw;
        this.headGroup.rotation.y = Math.sin(elapsed * 0.85) * 0.14;
        this.armLeft.rotation.x = Math.sin(elapsed * 1.4) * 0.06;
        this.armRight.rotation.x = Math.cos(elapsed * 1.4) * 0.06;
        this.forearmLeft.rotation.x = Math.sin(elapsed * 1.4 + 0.5) * 0.05;
        this.forearmRight.rotation.x = Math.cos(elapsed * 1.4 + 0.5) * 0.05;
        this.scannerLensMat.emissiveIntensity = 0.62 + Math.sin(elapsed * 2.2) * 0.12;
        this.statusLedMat.emissive.setHex(0x6ee7b7);
        return;
      }
      _toTarget.normalize();
      const speed = 0.78;
      this.position.x += _toTarget.x * speed * delta;
      this.position.z += _toTarget.z * speed * delta;
      this.rootGroup.position.copy(this.position);
      const desiredYaw = Math.atan2(_toTarget.x, _toTarget.z);
      let diff = desiredYaw - this.currentYaw;
      while (diff < -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      this.currentYaw += diff * Math.min(1, delta * 4.2);
      this.rootGroup.rotation.y = this.currentYaw;
      this.wheels.forEach((w) => {
        w.rotation.x += speed * delta * 6.8;
      });
      this.statusLedMat.emissive.setHex(0x6ee7b7);
      return;
    }

    const activeWaypoints = this.gardenUnlocked ? this.gardenWaypoints : this.baseWaypoints;
    const target = activeWaypoints[this.waypointIndex % activeWaypoints.length];
    _toTarget.set(target.x - this.position.x, 0, target.z - this.position.z);
    const dist = _toTarget.length();

    if (dist < 0.25) {
      // Never dwell inside the portal keep-clear zone
      if (inKeepClear) {
        this.waypointIndex = (this.waypointIndex + 1) % activeWaypoints.length;
        this.dwellTimer = 3.2;
      } else {
        this.dwellTimer -= delta;
        this.armLeft.rotation.x = Math.sin(elapsed * 3.0) * 0.14;
        this.armRight.rotation.x = Math.cos(elapsed * 3.0) * 0.14;
        this.forearmLeft.rotation.x = Math.sin(elapsed * 3.0 + 0.6) * 0.12;
        this.forearmRight.rotation.x = Math.cos(elapsed * 3.0 + 0.6) * 0.12;
        this.headGroup.rotation.y = Math.sin(elapsed * 1.5) * 0.26;
        this.scannerLensMat.emissiveIntensity = 0.72 + Math.sin(elapsed * 5.0) * 0.22;
        if (this.dwellTimer <= 0) {
          this.waypointIndex = (this.waypointIndex + 1) % activeWaypoints.length;
          this.dwellTimer = 3.2 + (this.waypointIndex % 3) * 1.4;
        }
      }
    } else {
      _toTarget.normalize();
      const speed = 0.66;
      this.position.x += _toTarget.x * speed * delta;
      this.position.z += _toTarget.z * speed * delta;
      this.rootGroup.position.copy(this.position);

      const desiredYaw = Math.atan2(_toTarget.x, _toTarget.z);
      let diff = desiredYaw - this.currentYaw;
      while (diff < -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      this.currentYaw += diff * Math.min(1, delta * 4.2);
      this.rootGroup.rotation.y = this.currentYaw;

      this.wheels.forEach((w) => {
        w.rotation.x += speed * delta * 6.8;
      });
      this.headGroup.rotation.y = THREE.MathUtils.damp(this.headGroup.rotation.y, 0, 4, delta);
      this.armLeft.rotation.x = THREE.MathUtils.damp(this.armLeft.rotation.x, 0, 4, delta);
      this.armRight.rotation.x = THREE.MathUtils.damp(this.armRight.rotation.x, 0, 4, delta);
      this.forearmLeft.rotation.x = THREE.MathUtils.damp(this.forearmLeft.rotation.x, 0, 4, delta);
      this.forearmRight.rotation.x = THREE.MathUtils.damp(this.forearmRight.rotation.x, 0, 4, delta);
      this.scannerLensMat.emissiveIntensity = 0.36;
    }

    this.statusLedMat.emissive.setHex(
      env.reservoirPct < 35 ? 0xf4a261 : 0x3ec986
    );
  }

  public dispose() {
    this.screenTex.dispose();
    disposeObject3DTree(this.rootGroup);
  }
}
