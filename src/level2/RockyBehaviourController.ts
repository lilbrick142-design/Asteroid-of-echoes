import * as THREE from 'three';
import { resolveInteriorWalkPoint } from './InteriorWalkArea';
import {
  ARCHIVE_SHELF_POS,
  CONTROL_CENTER_POS,
  CONTROL_CONSOLE_W_POS,
  ENERGY_CORE_POS,
  INTERIOR_FLOOR_Y,
  LOUNGE_COFFEE_TABLE_POS,
  RESTING_BUNK_POS,
  STUDY_DESK_POS,
  WINDOW_STAND_POS,
} from './layout';
import { RockyCharacter } from './RockyCharacter';
import {
  CurvedArcCollider2D,
  InteriorCollider,
  OrientedBoxCollider2D,
  RockyBehaviorState,
  RockyWaypoint,
} from './types';

const WAYPOINTS: RockyWaypoint[] = [
  {
    id: 'wp_resting_window',
    state: 'resting_window',
    pos: new THREE.Vector3(-0.85, INTERIOR_FLOOR_Y, -104.85),
    lookAt: new THREE.Vector3(0, INTERIOR_FLOOR_Y + 0.9, -107.6),
    minStaySec: 8,
    maxStaySec: 15,
  },
  {
    id: 'wp_lounge_sofa',
    state: 'resting_window',
    pos: new THREE.Vector3(-0.85, INTERIOR_FLOOR_Y, -103.65),
    lookAt: LOUNGE_COFFEE_TABLE_POS.clone().add(new THREE.Vector3(0, 0.45, 0)),
    minStaySec: 6,
    maxStaySec: 12,
  },
  {
    id: 'wp_control_console',
    state: 'inspecting_console',
    pos: new THREE.Vector3(-1.45, INTERIOR_FLOOR_Y, -94.15),
    lookAt: CONTROL_CONSOLE_W_POS.clone().lerp(CONTROL_CENTER_POS, 0.25),
    minStaySec: 6,
    maxStaySec: 11,
  },
  {
    id: 'wp_curious_desk',
    state: 'curious_desk',
    pos: new THREE.Vector3(-6.85, INTERIOR_FLOOR_Y, -91.25),
    lookAt: STUDY_DESK_POS.clone().add(new THREE.Vector3(0, 0.75, 0)),
    minStaySec: 7,
    maxStaySec: 13,
  },
  {
    id: 'wp_archive_shelf',
    state: 'watching_archive',
    pos: new THREE.Vector3(7.35, INTERIOR_FLOOR_Y, -95.25),
    lookAt: ARCHIVE_SHELF_POS.clone().add(new THREE.Vector3(0, 0.9, 0)),
    minStaySec: 7,
    maxStaySec: 12,
  },
  {
    id: 'wp_eng_inspect',
    state: 'inspecting_console',
    pos: new THREE.Vector3(6.05, INTERIOR_FLOOR_Y, -86.95),
    lookAt: ENERGY_CORE_POS.clone().add(new THREE.Vector3(0, 0.85, 0)),
    minStaySec: 6,
    maxStaySec: 10,
  },
];

const _desiredDir = new THREE.Vector3();
const _avoidPlayer = new THREE.Vector3();
const _prevPos = new THREE.Vector3();
const _tangentDir = new THREE.Vector3();

/**
 * Autonomous state-machine navigation & social behavior controller for Rocky inside
 * The Memory Deck. Handles waypoint roaming across dome zones (including the NE lounge),
 * escorting near the player, tangential obstacle avoidance, anti-stuck recovery,
 * and subtle chime/tap audio cues.
 */
export class RockyBehaviourController {
  public readonly character = new RockyCharacter();
  public state: RockyBehaviorState = 'resting_window';
  public currentPos = new THREE.Vector3(-0.95, INTERIOR_FLOOR_Y, -104.7);

  private currentYaw = Math.PI;
  private targetPos = WAYPOINTS[0].pos.clone();
  private targetLookAt = WAYPOINTS[0].lookAt.clone();
  private waypointIndex = 0;
  private stayTimer = 6.0;
  private isMoving = false;
  private stuckTimer = 0;
  private tapStepTimer = 0;
  private tangentSign = 1;

  constructor(
    private readonly onFootTap?: () => void,
    private readonly onChime?: () => void
  ) {
    this.character.rootGroup.position.copy(this.currentPos);
    this.character.rootGroup.rotation.y = this.currentYaw;
  }

