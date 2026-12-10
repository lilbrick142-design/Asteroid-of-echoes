import * as THREE from 'three';
import { MemoryPhotoItem, SongItem } from '../types';
import { loadMemoryGalleryItems } from '../data/memories';
import {
  CameraOverrideTarget,
  ExperienceFrameState,
  ExperiencePromptInfo,
  ExperienceSceneHandles,
  ISongExperience,
} from './types';
import {
  createMemoryPlaceholderTexture,
  disposeObject3DTree,
} from './utils/proceduralShapes';
import { audioEngine } from '../services/audioEngine';

// Pre-allocated math helpers — calibrated romantic twilight museum palette
const _galleryFog = new THREE.Color(0x110918);
const _galleryAmbient = new THREE.Color(0x3b283c);
const _galleryHemiSky = new THREE.Color(0xffcdb2);
const _galleryHemiGround = new THREE.Color(0x1f1423);
const _gallerySun = new THREE.Color(0xffe5d9);
const _galleryCyan = new THREE.Color(0xf4b6a4);
const _galleryPink = new THREE.Color(0xd97d88);
const _galleryIsland = new THREE.Color(0x2a1d30);
const _galleryPath = new THREE.Color(0xc97b84);

const _camGoalPos = new THREE.Vector3();
const _camGoalLook = new THREE.Vector3();
const _frameForward = new THREE.Vector3();
const _frameWorldPos = new THREE.Vector3();

interface GalleryFrameNode {
  memory: MemoryPhotoItem;
  group: THREE.Group;
  frameHitMesh: THREE.Mesh;
  photoMesh: THREE.Mesh;
  borderMeshes: THREE.Mesh[];
  lampHood: THREE.Mesh;
  lampBulbMat: THREE.MeshStandardMaterial;
  glowMesh: THREE.Mesh;
  baseAngle: number;
  baseRadius: number;
  baseHeight: number;
  bobPhase: number;
  currentX: number;
  currentZ: number;
  currentScale: number;
  currentLift: number;
  aspectRatio: number;
}

export class MemoryGalleryExperience implements ISongExperience {
  public readonly song: SongItem;
  public readonly rootGroup = new THREE.Group();

  private frames: GalleryFrameNode[] = [];
  private memoryParticles: THREE.Points | null = null;
  private isDisposed = false;
  private nearbyFrame: GalleryFrameNode | null = null;
  private selectedFrame: GalleryFrameNode | null = null;
  private lastReportedNearbyId: string | null = null;
  private maxAniso = 4;
  private gatheredMode = false;
  private inspectTiltSign = 0;
  private smoothedInspectTilt = 0;
  private cameraAngleIdx = 0;
  private readonly cameraAngleLabels = ['Free Gallery', 'Curator Wide', 'Halo Overview'] as const;

  constructor(song: SongItem) {
    this.song = song;
    this.rootGroup.name = 'experience_memory_gallery';
  }

  public enter(handles: ExperienceSceneHandles): void {
    this.maxAniso = Math.min(8, handles.renderer.capabilities?.getMaxAnisotropy?.() ?? 4);

    // Soft ambient gallery stardust
    const count = 200;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 3 + Math.random() * 19;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = 0.8 + Math.random() * 8.5;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.memoryParticles = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: 0xffcdb2,
        size: 0.18,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.rootGroup.add(this.memoryParticles);
    handles.scene.add(this.rootGroup);

    // Lazy-load memory manifest on demand when experience activates
    const manifestPath =
      this.song.assetRefs?.memoryManifestPath || '/images/memories/manifest.json';
    loadMemoryGalleryItems(manifestPath).then((items) => {
      if (this.isDisposed) return;
      this.spawnGalleryFrames(items);
    });
  }

