import * as THREE from 'three';
import { disposeObject3DTree } from '../experiences/utils/proceduralShapes';
import { EnvironmentStatus } from './types';

const _toPlayer = new THREE.Vector3();
const _toTarget = new THREE.Vector3();

/**
 * Compact, realistic autonomous botanical maintenance rover inside The Verdant Haven.
 * Moves quietly between planting beds, inspects leaves, turns toward the player when
 * approached, and displays calm diagnostic messages without blocking gameplay.
 */
export class GreenhouseRobot {
  public readonly rootGroup = new THREE.Group();
  public readonly position = new THREE.Vector3(-2.6, 0, -87.4);

  private readonly headGroup = new THREE.Group();
  private readonly armLeft = new THREE.Group();
  private readonly armRight = new THREE.Group();
  private readonly wheels: THREE.Mesh[] = [];
  private readonly statusLedMat: THREE.MeshStandardMaterial;

  private readonly screenCanvas: HTMLCanvasElement;
  private readonly screenCtx: CanvasRenderingContext2D;
  private readonly screenTex: THREE.CanvasTexture;

  private baseWaypoints: THREE.Vector3[] = [];
  private gardenWaypoints: THREE.Vector3[] = [];
  private gardenUnlocked = false;
  private waypointIndex = 0;
  private dwellTimer = 2.0;
  private currentYaw = 0;
  private messageTimer = 0;
  private currentStatusText = 'Humidity levels stable.';
  private inspectNoteIdx = 0;