  public resetToWelcome(playerPos: THREE.Vector3) {
    this.waypointIndex = 0;
    this.state = 'waving_greeting';
    this.currentPos.set(-1.25, INTERIOR_FLOOR_Y, -97.2);
    this.targetPos.copy(this.currentPos);
    this.targetLookAt.copy(playerPos);
    this.stayTimer = 3.8;
    this.isMoving = false;
    this.character.rootGroup.position.copy(this.currentPos);
    this.character.triggerGesture('wave', 2.4);
  }

  public guideTowardSpot(
    state: RockyBehaviorState,
    pos: THREE.Vector3,
    lookAt: THREE.Vector3,
    gesture: 'wave' | 'curious_tilt' | 'chime_nod' | 'inspect_object' = 'curious_tilt'
  ) {
    this.state = state;
    this.targetPos.copy(pos);
    this.targetLookAt.copy(lookAt);
    this.stayTimer = 9.0;
    this.isMoving = this.currentPos.distanceTo(pos) > 0.35;
    this.character.triggerGesture(gesture, 2.2);
    this.onChime?.();
  }

  public interactWithPlayer(playerPos: THREE.Vector3) {
    this.state = 'waving_greeting';
    this.targetLookAt.copy(playerPos);
    this.stayTimer = 4.2;
    this.isMoving = false;
    this.character.triggerGesture('wave', 2.2);
    this.onChime?.();
  }

  public reactToMemoryDiscovery(artifactPos: THREE.Vector3) {
    this.targetLookAt.copy(artifactPos);
    this.character.triggerGesture('inspect_object', 2.5);
    this.onChime?.();
  }

  public setWaitingAtWindow() {
    this.state = 'resting_window';
    this.targetPos.set(-0.95, INTERIOR_FLOOR_Y, -104.95);
    this.targetLookAt.copy(WINDOW_STAND_POS).add(new THREE.Vector3(0, 0.8, -2.5));
    this.stayTimer = 25.0;
    this.isMoving = this.currentPos.distanceTo(this.targetPos) > 0.3;
  }