  private spawnGalleryFrames(items: MemoryPhotoItem[]) {
    const texLoader = new THREE.TextureLoader();

    // Champagne-gold metallic gallery frame + warm archival ivory mat board
    const frameOuterMat = new THREE.MeshStandardMaterial({
      color: 0xd8bd98,
      metalness: 0.62,
      roughness: 0.32,
    });
    const matBoardMat = new THREE.MeshStandardMaterial({
      color: 0xf4ede4,
      roughness: 0.88,
      metalness: 0.02,
    });

    items.forEach((item, idx) => {
      const group = new THREE.Group();
      const baseAspect = item.aspectRatio || 4 / 3;
      const baseHeight = 2.0;
      const baseWidth = baseHeight * baseAspect;

      const initialTex = createMemoryPlaceholderTexture(
        item.caption,
        item.isPlaceholder ? item.date : 'Loading memory...'
      );
      initialTex.anisotropy = this.maxAniso;
      const photoMat = new THREE.MeshBasicMaterial({
        map: initialTex,
        color: 0xeaeaea,
        toneMapped: true,
      });

      const photoGeo = new THREE.PlaneGeometry(baseWidth, baseHeight);
      const photoMesh = new THREE.Mesh(photoGeo, photoMat);
      photoMesh.position.z = 0.075;
      photoMesh.userData.memoryId = item.id;
      group.add(photoMesh);

      // Archival mat board backing
      const matGeo = new THREE.BoxGeometry(baseWidth + 0.3, baseHeight + 0.3, 0.08);
      const matMesh = new THREE.Mesh(matGeo, matBoardMat);
      matMesh.position.z = 0.02;
      matMesh.userData.memoryId = item.id;
      group.add(matMesh);

      // 4 Beveled frame rails
      const railThick = 0.12;
      const topRail = new THREE.Mesh(
        new THREE.BoxGeometry(baseWidth + 0.5, railThick, 0.18),
        frameOuterMat
      );
      topRail.position.set(0, baseHeight / 2 + 0.19, 0.035);
      topRail.userData.memoryId = item.id;

      const bottomRail = new THREE.Mesh(
        new THREE.BoxGeometry(baseWidth + 0.5, railThick, 0.18),
        frameOuterMat
      );
      bottomRail.position.set(0, -baseHeight / 2 - 0.19, 0.035);
      bottomRail.userData.memoryId = item.id;

      const leftRail = new THREE.Mesh(
        new THREE.BoxGeometry(railThick, baseHeight + 0.32, 0.18),
        frameOuterMat
      );
      leftRail.position.set(-baseWidth / 2 - 0.19, 0, 0.035);
      leftRail.userData.memoryId = item.id;

      const rightRail = new THREE.Mesh(
        new THREE.BoxGeometry(railThick, baseHeight + 0.32, 0.18),
        frameOuterMat
      );
      rightRail.position.set(baseWidth / 2 + 0.19, 0, 0.035);
      rightRail.userData.memoryId = item.id;

      group.add(topRail, bottomRail, leftRail, rightRail);

      // Museum brass picture-light fixture overhead (replaces per-frame PointLights to keep light count <= 4)
      const lampHood = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.046, Math.min(1.4, baseWidth * 0.56), 10),
        frameOuterMat
      );
      lampHood.rotation.z = Math.PI / 2;
      lampHood.position.set(0, baseHeight / 2 + 0.34, 0.24);
      const lampBulbMat = new THREE.MeshStandardMaterial({
        color: 0xffe8c8,
        emissive: 0xffcfa3,
        emissiveIntensity: 1.25,
        roughness: 0.2,
      });
      const bulbStrip = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(1.22, baseWidth * 0.48), 0.024, 0.028),
        lampBulbMat
      );
      bulbStrip.position.set(0, -0.025, -0.01);
      lampHood.add(bulbStrip);
      group.add(lampHood);

      // Soft warm halo behind frame
      const glowGeo = new THREE.PlaneGeometry(baseWidth + 1.15, baseHeight + 1.15);
      const glowMat = new THREE.MeshBasicMaterial({
        color: 0xffcdb2,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const glowMesh = new THREE.Mesh(glowGeo, glowMat);
      glowMesh.position.z = -0.08;
      group.add(glowMesh);

      const total = items.length;
      const baseAngle = (idx / total) * Math.PI * 2;
      const baseRadius = 7.4 + (idx % 3) * 2.6;
      const heightY = 2.1 + (idx % 3) * 0.75;
      const initX = Math.cos(baseAngle) * baseRadius;
      const initZ = Math.sin(baseAngle) * baseRadius;

      group.position.set(initX, heightY, initZ);
      group.scale.setScalar(0.001);
      this.rootGroup.add(group);

      const node: GalleryFrameNode = {
        memory: { ...item, aspectRatio: baseAspect },
        group,
        frameHitMesh: photoMesh,
        photoMesh,
        borderMeshes: [matMesh, topRail, bottomRail, leftRail, rightRail],
        lampHood,
        lampBulbMat,
        glowMesh,
        baseAngle,
        baseRadius,
        baseHeight: heightY,
        bobPhase: idx * 1.1,
        currentX: initX,
        currentZ: initZ,
        currentScale: 1,
        currentLift: 0,
        aspectRatio: baseAspect,
      };
      this.frames.push(node);

      // Load real user photo if configured, preserving exact natural aspect ratio
      if (!item.isPlaceholder && item.src) {
        texLoader.load(
          item.src,
          (loadedTex) => {
            if (this.isDisposed) {
              loadedTex.dispose();
              return;
            }
            loadedTex.colorSpace = THREE.SRGBColorSpace;
            loadedTex.anisotropy = this.maxAniso;
            const img = loadedTex.image as { width?: number; height?: number } | undefined;
            const natW = img?.width || 4;
            const natH = img?.height || 3;
            const naturalAspect = THREE.MathUtils.clamp(natW / Math.max(1, natH), 0.45, 2.3);

            const oldMap = photoMat.map;
            photoMat.map = loadedTex;
            photoMat.needsUpdate = true;
            if (oldMap) oldMap.dispose();

            this.applyAspectRatio(node, naturalAspect);
          },
          undefined,
          () => {
            const fallbackTex = createMemoryPlaceholderTexture(
              item.caption,
              'Photo not found in public/images/memories/'
            );
            fallbackTex.anisotropy = this.maxAniso;
            const oldMap = photoMat.map;
            photoMat.map = fallbackTex;
            photoMat.needsUpdate = true;
            if (oldMap) oldMap.dispose();
          }
        );
      }
    });
  }

  private applyAspectRatio(node: GalleryFrameNode, aspect: number) {
    node.aspectRatio = aspect;
    node.memory = { ...node.memory, aspectRatio: aspect };
    const h = 2.0;
    const w = h * aspect;

    node.photoMesh.geometry.dispose();
    node.photoMesh.geometry = new THREE.PlaneGeometry(w, h);

    const [matMesh, topRail, bottomRail, leftRail, rightRail] = node.borderMeshes;
    matMesh.geometry.dispose();
    matMesh.geometry = new THREE.BoxGeometry(w + 0.3, h + 0.3, 0.08);

    const railThick = 0.12;
    topRail.geometry.dispose();
    topRail.geometry = new THREE.BoxGeometry(w + 0.5, railThick, 0.18);
    topRail.position.set(0, h / 2 + 0.19, 0.035);

    bottomRail.geometry.dispose();
    bottomRail.geometry = new THREE.BoxGeometry(w + 0.5, railThick, 0.18);
    bottomRail.position.set(0, -h / 2 - 0.19, 0.035);

    leftRail.geometry.dispose();
    leftRail.geometry = new THREE.BoxGeometry(railThick, h + 0.32, 0.18);
    leftRail.position.set(-w / 2 - 0.19, 0, 0.035);

    rightRail.geometry.dispose();
    rightRail.geometry = new THREE.BoxGeometry(railThick, h + 0.32, 0.18);
    rightRail.position.set(w / 2 + 0.19, 0, 0.035);

    node.lampHood.position.set(0, h / 2 + 0.34, 0.24);
    node.glowMesh.geometry.dispose();
    node.glowMesh.geometry = new THREE.PlaneGeometry(w + 1.15, h + 1.15);
  }

  public update(frame: ExperienceFrameState, handles: ExperienceSceneHandles): void {
    const { delta, elapsed, transitionAlpha, experienceState } = frame;
    const {
      baseline,
      fog,
      ambientLight,
      hemiLight,
      sunLight,
      cyanLight,
      pinkLight,
      islandMesh,
      pathMesh,
      playerPosRef,
      renderer,
    } = handles;

    fog.color.copy(baseline.fogColor).lerp(_galleryFog, transitionAlpha);
    ambientLight.color.copy(baseline.ambientColor).lerp(_galleryAmbient, transitionAlpha);
    ambientLight.intensity = THREE.MathUtils.lerp(baseline.ambientIntensity, 0.58, transitionAlpha);
    hemiLight.color.copy(baseline.hemiSkyColor).lerp(_galleryHemiSky, transitionAlpha);
    hemiLight.groundColor.copy(baseline.hemiGroundColor).lerp(_galleryHemiGround, transitionAlpha);
    hemiLight.intensity = THREE.MathUtils.lerp(baseline.hemiIntensity, 0.54, transitionAlpha);
    sunLight.color.copy(baseline.sunColor).lerp(_gallerySun, transitionAlpha);
    sunLight.intensity = THREE.MathUtils.lerp(baseline.sunIntensity, 1.0, transitionAlpha);
    cyanLight.color.copy(baseline.cyanLightColor).lerp(_galleryCyan, transitionAlpha);
    cyanLight.intensity = THREE.MathUtils.lerp(baseline.cyanLightIntensity, 0.95, transitionAlpha);
    pinkLight.color.copy(baseline.pinkLightColor).lerp(_galleryPink, transitionAlpha);
    pinkLight.intensity = THREE.MathUtils.lerp(baseline.pinkLightIntensity, 0.85, transitionAlpha);
    renderer.toneMappingExposure = THREE.MathUtils.lerp(baseline.exposure, 0.94, transitionAlpha);

    const islandMat = islandMesh.material as THREE.MeshStandardMaterial;
    islandMat.color.copy(baseline.islandColor).lerp(_galleryIsland, transitionAlpha);
    const pathMat = pathMesh.material as THREE.MeshStandardMaterial;
    pathMat.color.copy(baseline.pathColor).lerp(_galleryPath, transitionAlpha);

    // Sync selection state if closed via HUD Escape / button
    if (!experienceState.selectedMemory && this.selectedFrame) {
      this.selectedFrame = null;
    } else if (
      experienceState.selectedMemory &&
      this.selectedFrame?.memory.id !== experienceState.selectedMemory.id
    ) {
      const match =
        this.frames.find((f) => f.memory.id === experienceState.selectedMemory?.id) || null;
      this.selectedFrame = match;
    }

    const orbitSpeed =
      this.selectedFrame || this.gatheredMode
        ? 0.0
        : Number(this.song.experienceParams.orbitSpeed) || 0.055;
    const px = playerPosRef.current.x;
    const pz = playerPosRef.current.z;

    this.smoothedInspectTilt = THREE.MathUtils.damp(
      this.smoothedInspectTilt,
      this.selectedFrame ? this.inspectTiltSign * 0.32 : 0,
      6.5,
      delta
    );

    let closestNode: GalleryFrameNode | null = null;
    let closestDist = 5.4;
    const total = Math.max(1, this.frames.length);

    for (let i = 0; i < this.frames.length; i++) {
      const f = this.frames[i];
      const isSelected = this.selectedFrame?.memory.id === f.memory.id;

      let targetX: number;
      let targetZ: number;
      let baseH = f.baseHeight;
      if (this.gatheredMode) {
        // Intimate curved exhibition gallery semi-circle around the player
        const arcSpan = Math.min(Math.PI * 1.45, Math.max(Math.PI * 0.75, total * 0.32));
        const norm = total > 1 ? i / (total - 1) - 0.5 : 0;
        const arcAngle = -Math.PI * 0.5 + norm * arcSpan;
        const arcR = 6.2;
        targetX = px * 0.4 + Math.cos(arcAngle) * arcR;
        targetZ = pz * 0.4 + Math.sin(arcAngle) * arcR;
        baseH = 2.25 + Math.abs(norm) * 0.35;
      } else {
        const angle = f.baseAngle + elapsed * orbitSpeed;
        targetX = Math.cos(angle) * f.baseRadius;
        targetZ = Math.sin(angle) * f.baseRadius;
      }

      f.currentX = THREE.MathUtils.damp(f.currentX, targetX, this.gatheredMode ? 4.2 : 3.2, delta);
      f.currentZ = THREE.MathUtils.damp(f.currentZ, targetZ, this.gatheredMode ? 4.2 : 3.2, delta);

      const dist = Math.hypot(f.currentX - px, f.currentZ - pz);

      if (dist < closestDist) {
        closestDist = dist;
        closestNode = f;
      }

      const isNear = dist < 5.4;
      const targetScale = isSelected ? 1.42 : isNear ? 1.18 : 1.0;
      const targetLift = isSelected ? 0.55 : isNear ? 0.2 : 0;

      f.currentScale = THREE.MathUtils.damp(f.currentScale, targetScale, 6, delta);
      f.currentLift = THREE.MathUtils.damp(f.currentLift, targetLift, 6, delta);

      const bobAmp = isSelected ? 0.04 : 0.22;
      const bobY = baseH + Math.sin(elapsed * 0.9 + f.bobPhase) * bobAmp + f.currentLift;
      f.group.position.set(f.currentX, bobY, f.currentZ);
      f.group.scale.setScalar(Math.max(0.001, f.currentScale * transitionAlpha));

      // Gently face toward center/player so every frame reads clearly from the asteroid
      f.group.lookAt(px * 0.65, bobY * 0.94, pz * 0.65);
      if (isSelected && Math.abs(this.smoothedInspectTilt) > 0.001) {
        f.group.rotateY(this.smoothedInspectTilt);
      }

      (f.glowMesh.material as THREE.MeshBasicMaterial).opacity =
        (isSelected ? 0.38 : isNear ? 0.28 : 0.15) * transitionAlpha;
      f.lampBulbMat.emissiveIntensity =
        (isSelected ? 2.1 : isNear ? 1.65 : 0.95) * transitionAlpha;
    }

    this.nearbyFrame = closestNode;
    const nextNearbyId = closestNode ? closestNode.memory.id : null;
    if (nextNearbyId !== this.lastReportedNearbyId) {
      this.lastReportedNearbyId = nextNearbyId;
      handles.onNearbyMemoryChange(closestNode ? closestNode.memory : null);
    }

    if (this.memoryParticles) {
      this.memoryParticles.rotation.y = elapsed * 0.03;
      (this.memoryParticles.material as THREE.PointsMaterial).opacity = 0.65 * transitionAlpha;
    }
  }

  public getCameraOverride(handles: ExperienceSceneHandles): CameraOverrideTarget | null {
    if (this.selectedFrame) {
      this.selectedFrame.group.getWorldPosition(_frameWorldPos);
      _frameForward.set(0, 0, 1).applyQuaternion(this.selectedFrame.group.quaternion).normalize();

      // Aspect-ratio & viewport-chrome aware 3D close-up framing so both portrait and landscape frames
      // stay clear of the top inspection header and bottom playback dock across all devices.
      const targetScale = 1.42;
      const totalH = 2.65 * targetScale; // includes overhead brass picture light
      const totalW = (2.0 * this.selectedFrame.aspectRatio + 0.56) * targetScale;

      const fovRad = THREE.MathUtils.degToRad(handles.camera.fov);
      const tanHalf = Math.tan(fovRad * 0.5);
      const viewAspect = Math.max(0.42, handles.camera.aspect);

      // Reserve generous vertical clearance on short landscape phones & desktop for header + dock
      const verticalFill = viewAspect > 1.65 ? 0.45 : viewAspect < 0.9 ? 0.54 : 0.50;
      const horizontalFill = viewAspect < 0.9 ? 0.80 : 0.72;

      const distV = (totalH * 0.5) / (tanHalf * verticalFill);
      const distH = (totalW * 0.5) / (tanHalf * viewAspect * horizontalFill);
      const idealDist = THREE.MathUtils.clamp(Math.max(distV, distH), 3.1, 18.0);

      // Nudge camera lookAt slightly down so frame shifts slightly into the upper-middle clear band above bottom dock
      const bandOffsetY = viewAspect < 0.9 ? -0.14 : -0.18;

      _camGoalPos.copy(_frameWorldPos).addScaledVector(_frameForward, idealDist);
      _camGoalPos.y = Math.max(1.8, _camGoalPos.y + 0.04);
      _camGoalLook.set(_frameWorldPos.x, _frameWorldPos.y + bandOffsetY, _frameWorldPos.z);

      return {
        position: _camGoalPos,
        lookAt: _camGoalLook,
        weight: 1.0,
      };
    }

    if (this.cameraAngleIdx === 1) {
      _camGoalPos.set(0, 4.4, 14.5);
      _camGoalLook.set(0, 2.3, -2.5);
      return { position: _camGoalPos, lookAt: _camGoalLook, weight: 1.0 };
    }
    if (this.cameraAngleIdx === 2) {
      _camGoalPos.set(0, 15.8, 12.2);
      _camGoalLook.set(0, 2.0, 0);
      return { position: _camGoalPos, lookAt: _camGoalLook, weight: 1.0 };
    }
    return null;
  }

  public onPointerClick(raycaster: THREE.Raycaster, handles: ExperienceSceneHandles): boolean {
    if (this.frames.length === 0) return false;
    const frameGroups = this.frames.map((f) => f.group);
    const hits = raycaster.intersectObjects(frameGroups, true);
    for (let i = 0; i < hits.length; i++) {
      const memId = hits[i].object.userData.memoryId as string | undefined;
      if (!memId) continue;
      const found = this.frames.find((f) => f.memory.id === memId) || null;
      if (found) {
        this.selectedFrame = found;
        this.inspectTiltSign = 0;
        handles.onSelectMemory(found.memory);
        audioEngine.playInteractionChime(1.16);
        return true;
      }
    }
    // Clicking outside a frame while inspecting closes the 3D close-up view cleanly
    if (this.selectedFrame) {
      this.selectedFrame = null;
      this.inspectTiltSign = 0;
      handles.onSelectMemory(null);
      audioEngine.playInteractionChime(0.9);
      return true;
    }
    return false;
  }

  public onInteract(handles: ExperienceSceneHandles): boolean {
    if (this.selectedFrame) {
      this.selectedFrame = null;
      this.inspectTiltSign = 0;
      handles.onSelectMemory(null);
      audioEngine.playInteractionChime(0.9);
      return true;
    }
    const target = this.nearbyFrame || this.frames[0] || null;
    if (target) {
      this.selectedFrame = target;
      this.inspectTiltSign = 0;
      handles.onSelectMemory(target.memory);
      audioEngine.playInteractionChime(1.18);
      return true;
    }
    return false;
  }

  public onSecondaryInteract(): boolean {
    if (this.selectedFrame) {
      // Cycle gentle 3/4 tilt angle to admire the brushed brass frame & reflection
      this.inspectTiltSign = this.inspectTiltSign === 0 ? 1 : this.inspectTiltSign === 1 ? -1 : 0;
      audioEngine.playInteractionChime(1.06);
      return true;
    }
    this.gatheredMode = !this.gatheredMode;
    audioEngine.playInteractionChime(this.gatheredMode ? 1.22 : 0.94);
    return true;
  }

  public stepMemory(direction: -1 | 1, handles: ExperienceSceneHandles): boolean {
    if (this.frames.length === 0) return false;
    const curIdx = this.selectedFrame
      ? this.frames.findIndex((f) => f.memory.id === this.selectedFrame?.memory.id)
      : -1;
    const nextIdx =
      curIdx < 0
        ? direction > 0
          ? 0
          : this.frames.length - 1
        : (curIdx + direction + this.frames.length) % this.frames.length;
    this.selectedFrame = this.frames[nextIdx];
    this.inspectTiltSign = 0;
    handles.onSelectMemory(this.selectedFrame.memory);
    audioEngine.playInteractionChime(direction > 0 ? 1.12 : 0.98);
    return true;
  }

  public getMemoryCounter(): { current: number; total: number } | null {
    if (this.frames.length === 0) return null;
    const curIdx = this.selectedFrame
      ? this.frames.findIndex((f) => f.memory.id === this.selectedFrame?.memory.id)
      : -1;
    return {
      current: curIdx >= 0 ? curIdx + 1 : 0,
      total: this.frames.length,
    };
  }

  public cycleCameraAngle(): boolean {
    this.cameraAngleIdx = (this.cameraAngleIdx + 1) % this.cameraAngleLabels.length;
    audioEngine.playInteractionChime(1.04);
    return true;
  }

  public getCameraModeLabel(): string {
    return this.selectedFrame ? 'Frame Focus' : this.cameraAngleLabels[this.cameraAngleIdx];
  }

  public getContextualPrompt(): ExperiencePromptInfo | null {
    if (this.frames.length === 0) return null;
    if (this.selectedFrame) {
      return {
        label: 'Return to Gallery',
        objectName: this.selectedFrame.memory.caption,
        keyHint: 'E',
        secondaryLabel: this.inspectTiltSign === 0 ? 'Tilt Frame' : 'Center Frame',
        secondaryKeyHint: 'F',
        cameraModeLabel: 'Frame Focus',
      };
    }
    return {
      label: this.nearbyFrame ? 'Inspect Memory' : 'Browse Memories',
      objectName: this.nearbyFrame ? this.nearbyFrame.memory.caption : 'Floating Gallery',
      keyHint: 'E',
      secondaryLabel: this.gatheredMode ? 'Scatter Orbit' : 'Gather Semi-Circle',
      secondaryKeyHint: 'F',
      cameraModeLabel: this.cameraAngleLabels[this.cameraAngleIdx],
    };
  }

  public dispose(handles: ExperienceSceneHandles): void {
    this.isDisposed = true;
    handles.onNearbyMemoryChange(null);
    handles.onSelectMemory(null);
    handles.scene.remove(this.rootGroup);
    disposeObject3DTree(this.rootGroup);
    this.frames = [];
    this.memoryParticles = null;
    this.nearbyFrame = null;
    this.selectedFrame = null;
  }
}