  constructor(floorY: number) {
    this.rootGroup.name = 'greenhouse_maintenance_robot';
    this.position.set(-2.8, floorY, -87.2);
    this.rootGroup.position.copy(this.position);

    this.baseWaypoints = [
      new THREE.Vector3(-2.8, floorY, -87.2),
      new THREE.Vector3(-3.3, floorY, -91.8),
      new THREE.Vector3(2.4, floorY, -93.2),
      new THREE.Vector3(3.1, floorY, -87.6),
    ];
    this.gardenWaypoints = [
      ...this.baseWaypoints,
      new THREE.Vector3(-0.35, floorY, -99.2),
      new THREE.Vector3(1.45, floorY, -101.3),
    ];

    const whiteMat = new THREE.MeshStandardMaterial({
      color: 0xe6ebf0,
      roughness: 0.44,
      metalness: 0.14,
    });
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x4b5666,
      roughness: 0.34,
      metalness: 0.74,
    });
    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0x1e242b,
      roughness: 0.88,
      metalness: 0.05,
    });
    this.statusLedMat = new THREE.MeshStandardMaterial({
      color: 0x62d9a8,
      emissive: 0x3ec986,
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });

    // Lower titanium wheel bogie chassis
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.52), metalMat);
    chassis.position.y = 0.12;
    this.rootGroup.add(chassis);

    const wheelGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.055, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    [
      [-0.24, 0.08, 0.18],
      [0.24, 0.08, 0.18],
      [-0.24, 0.08, -0.18],
      [0.24, 0.08, -0.18],
    ].forEach(([wx, wy, wz]) => {
      const w = new THREE.Mesh(wheelGeo, rubberMat);
      w.position.set(wx, wy, wz);
      this.rootGroup.add(w);
      this.wheels.push(w);
    });

    // Rounded matte-white instrument housing
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.32, 18), whiteMat);
    body.position.y = 0.32;
    this.rootGroup.add(body);

    const upperTrim = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.018, 8, 24), metalMat);
    upperTrim.rotation.x = Math.PI / 2;
    upperTrim.position.y = 0.46;
    this.rootGroup.add(upperTrim);

    // Small recessed diagnostic screen on front chest (muted non-cartoon display)
    this.screenCanvas = document.createElement('canvas');
    this.screenCanvas.width = 320;
    this.screenCanvas.height = 128;
    this.screenCtx = this.screenCanvas.getContext('2d')!;
    this.screenTex = new THREE.CanvasTexture(this.screenCanvas);
    this.screenTex.colorSpace = THREE.SRGBColorSpace;
    this.renderScreen(this.currentStatusText);

    const screenBezel = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.04), metalMat);
    screenBezel.position.set(0, 0.34, 0.22);
    this.rootGroup.add(screenBezel);

    const screenFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.23, 0.095),
      new THREE.MeshBasicMaterial({ map: this.screenTex })
    );
    screenFace.position.set(0, 0.34, 0.242);
    this.rootGroup.add(screenFace);

    // Articulated slender botanical manipulator arms
    const buildArm = (side: -1 | 1, armPivot: THREE.Group) => {
      armPivot.position.set(side * 0.24, 0.36, 0.02);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.014, 0.2, 8), metalMat);
      upper.position.set(0, -0.07, 0.08);
      upper.rotation.x = 0.65;
      armPivot.add(upper);

      const claw = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.024, 0.055), whiteMat);
      claw.position.set(0, -0.14, 0.17);
      armPivot.add(claw);
      this.rootGroup.add(armPivot);
    };
    buildArm(-1, this.armLeft);
    buildArm(1, this.armRight);

    // Compact optical sensor turret (single recessed lens + subtle LED bar, no cartoon eyes)
    this.headGroup.position.set(0, 0.56, 0);
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.14, 16), whiteMat);
    this.headGroup.add(turret);

    const sensorVisor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.08), metalMat);
    sensorVisor.position.set(0, 0.01, 0.09);
    this.headGroup.add(sensorVisor);

    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.03, 12),
      new THREE.MeshStandardMaterial({ color: 0x1a2736, roughness: 0.15, metalness: 0.8 })
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0.01, 0.125);
    this.headGroup.add(lens);

    const statusBar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.014, 0.02), this.statusLedMat);
    statusBar.position.set(0, 0.06, 0.105);
    this.headGroup.add(statusBar);

    this.rootGroup.add(this.headGroup);
  }

  public setGardenUnlocked(unlocked: boolean) {
    this.gardenUnlocked = unlocked;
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
    // Periodically refresh subtle telemetry text based on actual greenhouse status
    this.messageTimer += delta;
    if (this.messageTimer > 6.5) {
      this.messageTimer = 0;
      let nextMsg = 'Greenhouse conditions optimal.';
      if (env.reservoirPct < 35) {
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

    const distToPlayer = Math.hypot(playerPos.x - this.position.x, playerPos.z - this.position.z);
    if (distToPlayer < 2.35) {
      // Pause calmly and turn sensor head toward player when nearby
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
      return;
    }

    const activeWaypoints = this.gardenUnlocked ? this.gardenWaypoints : this.baseWaypoints;
    const target = activeWaypoints[this.waypointIndex % activeWaypoints.length];
    _toTarget.set(target.x - this.position.x, 0, target.z - this.position.z);
    const dist = _toTarget.length();

    if (dist < 0.25) {
      this.dwellTimer -= delta;
      // Subtle leaf/soil tending gesture while paused at a planter
      this.armLeft.rotation.x = Math.sin(elapsed * 3.2) * 0.14;
      this.armRight.rotation.x = Math.cos(elapsed * 3.2) * 0.14;
      this.headGroup.rotation.y = Math.sin(elapsed * 1.6) * 0.25;
      if (this.dwellTimer <= 0) {
        this.waypointIndex = (this.waypointIndex + 1) % activeWaypoints.length;
        this.dwellTimer = 3.2 + (this.waypointIndex % 3) * 1.4;
      }
    } else {
      _toTarget.normalize();
      const speed = 0.62;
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
        w.rotation.x += speed * delta * 6.5;
      });
      this.headGroup.rotation.y = THREE.MathUtils.damp(this.headGroup.rotation.y, 0, 4, delta);
      this.armLeft.rotation.x = THREE.MathUtils.damp(this.armLeft.rotation.x, 0, 4, delta);
      this.armRight.rotation.x = THREE.MathUtils.damp(this.armRight.rotation.x, 0, 4, delta);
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