  public update(
    delta: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    circleColliders: readonly InteriorCollider[],
    boxColliders: readonly OrientedBoxCollider2D[],
    arcColliders: readonly CurvedArcCollider2D[] = []
  ) {
    _prevPos.copy(this.currentPos);

    const distToPlayer = Math.hypot(
      playerPos.x - this.currentPos.x,
      playerPos.z - this.currentPos.z
    );

    if (this.isMoving) {
      _desiredDir.set(
        this.targetPos.x - this.currentPos.x,
        0,
        this.targetPos.z - this.currentPos.z
      );
      const dist = _desiredDir.length();
      if (dist < 0.3) {
        this.isMoving = false;
        this.stuckTimer = 0;
        if (this.state === 'curious_desk' || this.state === 'watching_archive') {
          this.character.triggerGesture('inspect_object', 2.0);
        } else if (this.state === 'inspecting_console') {
          this.character.triggerGesture('curious_tilt', 1.8);
        }
      } else {
        _desiredDir.divideScalar(dist);

        // Non-blocking player avoidance steering
        if (distToPlayer < 1.55 && distToPlayer > 0.001) {
          _avoidPlayer.set(
            this.currentPos.x - playerPos.x,
            0,
            this.currentPos.z - playerPos.z
          ).divideScalar(distToPlayer);
          _desiredDir.addScaledVector(_avoidPlayer, 1.35).normalize();
        }

        // Add subtle tangential skirt bias if partially obstructed
        if (this.stuckTimer > 0.45) {
          _tangentDir.set(-_desiredDir.z * this.tangentSign, 0, _desiredDir.x * this.tangentSign);
          _desiredDir.addScaledVector(_tangentDir, 0.85).normalize();
        }

        const speed = 1.45;
        this.currentPos.x += _desiredDir.x * speed * delta;
        this.currentPos.z += _desiredDir.z * speed * delta;

        // Soft separation from player so Rocky never traps or bumps harshly
        if (distToPlayer < 1.15 && distToPlayer > 0.001) {
          const push = (1.15 - distToPlayer) * 0.65;
          this.currentPos.x += ((this.currentPos.x - playerPos.x) / distToPlayer) * push;
          this.currentPos.z += ((this.currentPos.z - playerPos.z) / distToPlayer) * push;
        }

        resolveInteriorWalkPoint(
          this.currentPos,
          circleColliders,
          boxColliders,
          {
            entityRadius: 0.52,
            wallMargin: 0.78,
          },
          arcColliders
        );

        const movedDist = Math.hypot(
          this.currentPos.x - _prevPos.x,
          this.currentPos.z - _prevPos.z
        );
        if (movedDist < 0.16 * delta) {
          this.stuckTimer += delta;
          if (this.stuckTimer > 2.2) {
            this.stuckTimer = 0;
            this.tangentSign *= -1;
            this.isMoving = false;
            this.stayTimer = 1.2;
          }
        } else {
          this.stuckTimer = Math.max(0, this.stuckTimer - delta * 1.5);
        }
      }
    } else {
      // Stationary at current spot: count down to next organic wander
      this.stayTimer -= delta;
      if (distToPlayer < 1.08 && distToPlayer > 0.001) {
        const push = (1.08 - distToPlayer) * 0.5;
        this.currentPos.x += ((this.currentPos.x - playerPos.x) / distToPlayer) * push;
        this.currentPos.z += ((this.currentPos.z - playerPos.z) / distToPlayer) * push;
        resolveInteriorWalkPoint(
          this.currentPos,
          circleColliders,
          boxColliders,
          {
            entityRadius: 0.52,
            wallMargin: 0.78,
          },
          arcColliders
        );
      }

      if (this.stayTimer <= 0) {
        if (distToPlayer > 10.5 && Math.random() < 0.45) {
          this.state = 'escorting_player';
          const angle = Math.atan2(
            this.currentPos.z - playerPos.z,
            this.currentPos.x - playerPos.x
          );
          this.targetPos.set(
            playerPos.x + Math.cos(angle) * 2.8,
            INTERIOR_FLOOR_Y,
            playerPos.z + Math.sin(angle) * 2.8
          );
          resolveInteriorWalkPoint(
            this.targetPos,
            circleColliders,
            boxColliders,
            {
              entityRadius: 0.56,
              wallMargin: 0.85,
            },
            arcColliders
          );
          this.targetLookAt.copy(playerPos);
          this.stayTimer = 6.5;
          this.isMoving = true;
        } else {
          this.waypointIndex = (this.waypointIndex + 1) % WAYPOINTS.length;
          const wp = WAYPOINTS[this.waypointIndex];
          this.state = wp.state;
          this.targetPos.copy(wp.pos);
          this.targetLookAt.copy(wp.lookAt);
          this.stayTimer =
            wp.minStaySec + Math.random() * (wp.maxStaySec - wp.minStaySec);
          this.isMoving = this.currentPos.distanceTo(wp.pos) > 0.4;
        }
      }
    }

    const actualSpeed =
      delta > 0.0001
        ? Math.hypot(
            this.currentPos.x - _prevPos.x,
            this.currentPos.z - _prevPos.z
          ) / delta
        : 0;

    // Smooth orientation toward velocity when moving, or toward player/focus target when stopped
    let desiredYaw = this.currentYaw;
    if (actualSpeed > 0.12) {
      desiredYaw = Math.atan2(
        this.currentPos.x - _prevPos.x,
        this.currentPos.z - _prevPos.z
      );
    } else if (distToPlayer < 3.4 || this.state === 'waving_greeting') {
      desiredYaw = Math.atan2(
        playerPos.x - this.currentPos.x,
        playerPos.z - this.currentPos.z
      );
    } else {
      desiredYaw = Math.atan2(
        this.targetLookAt.x - this.currentPos.x,
        this.targetLookAt.z - this.currentPos.z
      );
    }

    let diff = desiredYaw - this.currentYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.currentYaw += diff * Math.min(1, delta * 5.2);

    // Subtle stone tap footsteps while walking
    if (actualSpeed > 0.35) {
      this.tapStepTimer += delta * actualSpeed;
      if (this.tapStepTimer >= 0.62) {
        this.tapStepTimer = 0;
        this.onFootTap?.();
      }
    }

    const isRestingLow =
      !this.isMoving &&
      this.state === 'resting_window' &&
      this.currentPos.distanceTo(RESTING_BUNK_POS) < 4.5;

    this.character.rootGroup.position.copy(this.currentPos);
    this.character.rootGroup.rotation.y = this.currentYaw;
    this.character.update(delta, elapsed, actualSpeed, isRestingLow);
  }

  public dispose() {
    this.character.dispose();
  }
}
