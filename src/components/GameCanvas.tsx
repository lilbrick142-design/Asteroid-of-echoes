import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  ActiveExperienceState,
  AvatarGesture,
  ContextualPromptInfo,
  GameStage,
  PerfMetrics,
  PlayerControls,
  SongItem,
  WardrobePreviewAnim,
} from '../types';
import { SONGS_DATA, TOTAL_SONGS_COUNT } from '../data/songs';
import { TextureGenerator } from './TextureGenerator';
import { audioEngine } from '../services/audioEngine';
import { songExperienceManager } from '../services/SongExperienceManager';
import { QualityPreset, qualitySettings } from '../services/qualitySettings';
import { settingsStore } from '../services/settingsStore';
import { avatarSettings } from '../services/avatarSettings';
import { inputController } from '../services/inputController';
import { triggerHapticPulse } from '../services/deviceProfile';
import { ExperienceSceneController } from '../experiences/ExperienceSceneController';
import { CelestialEnvironmentSystem } from '../experiences/CelestialEnvironmentSystem';
import { ExperienceSceneHandles, SceneBaselineState } from '../experiences/types';
import { createSoftGlowTexture, disposeObject3DTree } from '../experiences/utils/proceduralShapes';
import { MemoryDeckManager } from '../level2/MemoryDeckManager';
import { MemoryDeckUiSnapshot } from '../level2/types';
import { Level1CameraRig } from '../level1/CameraRig';
import { AvatarLoadState, createPlayerAvatar } from '../level1/PlayerAvatar';
import { createIslandTerrain } from '../level1/IslandTerrain';
import { createRockField } from '../level1/RockField';
import { createLevel1Planets } from '../level1/PlanetShaders';
import { createAlbumPresentation } from '../level1/AlbumPresentation';
import { applyLightingArcToBaseline } from '../level1/LightingArc';
import { createFootstepDustPool } from '../level1/FootstepDustPool';

export interface ExperienceCameraStatus {
  isFreeCamera: boolean;
  angleLabel: string | null;
  hasScriptedCamera: boolean;
  hasMultipleCameraAngles: boolean;
  memoryIndex: number | null;
  memoryTotal: number;
}

export interface MemoryCanvasActions {
  interact: () => void;
  secondaryInteract: () => void;
  closeInspection: () => void;
  turnPage: (dir: -1 | 1) => void;
  flipPhoto: () => void;
  guideToPathway: () => void;
  skipToLevel2: () => void;
  syncMuteState: () => void;
  handleEscape: () => boolean;
  triggerExperienceInteract: () => boolean;
  triggerExperienceSecondaryInteract: () => boolean;
  cycleExperienceCamera: () => boolean;
  toggleExperienceFreeCamera: () => boolean;
  stepMemory: (dir: -1 | 1) => boolean;
  tapCanvasAt: (clientX: number, clientY: number) => void;
  collectNearestAlbum: () => boolean;
  triggerAvatarGesture: (gesture: AvatarGesture, durationSec?: number) => void;
}

interface GameCanvasProps {
  gameStage: GameStage;
  collectedIds: number[];
  activeExperience: ActiveExperienceState;
  isModalOpen: boolean;
  isPaused?: boolean;
  isWardrobeOpen?: boolean;
  wardrobeYawRad?: number;
  wardrobeZoom?: number;
  wardrobeFocus?: 'full' | 'head' | 'boots';
  wardrobePreviewAnim?: WardrobePreviewAnim;
  onWardrobeYawDrag?: (deltaDeg: number) => void;
  onWardrobeZoomDelta?: (delta: number) => void;
  enablePerfMetrics?: boolean;
  onCollectSong: (song: SongItem) => void;
  onCollectingSongChange?: (song: SongItem | null) => void;
  onAllCollectedSequenceDone: () => void;
  onPerfMetrics?: (metrics: PerfMetrics) => void;
  onExperiencePromptChange?: (prompt: ContextualPromptInfo | null) => void;
  onExperienceCameraChange?: (status: ExperienceCameraStatus) => void;
  playerControls: PlayerControls;
  onMemorySnapshot?: (snapshot: MemoryDeckUiSnapshot) => void;
  memoryActionsRef?: React.MutableRefObject<MemoryCanvasActions | null>;
}

// Pre-allocated math helpers for zero-GC render loop
const _camDesiredPos = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _camCurrentLook = new THREE.Vector3(0, 0.9, 0);
const _camFwd = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _offsetVec = new THREE.Vector3();
const _adjustedCamPos = new THREE.Vector3();
const _backpackWorldPos = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _mouseVec = new THREE.Vector2();

export const GameCanvas: React.FC<GameCanvasProps> = ({
  gameStage,
  collectedIds,
  activeExperience,
  isModalOpen,
  isPaused = false,
  isWardrobeOpen = false,
  wardrobeYawRad = 0,
  wardrobeZoom = 1.0,
  wardrobeFocus = 'full',
  wardrobePreviewAnim = 'idle',
  onWardrobeYawDrag,
  onWardrobeZoomDelta,
  enablePerfMetrics = false,
  onCollectSong,
  onCollectingSongChange,
  onAllCollectedSequenceDone,
  onPerfMetrics,
  onExperiencePromptChange,
  onExperienceCameraChange,
  playerControls,
  onMemorySnapshot,
  memoryActionsRef,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const retryAvatarLoadRef = useRef<(() => void) | null>(null);
  const [avatarLoadState, setAvatarLoadState] = useState<AvatarLoadState>('loading');
  const [avatarLoadError, setAvatarLoadError] = useState<string | null>(null);
  const [isContextLost, setIsContextLost] = useState(false);

  const gameStageRef = useRef<GameStage>(gameStage);
  const collectedIdsRef = useRef<number[]>(collectedIds);
  const activeExperienceRef = useRef<ActiveExperienceState>(activeExperience);
  const isModalOpenRef = useRef<boolean>(isModalOpen);
  const isPausedRef = useRef<boolean>(isPaused);
  const isWardrobeOpenRef = useRef<boolean>(isWardrobeOpen);
  const wardrobeYawRadRef = useRef<number>(wardrobeYawRad);
  const wardrobeZoomRef = useRef<number>(wardrobeZoom);
  const wardrobeFocusRef = useRef<'full' | 'head' | 'boots'>(wardrobeFocus);
  const wardrobePreviewAnimRef = useRef<WardrobePreviewAnim>(wardrobePreviewAnim);
  const enablePerfMetricsRef = useRef<boolean>(enablePerfMetrics);
  const playerControlsRef = useRef<PlayerControls>(playerControls);
  const keysDownRef = useRef<Set<string>>(new Set());

  const onCollectSongRef = useRef(onCollectSong);
  const onCollectingSongChangeRef = useRef(onCollectingSongChange);
  const onAllCollectedRef = useRef(onAllCollectedSequenceDone);
  const onPerfMetricsRef = useRef(onPerfMetrics);
  const onMemorySnapshotRef = useRef(onMemorySnapshot);
  const onWardrobeYawDragRef = useRef(onWardrobeYawDrag);
  const onWardrobeZoomDeltaRef = useRef(onWardrobeZoomDelta);
  const onExperiencePromptChangeRef = useRef(onExperiencePromptChange);
  const onExperienceCameraChangeRef = useRef(onExperienceCameraChange);

  onCollectSongRef.current = onCollectSong;
  onCollectingSongChangeRef.current = onCollectingSongChange;
  onAllCollectedRef.current = onAllCollectedSequenceDone;
  onPerfMetricsRef.current = onPerfMetrics;
  onMemorySnapshotRef.current = onMemorySnapshot;
  onWardrobeYawDragRef.current = onWardrobeYawDrag;
  onWardrobeZoomDeltaRef.current = onWardrobeZoomDelta;
  onExperiencePromptChangeRef.current = onExperiencePromptChange;
  onExperienceCameraChangeRef.current = onExperienceCameraChange;
  wardrobeYawRadRef.current = wardrobeYawRad;
  wardrobeZoomRef.current = wardrobeZoom;
  wardrobeFocusRef.current = wardrobeFocus;
  wardrobePreviewAnimRef.current = wardrobePreviewAnim;
  enablePerfMetricsRef.current = enablePerfMetrics;

  useEffect(() => {
    gameStageRef.current = gameStage;
    if (gameStage !== 'LEVEL1_GAMEPLAY') {
      keysDownRef.current.clear();
      inputController.resetTransient();
    }
  }, [gameStage]);

  useEffect(() => {
    collectedIdsRef.current = collectedIds;
  }, [collectedIds]);

  useEffect(() => {
    activeExperienceRef.current = activeExperience;
  }, [activeExperience]);

  useEffect(() => {
    isModalOpenRef.current = isModalOpen;
    if (isModalOpen) {
      keysDownRef.current.clear();
      inputController.resetTransient();
    }
  }, [isModalOpen]);

  useEffect(() => {
    isPausedRef.current = isPaused;
    if (isPaused) {
      keysDownRef.current.clear();
      inputController.resetTransient();
    }
  }, [isPaused]);

  useEffect(() => {
    isWardrobeOpenRef.current = isWardrobeOpen;
    if (isWardrobeOpen) {
      keysDownRef.current.clear();
      inputController.resetTransient();
    }
  }, [isWardrobeOpen]);

  useEffect(() => {
    playerControlsRef.current = playerControls;
  }, [playerControls]);

  useEffect(() => {
    const mountEl = containerRef.current;
    if (!mountEl) return;

    // Detect software WebGL once for rendering cost tuning (keep scene content identical)
    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    qualitySettings.initFromRenderer(isSoftwareGl);
    const bootSettings = settingsStore.getSnapshot();
    qualitySettings.applyPreference(
      bootSettings.quality,
      bootSettings.bloomEnabled,
      bootSettings.particleScale
    );
    const initialPreset = qualitySettings.getPreset();
    let isDisposed = false;

    // 1. Scene & Atmospheric Fog (cool lavender-midnight start; warms across 0..7 LightingArc)
    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(0x100c26, 0.0056);
    scene.fog = fog;

    const getViewportSize = () => {
      const cw = mountEl.clientWidth;
      const ch = mountEl.clientHeight;
      const vv = window.visualViewport;
      const w = Math.max(1, Math.round(cw || vv?.width || window.innerWidth || 1280));
      const h = Math.max(1, Math.round(ch || vv?.height || window.innerHeight || 720));
      return { w, h };
    };
    const initSize = getViewportSize();

    // 2. Camera (near 0.06 so Level 2 first-person EVA wrist cuffs never near-clip)
    const camera = new THREE.PerspectiveCamera(
      50,
      initSize.w / initSize.h,
      0.06,
      1000
    );
    camera.position.set(8.5, 6.8, 18.5);
    scene.add(camera);

    // 3. Renderer + WebGL Context Recovery
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
    });
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const initialAniso = Math.min(initialPreset.anisotropy, maxAniso);

    const getTargetPixelRatio = (): number =>
      isSoftwareGl
        ? 1
        : Math.min(window.devicePixelRatio || 1, qualitySettings.getEffectivePixelRatioCap());

    renderer.setSize(initSize.w, initSize.h);
    renderer.setPixelRatio(getTargetPixelRatio());
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.shadowMap.enabled = !isSoftwareGl && initialPreset.enableShadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    mountEl.innerHTML = '';
    mountEl.appendChild(renderer.domElement);
    const domEl = renderer.domElement;

    // 4. Studio Reflection Environment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.42;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // 5. Three-Point + Hemisphere Lighting Rig (Dynamic Lights: sunLight + cyan + pink + albums.focusSpotLight = 4 max)
    const ambientLight = new THREE.AmbientLight(0x282150, 0.48);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0x8899dd, 0x1a1333, 0.56);
    hemiLight.position.set(0, 50, 0);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xd9e0ff, 1.18);
    sunLight.position.set(35, 55, 25);
    sunLight.castShadow = !isSoftwareGl && initialPreset.enableShadows;
    const initShadowSize = isSoftwareGl ? 1024 : Math.max(512, initialPreset.shadowMapSize || 1024);
    sunLight.shadow.mapSize.width = initShadowSize;
    sunLight.shadow.mapSize.height = initShadowSize;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 120;
    sunLight.shadow.camera.left = -28;
    sunLight.shadow.camera.right = 28;
    sunLight.shadow.camera.top = 28;
    sunLight.shadow.camera.bottom = -28;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    const cyanPointLight = new THREE.PointLight(0x7ba7e8, 1.15, 70);
    cyanPointLight.position.set(-18, 15, 12);
    scene.add(cyanPointLight);

    const pinkPointLight = new THREE.PointLight(0xb993e6, 0.95, 70);
    pinkPointLight.position.set(18, 15, -12);
    scene.add(pinkPointLight);

    // 6. Starfield Skybox (2:1 resolution scaled by preset) + Celestial Environment System
    let currentSkyWidth = initialPreset.skyTexWidth;
    let starTexture = TextureGenerator.createStarfieldTexture(currentSkyWidth);
    const skyMat = new THREE.MeshBasicMaterial({ map: starTexture, side: THREE.BackSide });
    const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(300, 36, 28), skyMat);
    scene.add(skyMesh);

    const celestialSystem = new CelestialEnvironmentSystem(isSoftwareGl);
    celestialSystem.applyQualityPreset(initialPreset, isSoftwareGl);
    scene.add(celestialSystem.rootGroup);

    const softGlowTex = createSoftGlowTexture(128);
    softGlowTex.userData.sharedAsset = false;

    // 7. Hero Level 1 Planets & Aurora (Moon, Earth with city lights, ringed gas giant, aqua planet, aurora)
    const planets = createLevel1Planets(scene, sunLight.position, initialPreset.cloudOctaves);

    // 8. Space Shuttle (Intro & Transition flyby)
    const shuttleGroup = new THREE.Group();
    const shuttleBodyGeo = new THREE.ConeGeometry(1.15, 4.8, 12);
    shuttleBodyGeo.rotateX(Math.PI / 2);
    shuttleGroup.add(
      new THREE.Mesh(
        shuttleBodyGeo,
        new THREE.MeshStandardMaterial({ color: 0xede8f5, roughness: 0.32, metalness: 0.45 })
      )
    );

    const visorGeo = new THREE.SphereGeometry(0.68, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    visorGeo.rotateX(Math.PI / 2);
    const visor = new THREE.Mesh(
      visorGeo,
      new THREE.MeshStandardMaterial({ color: 0x293b5f, roughness: 0.08, metalness: 0.92 })
    );
    visor.position.set(0, 0.38, 0.8);
    shuttleGroup.add(visor);

    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.lineTo(2.4, -1.45);
    wingShape.lineTo(0, -2.4);
    wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.14, bevelEnabled: false });
    const wingMat = new THREE.MeshStandardMaterial({ color: 0x2c2544, roughness: 0.48, metalness: 0.35 });

    const leftWing = new THREE.Mesh(wingGeo, wingMat);
    leftWing.rotation.x = Math.PI / 2;
    leftWing.position.set(0, 0, 0.5);
    shuttleGroup.add(leftWing);

    const rightWing = new THREE.Mesh(wingGeo, wingMat);
    rightWing.rotation.x = Math.PI / 2;
    rightWing.scale.set(-1, 1, 1);
    rightWing.position.set(0, 0, 0.5);
    shuttleGroup.add(rightWing);

    const thrusterGeo = new THREE.CylinderGeometry(0.36, 0.1, 1.15, 16);
    thrusterGeo.rotateX(Math.PI / 2);
    const thruster = new THREE.Mesh(
      thrusterGeo,
      new THREE.MeshBasicMaterial({ color: 0x7fd6dc, transparent: true, opacity: 0.82 })
    );
    thruster.position.set(0, 0, -2.7);
    shuttleGroup.add(thruster);
    shuttleGroup.position.set(-5.5, 9.2, 6);
    shuttleGroup.rotation.y = 0.28;
    shuttleGroup.visible = false;
    scene.add(shuttleGroup);

    // 9. Sculpted Level 1 Asteroid Terrain (craters, mineral colors, etched ring path, crystals, CC0 props)
    const terrain = createIslandTerrain(scene, initialAniso);
    const { islandMesh, islandMat, pathMesh, crystalInstanced } = terrain;
    const pathMat = pathMesh.material as THREE.MeshStandardMaterial;

    // 10. Multi-Variant Instanced Floating Asteroid Rock Field + Debris Belt
    const rockField = createRockField(scene, initialPreset.floatingRockCount);
    const rockInstanced = rockField.primaryInstanced;

    // 11. Restrained Twinkling Stardust Particles + Outer Moonlit Halo Ring
    const particleCount = 420;
    const stardustGeo = new THREE.BufferGeometry();
    const stardustPositions = new Float32Array(particleCount * 3);
    const stardustColors = new Float32Array(particleCount * 3);
    const stardustInitialY = new Float32Array(particleCount);
    const stardustSpeeds = new Float32Array(particleCount);
    const paletteColors = [
      new THREE.Color('#f1dfb4'), // champagne
      new THREE.Color('#b9a7e6'), // lavender
      new THREE.Color('#e3b29c'), // rose-gold
      new THREE.Color('#7fd6dc'), // rare signal teal
    ];
    for (let i = 0; i < particleCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 2.0 + Math.random() * 32.0;
      const y = Math.random() * 14.0 + 0.5;
      stardustPositions[i * 3] = Math.cos(angle) * radius;
      stardustPositions[i * 3 + 1] = y;
      stardustPositions[i * 3 + 2] = Math.sin(angle) * radius;
      stardustInitialY[i] = y;
      stardustSpeeds[i] = 0.7 + Math.random() * 1.4;
      const pc = i % 9 === 0 ? paletteColors[3] : paletteColors[i % 3];
      stardustColors[i * 3] = pc.r;
      stardustColors[i * 3 + 1] = pc.g;
      stardustColors[i * 3 + 2] = pc.b;
    }
    stardustGeo.setAttribute('position', new THREE.BufferAttribute(stardustPositions, 3));
    stardustGeo.setAttribute('color', new THREE.BufferAttribute(stardustColors, 3));
    const stardustPoints = new THREE.Points(
      stardustGeo,
      new THREE.PointsMaterial({
        map: softGlowTex,
        size: 0.4,
        vertexColors: true,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    stardustGeo.setDrawRange(
      0,
      Math.max(80, Math.round(particleCount * initialPreset.particleDensity))
    );
    scene.add(stardustPoints);

    const haloRingCount = 220;
    const haloRingPos = new Float32Array(haloRingCount * 3);
    const haloRingCol = new Float32Array(haloRingCount * 3);
    for (let i = 0; i < haloRingCount; i++) {
      const a = (i / haloRingCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.08;
      const r = 21.2 + (Math.random() - 0.5) * 1.8;
      haloRingPos[i * 3] = Math.cos(a) * r;
      haloRingPos[i * 3 + 1] = 0.25 + (Math.random() - 0.5) * 1.1;
      haloRingPos[i * 3 + 2] = Math.sin(a) * r;
      const hc = paletteColors[i % 3];
      haloRingCol[i * 3] = hc.r;
      haloRingCol[i * 3 + 1] = hc.g;
      haloRingCol[i * 3 + 2] = hc.b;
    }
    const haloRingGeo = new THREE.BufferGeometry();
    haloRingGeo.setAttribute('position', new THREE.BufferAttribute(haloRingPos, 3));
    haloRingGeo.setAttribute('color', new THREE.BufferAttribute(haloRingCol, 3));
    const orbitalHaloPoints = new THREE.Points(
      haloRingGeo,
      new THREE.PointsMaterial({
        map: softGlowTex,
        size: 0.34,
        vertexColors: true,
        transparent: true,
        opacity: 0.44,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    scene.add(orbitalHaloPoints);

    // 12. Articulated Stylized Astronaut Avatar + Pooled Lunar Footstep Dust
    const avatar = createPlayerAvatar(avatarSettings.getSnapshot(), isSoftwareGl);
    const playerGroup = avatar.group;
    playerGroup.rotation.order = 'YXZ';
    const unsubscribeAvatar = avatarSettings.subscribe(() => {
      avatar.applyAppearance(avatarSettings.getSnapshot());
    });
    setAvatarLoadState(avatar.getLoadState());
    setAvatarLoadError(null);
    retryAvatarLoadRef.current = () => avatar.retryLoad();
    const unsubscribeAvatarLoad = avatar.onLoadStateChange((nextState, errMsg) => {
      setAvatarLoadState(nextState);
      setAvatarLoadError(
        nextState === 'error' ? (errMsg ?? 'Unable to load explorer model.') : null
      );
    });

    const footstepDust = createFootstepDustPool(48);
    scene.add(footstepDust.points);

    const asteroid1Walkables: THREE.Object3D[] = [islandMesh, pathMesh];
    islandMesh.updateMatrixWorld(true);
    pathMesh.updateMatrixWorld(true);

    const sampleAsteroid1GroundY = (x: number, z: number): number => terrain.sampleTopY(x, z);

    const playerPosRef = {
      current: new THREE.Vector3(0, sampleAsteroid1GroundY(0, 0), 0),
    };
    const playerVel = new THREE.Vector3();
    let playerTargetPos: THREE.Vector3 | null = null;
    let playerAngle = Math.PI; // Face toward destination Moon (-Z) initially
    let prevPlayerAngle = playerAngle;
    playerGroup.position.copy(playerPosRef.current);
    playerGroup.rotation.y = playerAngle;
    scene.add(playerGroup);

    // 13. Seven Elevated Album Collectibles + Single Shared Focus SpotLight + Floor Constellation Sigils
    const albums = createAlbumPresentation(
      scene,
      SONGS_DATA,
      sampleAsteroid1GroundY,
      initialAniso,
      initialPreset.enableAlbumBeams
    );
    albums.syncCollectedIds(collectedIdsRef.current);

    // 14. Level 1 Smooth Third-Person Spring-Arm Camera Rig
    const cameraRig = new Level1CameraRig();
    cameraRig.reset(playerPosRef.current);

    // 15. Orbit Ring (7-album completion celebration) & Dissolution Particles + Level 2 Manager
    const orbitRingGroup = new THREE.Group();
    scene.add(orbitRingGroup);

    const dissolveCount = 260;
    const dissolvePos = new Float32Array(dissolveCount * 3);
    const dissolveVel = new Float32Array(dissolveCount * 3);
    const dissolveColors = new Float32Array(dissolveCount * 3);
    const dissolveGeo = new THREE.BufferGeometry();
    dissolveGeo.setAttribute('position', new THREE.BufferAttribute(dissolvePos, 3));
    dissolveGeo.setAttribute('color', new THREE.BufferAttribute(dissolveColors, 3));
    const dissolveMat = new THREE.PointsMaterial({
      map: softGlowTex,
      size: 0.22,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const dissolvePoints = new THREE.Points(dissolveGeo, dissolveMat);
    dissolvePoints.visible = false;
    orbitRingGroup.add(dissolvePoints);

    const memoryManager = new MemoryDeckManager(
      scene,
      camera,
      isSoftwareGl,
      maxAniso,
      (snap) => {
        onMemorySnapshotRef.current?.(snap);
      }
    );

    let completionTriggered = false;
    let completionOverlayShown = false;
    let albumOrbitElapsed = 0;
    let albumDissolveInitialized = false;
    let albumDissolveDone = false;
    let domeVistaApplied = false;
    let wasInL1Zone = true;
    let wasUsingCamOverride = false;
    let wasWardrobeOpen = false;
    let savedPreWardrobeOrbit: { yaw: number; pitch: number; distance: number } | null = null;

    // 16. Baseline Snapshot (driven dynamically by Level 1 LightingArc) & ExperienceSceneController
    const baseline: SceneBaselineState = {
      fogColor: fog.color.clone(),
      fogDensity: fog.density,
      ambientColor: ambientLight.color.clone(),
      ambientIntensity: ambientLight.intensity,
      hemiSkyColor: hemiLight.color.clone(),
      hemiGroundColor: hemiLight.groundColor.clone(),
      hemiIntensity: hemiLight.intensity,
      sunColor: sunLight.color.clone(),
      sunIntensity: sunLight.intensity,
      sunPosition: sunLight.position.clone(),
      cyanLightColor: cyanPointLight.color.clone(),
      cyanLightIntensity: cyanPointLight.intensity,
      pinkLightColor: pinkPointLight.color.clone(),
      pinkLightIntensity: pinkPointLight.intensity,
      islandColor: islandMat.color.clone(),
      islandEmissive: islandMat.emissive.clone(),
      islandEmissiveIntensity: islandMat.emissiveIntensity,
      islandRoughness: islandMat.roughness,
      pathColor: pathMat.color.clone(),
      pathEmissive: pathMat.emissive.clone(),
      pathOpacity: pathMat.opacity,
      skyColor: new THREE.Color(0x100c26),
      exposure: renderer.toneMappingExposure,
      environmentIntensity: scene.environmentIntensity,
    };

    const syncLightingArc = (count: number, instant = false) => {
      applyLightingArcToBaseline(baseline, count, TOTAL_SONGS_COUNT);
      planets.setCompletionGlow(count / TOTAL_SONGS_COUNT);
      if (instant) {
        fog.color.copy(baseline.fogColor);
        fog.density = baseline.fogDensity;
        ambientLight.color.copy(baseline.ambientColor);
        ambientLight.intensity = baseline.ambientIntensity;
        hemiLight.color.copy(baseline.hemiSkyColor);
        hemiLight.groundColor.copy(baseline.hemiGroundColor);
        hemiLight.intensity = baseline.hemiIntensity;
        sunLight.color.copy(baseline.sunColor);
        sunLight.intensity = baseline.sunIntensity;
        cyanPointLight.color.copy(baseline.cyanLightColor);
        cyanPointLight.intensity = baseline.cyanLightIntensity;
        pinkPointLight.color.copy(baseline.pinkLightColor);
        pinkPointLight.intensity = baseline.pinkLightIntensity;
        islandMat.emissive.copy(baseline.islandEmissive);
        islandMat.emissiveIntensity = baseline.islandEmissiveIntensity;
        pathMat.color.copy(baseline.pathColor);
        pathMat.emissive.copy(baseline.pathEmissive);
        renderer.toneMappingExposure = baseline.exposure;
      }
    };
    syncLightingArc(collectedIdsRef.current.length, true);

    let customRenderPass: (() => void) | null = null;
    const experienceController = new ExperienceSceneController();

    // 16b. Post-Processing Selective Bloom Composer (half-res on Low/Balanced/High, full-res on Ultra)
    let mainComposer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let bloomActive = !isSoftwareGl && initialPreset.enableBloom;
    let currentBloomHalfRes = initialPreset.bloomHalfRes;

    const buildComposer = (preset: QualityPreset) => {
      if (mainComposer) {
        mainComposer.dispose();
        mainComposer = null;
        bloomPass = null;
      }
      if (isSoftwareGl) return;

      const { w, h } = getViewportSize();
      const bw = preset.bloomHalfRes ? Math.max(1, Math.floor(w * 0.5)) : w;
      const bh = preset.bloomHalfRes ? Math.max(1, Math.floor(h * 0.5)) : h;
      currentBloomHalfRes = preset.bloomHalfRes;

      mainComposer = new EffectComposer(renderer);
      mainComposer.setPixelRatio(getTargetPixelRatio());
      mainComposer.setSize(w, h);
      mainComposer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(new THREE.Vector2(bw, bh), 0.24, 0.46, 0.8);
      bloomPass.enabled = preset.enableBloom;
      mainComposer.addPass(bloomPass);
      mainComposer.addPass(new OutputPass());
    };
    buildComposer(initialPreset);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setIsContextLost(true);
    };
    const handleContextRestored = () => {
      setIsContextLost(false);
      const { w, h } = getViewportSize();
      renderer.setSize(w, h);
      renderer.setPixelRatio(getTargetPixelRatio());
      buildComposer(qualitySettings.getPreset());
    };
    domEl.addEventListener('webglcontextlost', handleContextLost);
    domEl.addEventListener('webglcontextrestored', handleContextRestored);

    const unsubscribeQuality = qualitySettings.subscribe((preset) => {
      const targetPr = getTargetPixelRatio();
      renderer.setPixelRatio(targetPr);

      const shadowsOn = !isSoftwareGl && preset.enableShadows;
      renderer.shadowMap.enabled = shadowsOn;
      sunLight.castShadow = shadowsOn;
      const targetShadowSize = isSoftwareGl ? 1024 : Math.max(512, preset.shadowMapSize || 1024);
      if (sunLight.shadow.mapSize.width !== targetShadowSize && shadowsOn) {
        sunLight.shadow.mapSize.set(targetShadowSize, targetShadowSize);
        sunLight.shadow.map?.dispose();
        sunLight.shadow.map = null;
      }

      const aniso = Math.min(preset.anisotropy, maxAniso);
      terrain.setAnisotropy(aniso);
      albums.setAnisotropy(aniso);
      albums.setBeamsEnabled(preset.enableAlbumBeams);
      rockField.setActiveCount(preset.floatingRockCount);
      planets.setCloudOctaves(preset.cloudOctaves);
      celestialSystem.applyQualityPreset(preset, isSoftwareGl);

      stardustGeo.setDrawRange(
        0,
        Math.max(80, Math.round(particleCount * preset.particleDensity))
      );

      if (preset.skyTexWidth !== currentSkyWidth) {
        currentSkyWidth = preset.skyTexWidth;
        const oldTex = starTexture;
        starTexture = TextureGenerator.createStarfieldTexture(currentSkyWidth);
        skyMat.map = starTexture;
        skyMat.needsUpdate = true;
        oldTex.dispose();
      }

      bloomActive = !isSoftwareGl && preset.enableBloom;
      if (!isSoftwareGl) {
        if (!mainComposer || preset.bloomHalfRes !== currentBloomHalfRes) {
          buildComposer(preset);
        } else if (bloomPass) {
          mainComposer.setPixelRatio(targetPr);
          bloomPass.enabled = bloomActive;
        }
      }
    });

    const handles: ExperienceSceneHandles = {
      scene,
      camera,
      renderer,
      isSoftwareGl,
      fog,
      ambientLight,
      hemiLight,
      sunLight,
      cyanLight: cyanPointLight,
      pinkLight: pinkPointLight,
      islandMesh,
      pathMesh,
      skyMesh,
      crystalInstanced,
      rockInstanced,
      stardustPoints,
      celestialSystem,
      playerGroup,
      playerPosRef,
      baseline,
      setPostProcessPass: (fn) => {
        customRenderPass = fn;
      },
      onNearbyMemoryChange: (mem) => songExperienceManager.setNearbyMemory(mem),
      onSelectMemory: (mem) => songExperienceManager.setSelectedMemory(mem),
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Legacy orbit state preserved exclusively for Level 2 exterior (z <= -17.4) & song-world inspect
    let exploreYaw = 0;
    let explorePitch = 0;
    let inspectYaw = 0;
    let inspectPitch = 0;
    let isPointerDown = false;
    let activePointerButton = 0;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let dragAccumDist = 0;
    let lastClickDragDist = 0;
    let isSprintHeld = false;

    const computeIsInL1Zone = (): boolean => {
      if (memoryManager.isFirstPersonMode() || memoryManager.isAirlockTransitioning()) {
        return false;
      }
      const mood = memoryManager.getRenderingMoodState(playerPosRef.current);
      return playerPosRef.current.z > -17.4 && !mood.isOnHavenExterior && !mood.isInsideDome;
    };

    let isWardrobeDragging = false;
    let lastPromptSignature = '';
    let lastCameraSignature = '';

    const publishCameraStatus = () => {
      if (!onExperienceCameraChangeRef.current) return;
      const inExp =
        activeExperienceRef.current.status !== 'idle' &&
        activeExperienceRef.current.song !== null;
      const isFreeCamera = inExp ? experienceController.isFreeCameraMode() : false;
      const hasScriptedCamera = inExp ? experienceController.hasScriptedCamera() : false;
      const hasMultipleCameraAngles = inExp
        ? experienceController.hasMultipleCameraAngles()
        : false;
      const angleLabel = inExp ? experienceController.getCameraModeLabel() : null;
      const memCounter = inExp ? experienceController.getMemoryCounter() : null;
      const memoryIndex = memCounter ? memCounter.current : null;
      const memoryTotal = memCounter ? memCounter.total : 0;
      const sig = `${inExp}|${isFreeCamera}|${hasScriptedCamera}|${hasMultipleCameraAngles}|${angleLabel ?? ''}|${memoryIndex ?? ''}|${memoryTotal}`;
      if (sig !== lastCameraSignature) {
        lastCameraSignature = sig;
        onExperienceCameraChangeRef.current({
          isFreeCamera,
          angleLabel,
          hasScriptedCamera,
          hasMultipleCameraAngles,
          memoryIndex,
          memoryTotal,
        });
      }
    };

    const startAlbumCollection = (song: SongItem): boolean => {
      if (!albums.tryStartCollection(song.id)) return false;
      audioEngine.playCollectChime();
      triggerHapticPulse(35);
      avatar.triggerGesture('reach', 0.95);
      onCollectingSongChangeRef.current?.(song);
      return true;
    };

    const tryCollectNearestAlbum = (maxDist = 5.6): boolean => {
      if (
        gameStageRef.current !== 'LEVEL1_GAMEPLAY' ||
        isPausedRef.current ||
        isWardrobeOpenRef.current ||
        isModalOpenRef.current ||
        !computeIsInL1Zone() ||
        !songExperienceManager.canCollectAlbum() ||
        albums.getActiveCollectingSong()
      ) {
        return false;
      }
      const nearest = albums.getNearestUncollected(playerPosRef.current);
      if (nearest && nearest.dist <= maxDist) {
        return startAlbumCollection(nearest.song);
      }
      return false;
    };

    if (memoryActionsRef) {
      memoryActionsRef.current = {
        interact: () => memoryManager.handleInteract(playerPosRef.current),
        secondaryInteract: () => memoryManager.handleSecondaryInteract(),
        closeInspection: () => memoryManager.closeInspection(),
        turnPage: (dir: -1 | 1) => memoryManager.turnPage(dir),
        flipPhoto: () => memoryManager.flipPhoto(),
        guideToPathway: () =>
          memoryManager.guideToPathwayStart(playerPosRef.current, asteroid1Walkables),
        syncMuteState: () => memoryManager.syncMuteState(),
        handleEscape: () => memoryManager.handleEscape(),
        triggerExperienceInteract: () => {
          const handled = experienceController.handleInteract(handles);
          if (handled) avatar.triggerGesture('inspect', 0.85);
          return handled;
        },
        triggerExperienceSecondaryInteract: () => {
          const handled = experienceController.handleSecondaryInteract(handles);
          if (handled && activeExperienceRef.current.song?.experienceType !== 'CELESTIAL_GARDEN') {
            avatar.triggerGesture('observe', 1.15);
          }
          return handled;
        },
        cycleExperienceCamera: () => {
          const handled = experienceController.cycleCameraAngle(handles);
          if (handled) publishCameraStatus();
          return handled;
        },
        toggleExperienceFreeCamera: () => {
          if (!experienceController.hasScriptedCamera()) return false;
          const nextFree = experienceController.toggleFreeCamera(handles);
          if (nextFree) {
            cameraRig.syncFromCamera(playerPosRef.current, camera);
          }
          publishCameraStatus();
          return true;
        },
        stepMemory: (dir: -1 | 1) => experienceController.stepMemory(dir, handles),
        tapCanvasAt: (clientX: number, clientY: number) => handleTapAtClientXY(clientX, clientY),
        collectNearestAlbum: () => tryCollectNearestAlbum(5.6),
        triggerAvatarGesture: (gesture: AvatarGesture, durationSec?: number) => {
          avatar.triggerGesture(gesture, durationSec);
        },
        skipToLevel2: () => {
          completionTriggered = true;
          completionOverlayShown = true;
          playerTargetPos = null;
          playerVel.set(0, 0, 0);
          keysDownRef.current.clear();
          inputController.resetTransient();
          onCollectingSongChangeRef.current?.(null);
          albums.syncCollectedIds(SONGS_DATA.map((s) => s.id));
          syncLightingArc(TOTAL_SONGS_COUNT, false);
          exploreYaw = 0;
          explorePitch = 0;
          inspectYaw = 0;
          inspectPitch = 0;
          playerAngle = Math.PI;
          prevPlayerAngle = playerAngle;
          memoryManager.skipToLevel2(playerPosRef.current);
          playerGroup.visible = true;
          playerGroup.position.copy(playerPosRef.current);
          playerGroup.rotation.set(0, playerAngle, 0);
          camera.position.set(10, playerPosRef.current.y + 13.5, playerPosRef.current.z + 15);
          _camCurrentLook.set(0, playerPosRef.current.y + 1.2, playerPosRef.current.z - 8);
          camera.lookAt(_camCurrentLook);
        },
      };
    }

    // 17. Pointer Drag Camera Orbit, Wheel Zoom, Click-to-Walk & Keyboard Input
    const clearHeldMovementKeys = () => {
      keysDownRef.current.clear();
      isSprintHeld = false;
      inputController.resetTransient();
      playerTargetPos = null;
      playerVel.set(0, 0, 0);
    };

    const normalizeMoveKey = (e: KeyboardEvent): string | null => {
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') return 'up';
      if (k === 's' || k === 'arrowdown') return 'down';
      if (k === 'a' || k === 'arrowleft') return 'left';
      if (k === 'd' || k === 'arrowright') return 'right';
      return null;
    };

    const handleContextMenu = (e: MouseEvent) => {
      if (computeIsInL1Zone() && gameStageRef.current === 'LEVEL1_GAMEPLAY') {
        e.preventDefault();
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (isWardrobeOpenRef.current) {
        e.preventDefault();
        onWardrobeZoomDeltaRef.current?.(-e.deltaY * 0.0012);
        return;
      }
      if (isModalOpenRef.current || isPausedRef.current) return;
      const stage = gameStageRef.current;
      if (stage !== 'LEVEL1_GAMEPLAY' && stage !== 'LEVEL1_BRIEF') return;
      if (!computeIsInL1Zone()) return;
      e.preventDefault();
      inputController.addZoomDelta(e.deltaY * 0.012);
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (isWardrobeOpenRef.current) {
        if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
        isWardrobeDragging = true;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        return;
      }
      if (isModalOpenRef.current || isPausedRef.current) return;
      // Allow left (0) and right (2) mouse button drag for camera rotation
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
      isPointerDown = true;
      activePointerButton = e.button;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      dragAccumDist = 0;

      if (
        e.button === 0 &&
        gameStageRef.current === 'LEVEL1_GAMEPLAY' &&
        memoryManager.isFirstPersonMode() &&
        e.pointerType === 'mouse'
      ) {
        if (
          !memoryManager.isReadingInputCaptured() &&
          document.pointerLockElement !== domEl &&
          typeof domEl.requestPointerLock === 'function'
        ) {
          try {
            const p = domEl.requestPointerLock() as unknown as Promise<void> | undefined;
            if (p && typeof p.catch === 'function') p.catch(() => {});
          } catch {
            // Pointer lock optional in iframe; drag-look remains active
          }
        }
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (isWardrobeOpenRef.current) {
        if (!isWardrobeDragging) return;
        const dx = e.clientX - lastPointerX;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        if (dx !== 0) {
          onWardrobeYawDragRef.current?.(-dx * 0.45);
        }
        return;
      }
      if (isModalOpenRef.current || isPausedRef.current) return;
      const stage = gameStageRef.current;

      // Pointer Lock look (Level 2 first-person OR optional Level 1 lock)
      if (stage === 'LEVEL1_GAMEPLAY' && document.pointerLockElement === domEl) {
        if (memoryManager.isFirstPersonMode()) {
          memoryManager.addFirstPersonLook(e.movementX, e.movementY, 'mouse');
        } else if (computeIsInL1Zone()) {
          inputController.addLookDelta(e.movementX, e.movementY, 'mouse');
        }
        return;
      }

      if (!isPointerDown) return;
      if (stage !== 'LEVEL1_GAMEPLAY' && stage !== 'LEVEL1_BRIEF') return;

      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      dragAccumDist += Math.hypot(dx, dy);

      const lookSource = e.pointerType === 'touch' ? 'touch' : 'mouse';
      if (stage === 'LEVEL1_GAMEPLAY' && memoryManager.isFirstPersonMode()) {
        memoryManager.addFirstPersonLook(dx, dy, lookSource);
        return;
      }

      if (dragAccumDist > 4) {
        inputController.state.isDraggingLook = true;
        const s = settingsStore.getSnapshot();
        const sens = lookSource === 'touch' ? s.touchSensitivity : s.sensitivity;
        const inv = s.invertY ? -1 : 1;
        const hasCamOverride = Boolean(
          activeExperienceRef.current.selectedMemory ||
            experienceController.getCameraOverride(handles)
        );
        if (hasCamOverride) {
          inspectYaw = THREE.MathUtils.clamp(inspectYaw - dx * 0.0045 * sens, -0.78, 0.78);
          inspectPitch = THREE.MathUtils.clamp(inspectPitch + dy * 0.0035 * sens * inv, -0.32, 0.42);
        } else if (computeIsInL1Zone()) {
          inputController.addLookDelta(dx, dy, lookSource);
        } else {
          exploreYaw -= dx * 0.0055 * sens;
          explorePitch = THREE.MathUtils.clamp(explorePitch + dy * 0.0045 * sens * inv, -0.22, 0.55);
        }
      }
    };

    const handlePointerUp = () => {
      isWardrobeDragging = false;
      if (isPointerDown) {
        lastClickDragDist = activePointerButton === 0 ? dragAccumDist : 999;
      }
      isPointerDown = false;
      inputController.state.isDraggingLook = false;
    };

    const handlePointerLockChange = () => {
      const locked = document.pointerLockElement === domEl;
      inputController.state.pointerLocked = locked;
      memoryManager.setPointerLocked(locked);
    };

    const handleTapAtClientXY = (clientX: number, clientY: number) => {
      if (isModalOpenRef.current || isPausedRef.current || isWardrobeOpenRef.current) return;
      if (gameStageRef.current !== 'LEVEL1_GAMEPLAY') return;
      if (memoryManager.isAirlockTransitioning()) {
        return;
      }
      if (memoryManager.isFirstPersonMode()) {
        if (document.pointerLockElement !== domEl) {
          memoryManager.tapCanvasAt(clientX, clientY);
        }
        return;
      }

      const rect = domEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      _mouseVec.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _mouseVec.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_mouseVec, camera);

      // Give active 3D experience first click priority (memory frames, astrolabe, roses, etc.)
      if (experienceController.handlePointerClick(_raycaster, handles)) {
        avatar.triggerGesture('inspect', 0.8);
        return;
      }

      if (
        activeExperienceRef.current.selectedMemory ||
        experienceController.getCameraOverride(handles)
      ) {
        return;
      }

      const walkTargets: THREE.Object3D[] = [
        islandMesh,
        pathMesh,
        ...memoryManager.getWalkableMeshes(),
      ];
      const intersects = _raycaster.intersectObjects(walkTargets, false);
      if (intersects.length > 0) {
        const pt = intersects[0].point;
        playerTargetPos = new THREE.Vector3(pt.x, pt.y, pt.z);
      }
    };

    const handlePointerClick = (event: MouseEvent) => {
      if (lastClickDragDist > 6) {
        lastClickDragDist = 0;
        return;
      }
      lastClickDragDist = 0;
      handleTapAtClientXY(event.clientX, event.clientY);
    };

    const handleWindowKeyDown = (e: KeyboardEvent) => {
      if (
        isModalOpenRef.current ||
        isPausedRef.current ||
        isWardrobeOpenRef.current ||
        gameStageRef.current !== 'LEVEL1_GAMEPLAY'
      ) {
        return;
      }

      const lower = e.key.toLowerCase();
      isSprintHeld = e.shiftKey;

      // Diary / Letter page navigation intercepts A/D/Left/Right cleanly (Level 2)
      if (!e.repeat && memoryManager.isReadingInputCaptured()) {
        if (lower === 'a' || e.key === 'ArrowLeft') {
          e.preventDefault();
          memoryManager.turnPage(-1);
          return;
        }
        if (lower === 'd' || e.key === 'ArrowRight') {
          e.preventDefault();
          memoryManager.turnPage(1);
          return;
        }
      }

      // Skip active 1.38s album collection flight after 0.35s minimum hold
      if (!e.repeat && (e.key === ' ' || e.key === 'Enter') && albums.getActiveCollectingSong()) {
        const skipped = albums.skipActiveCollection(false);
        if (skipped) {
          e.preventDefault();
          onCollectingSongChangeRef.current?.(null);
          onCollectSongRef.current(skipped);
          return;
        }
      }

      // Step memory gallery frames with A/D or Left/Right while inspecting a photo
      if (
        !e.repeat &&
        activeExperienceRef.current.selectedMemory &&
        activeExperienceRef.current.song?.experienceType === 'MEMORY_GALLERY'
      ) {
        if (lower === 'a' || e.key === 'ArrowLeft') {
          e.preventDefault();
          experienceController.stepMemory(-1, handles);
          return;
        }
        if (lower === 'd' || e.key === 'ArrowRight') {
          e.preventDefault();
          experienceController.stepMemory(1, handles);
          return;
        }
      }

      const moveKey = normalizeMoveKey(e);
      if (moveKey) {
        if (e.key.startsWith('Arrow')) e.preventDefault();
        keysDownRef.current.add(moveKey);
        return;
      }

      if (lower === 'f' && !e.repeat) {
        if (
          activeExperienceRef.current.status !== 'idle' &&
          experienceController.handleSecondaryInteract(handles)
        ) {
          if (activeExperienceRef.current.song?.experienceType !== 'CELESTIAL_GARDEN') {
            avatar.triggerGesture('observe', 1.15);
          }
          return;
        }
        memoryManager.handleSecondaryInteract();
      } else if (lower === 'e' && !e.repeat) {
        if (experienceController.handleInteract(handles)) {
          avatar.triggerGesture('inspect', 0.85);
          return;
        }
        if (computeIsInL1Zone() && tryCollectNearestAlbum(5.6)) {
          return;
        }
        memoryManager.handleInteract(playerPosRef.current);
      } else if (lower === 'c' && !e.repeat && activeExperienceRef.current.status !== 'idle') {
        if (experienceController.cycleCameraAngle(handles)) {
          publishCameraStatus();
        }
      } else if (lower === 'v' && !e.repeat && activeExperienceRef.current.status !== 'idle') {
        if (experienceController.hasScriptedCamera()) {
          const nextFree = experienceController.toggleFreeCamera(handles);
          if (nextFree) {
            cameraRig.syncFromCamera(playerPosRef.current, camera);
          }
          publishCameraStatus();
        }
      } else if (lower === 'r' && !e.repeat && computeIsInL1Zone()) {
        cameraRig.reset(playerPosRef.current);
      }
      // Escape is coordinated centrally by App.tsx priority stack (calls memoryActionsRef.handleEscape when in Level 2)
    };

    const handleWindowKeyUp = (e: KeyboardEvent) => {
      isSprintHeld = e.shiftKey;
      const moveKey = normalizeMoveKey(e);
      if (moveKey) {
        keysDownRef.current.delete(moveKey);
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        clearHeldMovementKeys();
        isPointerDown = false;
      }
    };

    const handleWindowBlur = () => {
      clearHeldMovementKeys();
      isPointerDown = false;
    };

    domEl.addEventListener('pointerdown', handlePointerDown);
    domEl.addEventListener('wheel', handleWheel, { passive: false });
    domEl.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    domEl.addEventListener('click', handlePointerClick);
    window.addEventListener('keydown', handleWindowKeyDown);
    window.addEventListener('keyup', handleWindowKeyUp);
    window.addEventListener('blur', handleWindowBlur);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('pointerlockchange', handlePointerLockChange);

    const handleResize = () => {
      const { w, h } = getViewportSize();
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.setPixelRatio(getTargetPixelRatio());
      if (mainComposer) {
        mainComposer.setPixelRatio(getTargetPixelRatio());
        mainComposer.setSize(w, h);
        if (bloomPass && currentBloomHalfRes) {
          bloomPass.resolution.set(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
        }
      }
    };
    let resizeDelayA = 0;
    let resizeDelayB = 0;
    const handleOrientationResize = () => {
      handleResize();
      window.clearTimeout(resizeDelayA);
      window.clearTimeout(resizeDelayB);
      resizeDelayA = window.setTimeout(handleResize, 120);
      resizeDelayB = window.setTimeout(handleResize, 320);
    };
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => handleResize());
      resizeObserver.observe(mountEl);
    }
    window.addEventListener('resize', handleResize);
    window.visualViewport?.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleOrientationResize);

    // 18. Main Loop State
    let frameId = 0;
    const clock = new THREE.Clock();
    let simElapsed = 0;
    let uiElapsed = 0;
    let transitionProgress = 0;
    let completionNotifyTimer = 0;
    let lastCollectedLen = collectedIdsRef.current.length;
    let prevExpSongId: number | null = null;
    let prevSelectedMemId: string | null = null;
    let prevStage: GameStage = gameStageRef.current;

    // Perf overlay sampling
    let lastFrameTs = performance.now();
    let perfAccumMs = 0;
    let perfFrameCount = 0;

    const resetLevelObjects = () => {
      completionTriggered = false;
      completionOverlayShown = false;
      completionNotifyTimer = 0;
      albumOrbitElapsed = 0;
      albumDissolveInitialized = false;
      albumDissolveDone = false;
      dissolvePoints.visible = false;
      dissolveMat.opacity = 0;
      onCollectingSongChangeRef.current?.(null);

      if (bloomPass) {
        bloomPass.strength = 0.24;
        bloomPass.radius = 0.46;
        bloomPass.threshold = 0.8;
      }

      syncLightingArc(0, false);
      memoryManager.resetToLocked();
      domeVistaApplied = false;
      planets.earthGroup.position.copy(planets.earthBasePos);
      planets.moonGroup.position.copy(planets.moonBasePos);
      planets.gasGiantGroup.position.copy(planets.gasGiantBasePos);
      planets.auroraGroup.position.set(-2, 26, -78);
      playerGroup.visible = true;
      playerPosRef.current.set(0, sampleAsteroid1GroundY(0, 0), 0);
      playerVel.set(0, 0, 0);
      playerTargetPos = null;
      playerAngle = Math.PI;
      exploreYaw = 0;
      explorePitch = 0;
      inspectYaw = 0;
      inspectPitch = 0;
      keysDownRef.current.clear();
      isSprintHeld = false;
      inputController.resetTransient();
      playerGroup.position.copy(playerPosRef.current);
      playerGroup.rotation.set(0, playerAngle, 0);
      cameraRig.reset(playerPosRef.current);

      for (let i = orbitRingGroup.children.length - 1; i >= 0; i--) {
        const child = orbitRingGroup.children[i];
        if (child === dissolvePoints) continue;
        orbitRingGroup.remove(child);
        disposeObject3DTree(child);
      }

      albums.resetAll();
    };

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (isDisposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (isDisposed) return;

      const nowTs = performance.now();
      const rawFrameMs = Math.min(200, Math.max(0.5, nowTs - lastFrameTs));
      lastFrameTs = nowTs;

      const delta = Math.min(0.1, clock.getDelta());
      const paused = isPausedRef.current;
      const wardrobe = isWardrobeOpenRef.current;
      const simDelta = paused ? 0 : delta;
      simElapsed += simDelta;
      uiElapsed += delta;

      // Adaptive DPR governor (only adjusts on real GPU devices when budget enabled)
      if (!isSoftwareGl && !paused) {
        if (qualitySettings.recordFrameMs(rawFrameMs, delta)) {
          const nextPr = getTargetPixelRatio();
          renderer.setPixelRatio(nextPr);
          if (mainComposer) {
            mainComposer.setPixelRatio(nextPr);
          }
        }
      }

      const stage = gameStageRef.current;
      const collected = collectedIdsRef.current;
      const activeExp = activeExperienceRef.current;
      const settings = settingsStore.getSnapshot();

      if (stage !== prevStage) {
        if (stage === 'TRANSITION_TO_LEVEL1') {
          transitionProgress = 0;
          shuttleGroup.visible = true;
          shuttleGroup.position.set(-5.5, 9.2, 6);
          shuttleGroup.scale.setScalar(1);
        } else if (stage === 'INTRO_NARRATION') {
          shuttleGroup.visible = true;
          shuttleGroup.position.set(-5.5, 9.2, 6);
          shuttleGroup.scale.setScalar(1);
        } else if (stage === 'TITLE') {
          shuttleGroup.visible = false;
        } else if (stage === 'LEVEL1_BRIEF') {
          shuttleGroup.visible = false;
          cameraRig.reset(playerPosRef.current);
        }
        prevStage = stage;
      }

      // Detect replay reset or album count progression
      if (lastCollectedLen > 0 && collected.length === 0) {
        resetLevelObjects();
      } else if (lastCollectedLen !== collected.length) {
        albums.syncCollectedIds(collected);
        syncLightingArc(collected.length, false);
      }
      lastCollectedLen = collected.length;

      const collectedRatio = collected.length / TOTAL_SONGS_COUNT;

      // Background cosmic drift, hero planets, proximity terrain glow, floating rocks & celestial system
      skyMesh.rotation.y = simElapsed * 0.0028;
      planets.update(simDelta, simElapsed);
      terrain.update(simElapsed, collectedRatio, playerPosRef.current);
      rockField.update(simDelta, simElapsed, playerPosRef.current);
      footstepDust.update(simDelta);
      orbitalHaloPoints.rotation.y = simElapsed * 0.032;
      celestialSystem.update(simDelta, simElapsed);

      if (simDelta > 0) {
        const posArr = stardustPoints.geometry.attributes.position.array as Float32Array;
        const drawCount = stardustGeo.drawRange.count;
        const activeCount = Math.min(particleCount, drawCount);
        for (let i = 0; i < activeCount; i++) {
          posArr[i * 3 + 1] =
            stardustInitialY[i] + Math.sin(simElapsed * stardustSpeeds[i] + i) * 0.45;
        }
        stardustPoints.geometry.attributes.position.needsUpdate = true;
      }

      if (shuttleGroup.visible && stage === 'INTRO_NARRATION') {
        shuttleGroup.position.y = 9.2 + Math.sin(simElapsed * 1.25) * 0.6;
        shuttleGroup.rotation.z = Math.sin(simElapsed * 0.7) * 0.06;
      }

      // Update Active 3D Song Experience
      experienceController.update(simDelta, simElapsed, activeExp, handles);

      // Reset inspect look offset & target walk cleanly on experience or memory-focus changes
      const curExpSongId = activeExp.status === 'idle' ? null : (activeExp.song?.id ?? null);
      const curSelectedMemId = activeExp.selectedMemory?.id ?? null;
      if (curExpSongId !== prevExpSongId || curSelectedMemId !== prevSelectedMemId) {
        inspectYaw = 0;
        inspectPitch = 0;
        playerTargetPos = null;
        if (curExpSongId !== prevExpSongId) {
          keysDownRef.current.clear();
          playerVel.set(0, 0, 0);
        }
        prevExpSongId = curExpSongId;
        prevSelectedMemId = curSelectedMemId;
      }

      // Consume accumulated look & zoom deltas cleanly across Level 1, Pathway, Exterior, and Dome
      const look = inputController.consumeLook();
      const zoom = inputController.consumeZoom();
      const canLookThisFrame =
        !paused &&
        !wardrobe &&
        !isModalOpenRef.current &&
        (stage === 'LEVEL1_GAMEPLAY' || stage === 'LEVEL1_BRIEF');

      if (canLookThisFrame && memoryManager.isFirstPersonMode() && (look.dx !== 0 || look.dy !== 0)) {
        memoryManager.addFirstPersonLook(look.dx, look.dy, look.source);
      }

      // Update Level 2: The Memory Deck (completely frozen when paused)
      memoryManager.update(
        simDelta,
        simElapsed,
        playerPosRef.current,
        playerGroup,
        keysDownRef.current,
        playerControlsRef.current
      );
      const isLevel2FirstPerson =
        memoryManager.isFirstPersonMode() || memoryManager.isAirlockTransitioning();
      const mood = memoryManager.getRenderingMoodState(playerPosRef.current);
      const isInL1Zone =
        playerPosRef.current.z > -17.4 &&
        !isLevel2FirstPerson &&
        !mood.isOnHavenExterior &&
        !mood.isInsideDome;

      if (canLookThisFrame) {
        if (isInL1Zone) {
          const hasOverrideNow = Boolean(
            activeExp.selectedMemory || experienceController.getCameraOverride(handles)
          );
          if (!hasOverrideNow) {
            if (look.dx !== 0 || look.dy !== 0) {
              const isTouchLook = look.source === 'touch';
              const sens = isTouchLook ? settings.touchSensitivity : settings.sensitivity;
              cameraRig.applyLookDelta(look.dx, look.dy, sens, settings.invertY, isTouchLook);
            }
            if (zoom !== 0) {
              cameraRig.applyZoomDelta(zoom);
            }
          }
        } else if (!isLevel2FirstPerson && (look.dx !== 0 || look.dy !== 0)) {
          const isTouchLook = look.source === 'touch';
          const sens = isTouchLook ? settings.touchSensitivity : settings.sensitivity;
          const inv = settings.invertY ? -1 : 1;
          exploreYaw -= look.dx * 0.0055 * sens;
          explorePitch = THREE.MathUtils.clamp(
            explorePitch + look.dy * 0.0045 * sens * inv,
            -0.22,
            0.55
          );
        }
      }

      // Smoothly update player astronaut avatar animation, angular turn bank, head gaze & lunar footsteps
      const currentSpeed = Math.hypot(playerVel.x, playerVel.z);
      const walkRefSpeed = isInL1Zone ? 5.6 : 6.6;
      const runRefSpeed = isInL1Zone ? 8.8 : 9.8;
      const moveSpeedNorm =
        paused && !wardrobe
          ? 0
          : currentSpeed <= walkRefSpeed
            ? (currentSpeed / walkRefSpeed) * 0.58
            : 0.58 +
              Math.min(
                1,
                (currentSpeed - walkRefSpeed) / Math.max(0.1, runRefSpeed - walkRefSpeed)
              ) *
                0.5;
      let angleDelta = playerAngle - prevPlayerAngle;
      while (angleDelta < -Math.PI) angleDelta += Math.PI * 2;
      while (angleDelta > Math.PI) angleDelta -= Math.PI * 2;
      const angularVelY =
        wardrobe || paused || simDelta <= 0.0005 ? 0 : angleDelta / simDelta;
      prevPlayerAngle = playerAngle;

      // Subtle head gaze toward nearest uncollected album (< 8.5 m) or song focal sky
      if (!wardrobe && !paused && isInL1Zone && stage === 'LEVEL1_GAMEPLAY') {
        const expActive = activeExp.status !== 'idle' && activeExp.song !== null;
        if (!expActive) {
          const nearAlb = albums.getNearestUncollected(playerPosRef.current);
          if (nearAlb && nearAlb.dist < 8.5 && nearAlb.dist > 0.35) {
            const toYaw = Math.atan2(
              nearAlb.pos.x - playerPosRef.current.x,
              nearAlb.pos.z - playerPosRef.current.z
            );
            let relYaw = toYaw - playerAngle;
            while (relYaw < -Math.PI) relYaw += Math.PI * 2;
            while (relYaw > Math.PI) relYaw -= Math.PI * 2;
            avatar.setLookOffset(relYaw * 0.65, 0.09);
          } else {
            avatar.setLookOffset(0, 0);
          }
        } else {
          avatar.setLookOffset(0, 0.14);
        }
      } else {
        avatar.setLookOffset(0, 0);
      }

      avatar.setPreviewAnimation(wardrobe && isInL1Zone ? wardrobePreviewAnimRef.current : null);
      const stepEvent = avatar.update(
        wardrobe ? delta : simDelta,
        wardrobe ? uiElapsed : simElapsed,
        wardrobe ? 0 : moveSpeedNorm,
        angularVelY,
        collectedRatio
      );
      if (stepEvent !== 0 && isInL1Zone && !wardrobe && !paused && moveSpeedNorm > 0.08) {
        const rightX = Math.cos(playerAngle);
        const rightZ = -Math.sin(playerAngle);
        const footX = playerPosRef.current.x + rightX * (stepEvent * 0.14);
        const footZ = playerPosRef.current.z + rightZ * (stepEvent * 0.14);
        const spdSafe = Math.max(0.1, currentSpeed);
        footstepDust.spawnPuff(
          footX,
          playerPosRef.current.y,
          footZ,
          playerVel.x / spdSafe,
          playerVel.z / spdSafe
        );
        audioEngine.playLunarFootstep(stepEvent);
      }

      // Camera Choreography
      const camOverride = experienceController.getCameraOverride(handles);
      const hasCamOverride = Boolean(camOverride);

      if (wasUsingCamOverride && !hasCamOverride && isInL1Zone) {
        cameraRig.syncFromCamera(playerPosRef.current, camera);
      }
      if (!wasInL1Zone && isInL1Zone) {
        cameraRig.syncFromCamera(playerPosRef.current, camera);
      }
      if (!wasWardrobeOpen && wardrobe && isInL1Zone) {
        savedPreWardrobeOrbit = cameraRig.getOrbitState();
      }
      if (wasWardrobeOpen && !wardrobe && isInL1Zone) {
        if (savedPreWardrobeOrbit) {
          cameraRig.restoreOrbitState(savedPreWardrobeOrbit, playerPosRef.current);
          savedPreWardrobeOrbit = null;
        } else {
          cameraRig.syncFromCamera(playerPosRef.current, camera);
        }
      }
      avatar.setWardrobeMode(wardrobe && isInL1Zone);
      wasUsingCamOverride = hasCamOverride;
      wasInL1Zone = isInL1Zone;
      wasWardrobeOpen = wardrobe;

      if (isLevel2FirstPerson) {
        // MemoryDeckManager manages Level 2 first-person eye camera & airlock glide
      } else if (wardrobe && isInL1Zone) {
        const focusKey = wardrobeFocusRef.current;
        const focusY = focusKey === 'head' ? 1.44 : focusKey === 'boots' ? 0.38 : 0.98;
        cameraRig.updateWardrobeView(
          camera,
          playerPosRef.current,
          playerAngle,
          delta,
          uiElapsed,
          wardrobeYawRadRef.current,
          wardrobeZoomRef.current,
          focusY
        );
      } else if (stage === 'TITLE') {
        cameraRig.updateTitleVista(
          camera,
          playerPosRef.current,
          simElapsed,
          settings.reducedMotion
        );
      } else if (stage === 'INTRO_NARRATION') {
        const sway = settings.reducedMotion ? 0 : Math.sin(simElapsed * 0.14) * 5.2;
        const bob = settings.reducedMotion ? 0 : Math.cos(simElapsed * 0.11) * 1.4;
        camera.position.set(sway, 13.5 + bob, 36);
        camera.lookAt(0, 3.8, -14);
      } else if (stage === 'TRANSITION_TO_LEVEL1') {
        transitionProgress = Math.min(1, transitionProgress + simDelta * 0.62);
        const ease = transitionProgress * transitionProgress * (3 - 2 * transitionProgress);
        shuttleGroup.position.x = THREE.MathUtils.lerp(-5.5, 0, ease);
        shuttleGroup.position.z = THREE.MathUtils.lerp(6, -16, ease);
        shuttleGroup.position.y = THREE.MathUtils.lerp(9.2, 2.8, ease);
        shuttleGroup.scale.setScalar(THREE.MathUtils.lerp(1, 0.18, ease));
        camera.position.set(
          THREE.MathUtils.lerp(0, 0, ease),
          THREE.MathUtils.lerp(13.5, 6.4, ease),
          THREE.MathUtils.lerp(36, 11.2, ease)
        );
        camera.lookAt(0, THREE.MathUtils.lerp(3.8, 1.5, ease), THREE.MathUtils.lerp(-14, 0, ease));
        if (transitionProgress >= 0.99) shuttleGroup.visible = false;
      } else if (stage === 'LEVEL1_BRIEF' || stage === 'LEVEL1_GAMEPLAY') {
        const revealCam =
          keysDownRef.current.size === 0 && !inputController.state.isJoystickActive
            ? memoryManager.getPathwayRevealCamera()
            : null;
        if (camOverride) {
          _offsetVec.copy(camOverride.position).sub(camOverride.lookAt);
          _offsetVec.applyAxisAngle(_worldUp, inspectYaw);
          const pitchScale = 1 + inspectPitch * 0.55;
          _adjustedCamPos.copy(camOverride.lookAt).add(_offsetVec);
          _adjustedCamPos.y = Math.max(
            1.8,
            camOverride.lookAt.y + _offsetVec.y * pitchScale + inspectPitch * 3.2
          );
          const dampFactor = 1 - Math.exp(-6.5 * Math.max(0.001, simDelta || delta));
          camera.position.lerp(_adjustedCamPos, dampFactor);
          _camCurrentLook.lerp(camOverride.lookAt, dampFactor);
          camera.lookAt(_camCurrentLook);
        } else if (revealCam) {
          const dampFactor = 1 - Math.exp(-3.2 * Math.max(0.001, simDelta || delta));
          camera.position.lerp(revealCam.position, dampFactor);
          _camCurrentLook.lerp(revealCam.lookAt, dampFactor);
          camera.lookAt(_camCurrentLook);
        } else if (isInL1Zone) {
          inspectYaw = THREE.MathUtils.damp(inspectYaw, 0, 8, simDelta);
          inspectPitch = THREE.MathUtils.damp(inspectPitch, 0, 8, simDelta);
          const collectFocus = albums.getCollectingCameraFocus();
          cameraRig.updateOrbit(
            camera,
            playerPosRef.current,
            simDelta > 0 ? simDelta : 0.001,
            sampleAsteroid1GroundY,
            asteroid1Walkables,
            terrain.obstacleSpheres,
            collectFocus ? collectFocus.weight * 0.35 : 0,
            undefined,
            collectFocus ? collectFocus.lookAt : undefined
          );
        } else {
          // Legacy Level 2 exterior orbit camera unchanged
          inspectYaw = THREE.MathUtils.damp(inspectYaw, 0, 8, simDelta);
          inspectPitch = THREE.MathUtils.damp(inspectPitch, 0, 8, simDelta);
          const pPos = playerPosRef.current;
          const orbitYaw = Math.PI * 0.25 + exploreYaw;
          const orbitDist = 20.0;
          const orbitHeight = THREE.MathUtils.clamp(14.0 + explorePitch * 11.0, 4.5, 22.0);
          _camDesiredPos.set(
            pPos.x + Math.sin(orbitYaw) * orbitDist,
            pPos.y + orbitHeight,
            pPos.z + Math.cos(orbitYaw) * orbitDist
          );
          _camLookTarget.set(pPos.x, pPos.y + 0.9, pPos.z);
          const dampFactor = 1 - Math.exp(-10 * Math.max(0.001, simDelta || delta));
          camera.position.lerp(_camDesiredPos, dampFactor);
          _camCurrentLook.lerp(_camLookTarget, dampFactor);
          camera.lookAt(_camCurrentLook);
        }
      } else if (stage === 'LEVEL1_COMPLETION' || stage === 'LEVEL1_FINISHED') {
        const pPos = playerPosRef.current;
        _camDesiredPos.set(pPos.x * 0.45 + 16, 19.5, pPos.z + 23);
        _camLookTarget.set(0, 0.5, -24);
        const dampFactor = 1 - Math.exp(-4.5 * Math.max(0.001, delta));
        camera.position.lerp(_camDesiredPos, dampFactor);
        _camCurrentLook.lerp(_camLookTarget, dampFactor);
        camera.lookAt(_camCurrentLook);
      }

      // Third-Person Ground Movement Resolution
      if (
        stage === 'LEVEL1_GAMEPLAY' &&
        !paused &&
        !wardrobe &&
        !isModalOpenRef.current &&
        !isLevel2FirstPerson
      ) {
        const held = keysDownRef.current;
        const ctrls = playerControlsRef.current;

        let axisRight = 0;
        let axisForward = 0;
        if (held.has('up') || ctrls.forward) axisForward += 1;
        if (held.has('down') || ctrls.backward) axisForward -= 1;
        if (held.has('right') || ctrls.right) axisRight += 1;
        if (held.has('left') || ctrls.left) axisRight -= 1;

        if (inputController.state.isJoystickActive) {
          axisRight = inputController.state.moveX;
          axisForward = inputController.state.moveY;
        } else if (ctrls.joystickVector.x !== 0 || ctrls.joystickVector.y !== 0) {
          axisRight = ctrls.joystickVector.x;
          axisForward = -ctrls.joystickVector.y;
        }

        const isCinematicLookMode = Boolean(camOverride || activeExp.selectedMemory);

        if (isCinematicLookMode) {
          const stopFactor = 1 - Math.exp(-14 * simDelta);
          playerVel.multiplyScalar(Math.max(0, 1 - stopFactor));
          if (playerVel.lengthSq() < 0.002) playerVel.set(0, 0, 0);
          playerTargetPos = null;

          if (axisRight !== 0 || axisForward !== 0) {
            const len = Math.max(1, Math.hypot(axisRight, axisForward));
            inspectYaw = THREE.MathUtils.clamp(
              inspectYaw - (axisRight / len) * simDelta * 0.95,
              -0.78,
              0.78
            );
            inspectPitch = THREE.MathUtils.clamp(
              inspectPitch + (axisForward / len) * simDelta * 0.65,
              -0.32,
              0.42
            );
          }

          memoryManager.resolveThirdPersonPosition(
            playerPosRef.current,
            0,
            asteroid1Walkables
          );
          playerGroup.position.copy(playerPosRef.current);
          playerGroup.rotation.x = 0;
          playerGroup.rotation.z = 0;
        } else {
          if (isInL1Zone) {
            cameraRig.getMovementBasis(_camFwd, _camRight);
          } else {
            camera.getWorldDirection(_camFwd);
            _camFwd.y = 0;
            if (_camFwd.lengthSq() < 1e-4) {
              const yaw = Math.PI * 0.25 + exploreYaw;
              _camFwd.set(-Math.sin(yaw), 0, -Math.cos(yaw));
            } else {
              _camFwd.normalize();
            }
            _camRight.crossVectors(_camFwd, _worldUp).normalize();
          }

          const walkSpeed = isInL1Zone ? 5.6 : 6.6;
          const runSpeed = isInL1Zone ? 8.8 : 9.8;
          const accelFactor = 1 - Math.exp(-16 * simDelta);
          const decelFactor = 1 - Math.exp(-18 * simDelta);

          if (axisRight !== 0 || axisForward !== 0) {
            playerTargetPos = null;
            if (activeExp.status !== 'idle') {
              camera.userData.playerHasMovedInExp = true;
            }
            const mag = Math.hypot(axisRight, axisForward);
            const clampMag = Math.min(1, mag);
            const dirR = axisRight / mag;
            const dirF = axisForward / mag;
            let targetMoveSpeed = walkSpeed;
            if (isSprintHeld) {
              targetMoveSpeed = runSpeed * Math.max(0.75, clampMag);
            } else if (
              inputController.state.isJoystickActive ||
              ctrls.joystickVector.x !== 0 ||
              ctrls.joystickVector.y !== 0
            ) {
              const joyRunBlend = THREE.MathUtils.smoothstep(clampMag, 0.72, 0.96);
              const joyWalkScalar = THREE.MathUtils.clamp(clampMag / 0.72, 0.28, 1.0);
              targetMoveSpeed = THREE.MathUtils.lerp(
                walkSpeed * joyWalkScalar,
                runSpeed,
                joyRunBlend
              );
            }
            const desiredVx = (_camFwd.x * dirF + _camRight.x * dirR) * targetMoveSpeed;
            const desiredVz = (_camFwd.z * dirF + _camRight.z * dirR) * targetMoveSpeed;
            playerVel.x = THREE.MathUtils.lerp(playerVel.x, desiredVx, accelFactor);
            playerVel.z = THREE.MathUtils.lerp(playerVel.z, desiredVz, accelFactor);
          } else if (playerTargetPos) {
            const distToTarget = Math.hypot(
              playerTargetPos.x - playerPosRef.current.x,
              playerTargetPos.z - playerPosRef.current.z
            );
            if (distToTarget > 0.35) {
              const dx = (playerTargetPos.x - playerPosRef.current.x) / distToTarget;
              const dz = (playerTargetPos.z - playerPosRef.current.z) / distToTarget;
              const runBlend = THREE.MathUtils.smoothstep(distToTarget, 4.5, 8.5);
              const arriveEase = THREE.MathUtils.smoothstep(distToTarget, 0.35, 1.35);
              const targetClickSpeed = THREE.MathUtils.lerp(
                walkSpeed * (0.45 + 0.55 * arriveEase),
                runSpeed,
                runBlend
              );
              playerVel.x = THREE.MathUtils.lerp(playerVel.x, dx * targetClickSpeed, accelFactor);
              playerVel.z = THREE.MathUtils.lerp(playerVel.z, dz * targetClickSpeed, accelFactor);
            } else {
              playerTargetPos = null;
              playerVel.x = THREE.MathUtils.lerp(playerVel.x, 0, decelFactor);
              playerVel.z = THREE.MathUtils.lerp(playerVel.z, 0, decelFactor);
            }
          } else {
            playerVel.x = THREE.MathUtils.lerp(playerVel.x, 0, decelFactor);
            playerVel.z = THREE.MathUtils.lerp(playerVel.z, 0, decelFactor);
            if (playerVel.lengthSq() < 0.002) {
              playerVel.set(0, 0, 0);
            }
          }

          playerPosRef.current.x += playerVel.x * simDelta;
          playerPosRef.current.z += playerVel.z * simDelta;

          // Smooth circular slide-out collision against Level 1 crystal clusters & perimeter boulders
          if (isInL1Zone && terrain.obstacleSpheres.length > 0) {
            const playerRadius = 0.56;
            let rx = playerPosRef.current.x;
            let rz = playerPosRef.current.z;
            for (let i = 0; i < terrain.obstacleSpheres.length; i++) {
              const obs = terrain.obstacleSpheres[i];
              const dx = rx - obs.center.x;
              const dz = rz - obs.center.z;
              const minDist = obs.radius * 0.78 + playerRadius;
              const distSq = dx * dx + dz * dz;
              if (distSq < minDist * minDist) {
                const dist = Math.sqrt(distSq);
                const nx = dist > 1e-4 ? dx / dist : 1;
                const nz = dist > 1e-4 ? dz / dist : 0;
                rx = obs.center.x + nx * minDist;
                rz = obs.center.z + nz * minDist;
                const vn = playerVel.x * nx + playerVel.z * nz;
                if (vn < 0) {
                  playerVel.x -= vn * nx;
                  playerVel.z -= vn * nz;
                }
              }
            }
            playerPosRef.current.x = rx;
            playerPosRef.current.z = rz;
          }

          const speed = Math.hypot(playerVel.x, playerVel.z);
          if (speed > 0.2) {
            const targetAngle = Math.atan2(playerVel.x, playerVel.z);
            let diff = targetAngle - playerAngle;
            while (diff < -Math.PI) diff += Math.PI * 2;
            while (diff > Math.PI) diff -= Math.PI * 2;
            playerAngle += diff * Math.min(1, simDelta * 14);
          }

          memoryManager.resolveThirdPersonPosition(
            playerPosRef.current,
            speed,
            asteroid1Walkables
          );
          memoryManager.updateExteriorProximityPrompt(playerPosRef.current);

          playerGroup.position.copy(playerPosRef.current);
          playerGroup.rotation.y = playerAngle;
        }
      }

      // Elevated Album Presentation + 1.38s Frame-Rate-Independent Collect Flight
      const noActiveExp = activeExp.status === 'idle' || activeExp.song === null;
      const canCollect = songExperienceManager.canCollectAlbum();
      albums.setSongExperienceActive(!noActiveExp);

      if (
        stage === 'LEVEL1_GAMEPLAY' &&
        !paused &&
        !wardrobe &&
        !isModalOpenRef.current &&
        canCollect &&
        isInL1Zone &&
        !albums.getActiveCollectingSong()
      ) {
        const nearest = albums.getNearestUncollected(playerPosRef.current);
        if (nearest && nearest.dist < 2.85) {
          startAlbumCollection(nearest.song);
        }
      }

      // Backpack core world anchor behind astronaut
      _backpackWorldPos.set(
        playerPosRef.current.x - Math.sin(playerAngle) * 0.36,
        playerPosRef.current.y + 1.15,
        playerPosRef.current.z - Math.cos(playerAngle) * 0.36
      );
      albums.update(simDelta, simElapsed, playerPosRef.current, _backpackWorldPos, (song) => {
        onCollectingSongChangeRef.current?.(null);
        onCollectSongRef.current(song);
      });

      // Throttled contextual prompt & camera status publication (zero per-frame React re-renders)
      publishCameraStatus();
      if (onExperiencePromptChangeRef.current) {
        let nextPrompt: ContextualPromptInfo | null = null;
        if (
          stage === 'LEVEL1_GAMEPLAY' &&
          !paused &&
          !wardrobe &&
          !isModalOpenRef.current &&
          isInL1Zone
        ) {
          if (!noActiveExp && activeExp.status !== 'exiting') {
            const expPrompt = experienceController.getContextualPrompt(handles);
            if (expPrompt) {
              nextPrompt = {
                ...expPrompt,
                actionId: 'experience_primary',
              };
            }
          } else if (canCollect && !albums.getActiveCollectingSong()) {
            const nearAlb = albums.getNearestUncollected(playerPosRef.current);
            if (nearAlb && nearAlb.dist <= 5.5) {
              nextPrompt = {
                objectName: `${nearAlb.song.artist} · Echo 0${nearAlb.song.id}`,
                label: `Recover ${nearAlb.song.title}`,
                keyHint: 'E',
                interactionType: 'tap',
                actionId: 'collect_album',
              };
            }
          }
        }
        const sig = nextPrompt
          ? `${nextPrompt.actionId}|${nextPrompt.objectName ?? ''}|${nextPrompt.label}|${nextPrompt.keyHint ?? ''}|${nextPrompt.secondaryLabel ?? ''}|${nextPrompt.cameraModeLabel ?? ''}`
          : 'NONE';
        if (sig !== lastPromptSignature) {
          lastPromptSignature = sig;
          onExperiencePromptChangeRef.current(nextPrompt);
        }
      }

      // Level 1 Completion Sequence (all 7 recovered AND no song experience active)
      if (
        collected.length === TOTAL_SONGS_COUNT &&
        noActiveExp &&
        (stage === 'LEVEL1_GAMEPLAY' || stage === 'LEVEL1_COMPLETION')
      ) {
        if (!completionTriggered) {
          completionTriggered = true;
          albumOrbitElapsed = 0;
          albumDissolveInitialized = false;
          albumDissolveDone = false;
          avatar.triggerGesture('celebrate', 2.2);
          audioEngine.playBridgeRisingSound();
          memoryManager.unlockFromAlbumCompletion();

          const aniso = Math.min(qualitySettings.getPreset().anisotropy, maxAniso);
          SONGS_DATA.forEach((song) => {
            const orbitTex = TextureGenerator.getCachedAlbumTexture(song, aniso);
            const orbitMesh = new THREE.Mesh(
              new THREE.BoxGeometry(1.2, 1.2, 0.05),
              new THREE.MeshStandardMaterial({
                map: orbitTex,
                transparent: true,
                opacity: 1,
                roughness: 0.32,
                metalness: 0.14,
              })
            );
            orbitMesh.name = `orbit_album_${song.id}`;
            orbitRingGroup.add(orbitMesh);
          });
        }

        if (!isLevel2FirstPerson && !albumDissolveDone) {
          albumOrbitElapsed += simDelta;
          const pPos = playerPosRef.current;
          orbitRingGroup.visible = !memoryManager.isInsideDomeActive();
          orbitRingGroup.position.set(pPos.x, pPos.y + 1.65, pPos.z);

          const dissolveStart = 5.0;
          const dissolveDuration = 2.6;
          const dissolveT = THREE.MathUtils.clamp(
            (albumOrbitElapsed - dissolveStart) / dissolveDuration,
            0,
            1
          );

          SONGS_DATA.forEach((song, idx) => {
            const orbitMesh = orbitRingGroup.getObjectByName(`orbit_album_${song.id}`) as
              | THREE.Mesh
              | undefined;
            if (!orbitMesh) return;
            const angle = (idx / TOTAL_SONGS_COUNT) * Math.PI * 2 + albumOrbitElapsed * 0.72;
            const radius =
              4.2 + Math.sin(idx * 1.3 + albumOrbitElapsed * 0.8) * 0.35 + dissolveT * 1.4;
            const py =
              Math.sin(albumOrbitElapsed * 1.9 + idx * 0.9) * 0.42 +
              (idx % 2 === 0 ? 0.25 : -0.2);

            orbitMesh.position.set(Math.cos(angle) * radius, py, Math.sin(angle) * radius);
            orbitMesh.rotation.set(
              Math.sin(albumOrbitElapsed * 1.2 + idx) * 0.14,
              -angle + Math.PI * 0.5 + albumOrbitElapsed * 0.35,
              Math.cos(albumOrbitElapsed + idx) * 0.08
            );

            const scaleFade = Math.max(0.01, 1 - dissolveT * 0.92);
            orbitMesh.scale.setScalar(scaleFade);
            const mat = orbitMesh.material as THREE.MeshStandardMaterial;
            mat.opacity = 1 - dissolveT;
            orbitMesh.visible = dissolveT < 0.98;
          });

          if (dissolveT > 0) {
            if (!albumDissolveInitialized) {
              albumDissolveInitialized = true;
              dissolvePoints.visible = true;
              const pAttr = dissolveGeo.attributes.position.array as Float32Array;
              const cAttr = dissolveGeo.attributes.color.array as Float32Array;
              const tmpCol = new THREE.Color();

              for (let p = 0; p < dissolveCount; p++) {
                const songIdx = p % TOTAL_SONGS_COUNT;
                const song = SONGS_DATA[songIdx];
                const baseAngle =
                  (songIdx / TOTAL_SONGS_COUNT) * Math.PI * 2 + albumOrbitElapsed * 0.72;
                const baseR = 4.2 + Math.sin(songIdx * 1.3 + albumOrbitElapsed * 0.8) * 0.35;
                const cx = Math.cos(baseAngle) * baseR;
                const cy =
                  Math.sin(albumOrbitElapsed * 1.9 + songIdx * 0.9) * 0.42 +
                  (songIdx % 2 === 0 ? 0.25 : -0.2);
                const cz = Math.sin(baseAngle) * baseR;

                pAttr[p * 3] = cx + (Math.random() - 0.5) * 0.9;
                pAttr[p * 3 + 1] = cy + (Math.random() - 0.5) * 0.9;
                pAttr[p * 3 + 2] = cz + (Math.random() - 0.5) * 0.9;

                dissolveVel[p * 3] =
                  Math.cos(baseAngle) * (0.45 + Math.random() * 0.75) +
                  (Math.random() - 0.5) * 0.35;
                dissolveVel[p * 3 + 1] = 0.25 + Math.random() * 0.7;
                dissolveVel[p * 3 + 2] =
                  Math.sin(baseAngle) * (0.45 + Math.random() * 0.75) +
                  (Math.random() - 0.5) * 0.35;

                tmpCol.set(song.color || '#f1dfb4');
                cAttr[p * 3] = tmpCol.r;
                cAttr[p * 3 + 1] = tmpCol.g;
                cAttr[p * 3 + 2] = tmpCol.b;
              }
              dissolveGeo.attributes.position.needsUpdate = true;
              dissolveGeo.attributes.color.needsUpdate = true;
            }

            const pAttr = dissolveGeo.attributes.position.array as Float32Array;
            for (let p = 0; p < dissolveCount; p++) {
              pAttr[p * 3] += dissolveVel[p * 3] * simDelta;
              pAttr[p * 3 + 1] += dissolveVel[p * 3 + 1] * simDelta;
              pAttr[p * 3 + 2] += dissolveVel[p * 3 + 2] * simDelta;
            }
            dissolveGeo.attributes.position.needsUpdate = true;
            const fadeCurve =
              dissolveT < 0.28 ? dissolveT / 0.28 : 1 - (dissolveT - 0.28) / 0.72;
            dissolveMat.opacity = THREE.MathUtils.clamp(fadeCurve * 0.85, 0, 1);

            if (bloomPass) {
              bloomPass.strength = THREE.MathUtils.lerp(0.24, 0.18, dissolveT);
            }

            if (dissolveT >= 1) {
              albumDissolveDone = true;
              dissolvePoints.visible = false;
              orbitRingGroup.visible = false;
            }
          }
        } else {
          orbitRingGroup.visible = false;
        }

        completionNotifyTimer += simDelta;
        if (!completionOverlayShown && completionNotifyTimer >= 5.8 && stage === 'LEVEL1_GAMEPLAY') {
          completionOverlayShown = true;
          onAllCollectedRef.current();
        }
      }

      // Level 2 Dome Vista Shift (frame the real Level 1 Earth, Moon, Gas Giant & Aurora beyond the north window)
      if (mood.isInsideDome && !domeVistaApplied) {
        planets.earthGroup.position.set(-46, 26, -225);
        planets.moonGroup.position.set(4, 24, -182);
        planets.gasGiantGroup.position.set(58, 25, -206);
        planets.auroraGroup.position.set(-2, 34, -205);
        domeVistaApplied = true;
      } else if (!mood.isInsideDome && domeVistaApplied) {
        planets.earthGroup.position.copy(planets.earthBasePos);
        planets.moonGroup.position.copy(planets.moonBasePos);
        planets.gasGiantGroup.position.copy(planets.gasGiantBasePos);
        planets.auroraGroup.position.set(-2, 26, -78);
        domeVistaApplied = false;
      }

      // Atmospheric Grading: Level 2 Dome / Exterior vs Level 1 LightingArc baseline
      if (noActiveExp && (mood.isInsideDome || mood.isOnHavenExterior)) {
        const targetFogDensity = mood.isInsideDome ? 0.00085 : baseline.fogDensity * 0.72;
        fog.color.lerp(baseline.fogColor, 1 - Math.exp(-3 * delta));
        fog.density = THREE.MathUtils.damp(fog.density, targetFogDensity, 4, delta);

        const lightDamp = 4.5;
        ambientLight.intensity = THREE.MathUtils.damp(
          ambientLight.intensity,
          mood.isInsideDome ? 0.26 : baseline.ambientIntensity,
          lightDamp,
          delta
        );
        hemiLight.intensity = THREE.MathUtils.damp(
          hemiLight.intensity,
          mood.isInsideDome ? 0.18 : baseline.hemiIntensity,
          lightDamp,
          delta
        );
        sunLight.intensity = THREE.MathUtils.damp(
          sunLight.intensity,
          mood.isInsideDome ? 0.12 : baseline.sunIntensity,
          lightDamp,
          delta
        );
        cyanPointLight.intensity = THREE.MathUtils.damp(
          cyanPointLight.intensity,
          mood.isInsideDome ? 0.14 : baseline.cyanLightIntensity,
          lightDamp,
          delta
        );
        pinkPointLight.intensity = THREE.MathUtils.damp(
          pinkPointLight.intensity,
          mood.isInsideDome ? 0.14 : baseline.pinkLightIntensity,
          lightDamp,
          delta
        );

        const targetExposure = mood.isInsideDome
          ? THREE.MathUtils.lerp(0.96, 0.9, mood.spotlightAlpha)
          : 0.94;
        renderer.toneMappingExposure = THREE.MathUtils.damp(
          renderer.toneMappingExposure,
          targetExposure,
          5,
          delta
        );
        scene.environmentIntensity = THREE.MathUtils.damp(
          scene.environmentIntensity,
          mood.isInsideDome ? baseline.environmentIntensity * 0.65 : baseline.environmentIntensity,
          5,
          delta
        );
        if (bloomPass) {
          const targetStrength = mood.isInsideDome
            ? THREE.MathUtils.lerp(0.12, 0.09, mood.spotlightAlpha)
            : 0.16;
          const targetThreshold = mood.isInsideDome
            ? THREE.MathUtils.lerp(0.88, 0.92, mood.spotlightAlpha)
            : 0.85;
          const targetRadius = mood.isInsideDome ? 0.34 : 0.4;
          bloomPass.strength = THREE.MathUtils.damp(bloomPass.strength, targetStrength, 5, delta);
          bloomPass.threshold = THREE.MathUtils.damp(bloomPass.threshold, targetThreshold, 5, delta);
          bloomPass.radius = THREE.MathUtils.damp(bloomPass.radius, targetRadius, 5, delta);
        }
      } else if (noActiveExp && !mood.isInsideDome && !mood.isOnHavenExterior) {
        const isOrbitalDissolving =
          collected.length === TOTAL_SONGS_COUNT && albumDissolveInitialized && !albumDissolveDone;
        if (!isOrbitalDissolving) {
          const arcAlpha = 1 - Math.exp(-2.6 * delta);
          fog.color.lerp(baseline.fogColor, arcAlpha);
          fog.density = THREE.MathUtils.damp(fog.density, baseline.fogDensity, 2.6, delta);
          const wardrobeLift = wardrobe && isInL1Zone ? 1 : 0;
          ambientLight.color.lerp(baseline.ambientColor, arcAlpha);
          ambientLight.intensity = THREE.MathUtils.damp(
            ambientLight.intensity,
            baseline.ambientIntensity + wardrobeLift * 0.38,
            wardrobeLift ? 5.5 : 2.6,
            delta
          );
          hemiLight.color.lerp(baseline.hemiSkyColor, arcAlpha);
          hemiLight.groundColor.lerp(baseline.hemiGroundColor, arcAlpha);
          hemiLight.intensity = THREE.MathUtils.damp(
            hemiLight.intensity,
            baseline.hemiIntensity + wardrobeLift * 0.42,
            wardrobeLift ? 5.5 : 2.6,
            delta
          );
          sunLight.color.lerp(baseline.sunColor, arcAlpha);
          sunLight.intensity = THREE.MathUtils.damp(
            sunLight.intensity,
            baseline.sunIntensity + wardrobeLift * 0.25,
            wardrobeLift ? 5.5 : 2.6,
            delta
          );
          cyanPointLight.color.lerp(baseline.cyanLightColor, arcAlpha);
          cyanPointLight.intensity = THREE.MathUtils.damp(
            cyanPointLight.intensity,
            baseline.cyanLightIntensity,
            2.6,
            delta
          );
          pinkPointLight.color.lerp(baseline.pinkLightColor, arcAlpha);
          pinkPointLight.intensity = THREE.MathUtils.damp(
            pinkPointLight.intensity,
            baseline.pinkLightIntensity,
            2.6,
            delta
          );
          islandMat.emissive.lerp(baseline.islandEmissive, arcAlpha);
          islandMat.emissiveIntensity = THREE.MathUtils.damp(
            islandMat.emissiveIntensity,
            baseline.islandEmissiveIntensity,
            2.6,
            delta
          );
          pathMat.color.lerp(baseline.pathColor, arcAlpha);
          pathMat.emissive.lerp(baseline.pathEmissive, arcAlpha);

          scene.environmentIntensity = THREE.MathUtils.damp(
            scene.environmentIntensity,
            baseline.environmentIntensity + wardrobeLift * 0.22,
            wardrobeLift ? 5.5 : 3.2,
            delta
          );
          renderer.toneMappingExposure = THREE.MathUtils.damp(
            renderer.toneMappingExposure,
            baseline.exposure + wardrobeLift * 0.07,
            wardrobeLift ? 5.5 : 3.5,
            delta
          );
          if (bloomPass) {
            bloomPass.strength = THREE.MathUtils.damp(bloomPass.strength, 0.24, 4, delta);
            bloomPass.threshold = THREE.MathUtils.damp(bloomPass.threshold, 0.8, 4, delta);
            bloomPass.radius = THREE.MathUtils.damp(bloomPass.radius, 0.46, 4, delta);
          }
        }
      }

      // Render Frame
      if (customRenderPass) {
        customRenderPass();
      } else if (mainComposer && bloomActive) {
        mainComposer.render();
      } else {
        renderer.render(scene, camera);
      }

      // Optional dev-only ?perf metrics publication (~4 Hz)
      if (enablePerfMetricsRef.current && onPerfMetricsRef.current) {
        perfAccumMs += rawFrameMs;
        perfFrameCount++;
        if (perfAccumMs >= 260) {
          const avgMs = perfAccumMs / perfFrameCount;
          let activeLights = 0;
          scene.traverseVisible((obj) => {
            if (
              (obj as THREE.Light).isLight &&
              !(obj as THREE.AmbientLight).isAmbientLight &&
              !(obj as THREE.HemisphereLight).isHemisphereLight &&
              (obj as THREE.Light).intensity > 0.001
            ) {
              activeLights++;
            }
          });
          const perfWithMem = performance as Performance & {
            memory?: { usedJSHeapSize: number };
          };
          onPerfMetricsRef.current({
            fps: Math.round(1000 / Math.max(1, avgMs)),
            p95Ms: qualitySettings.getLastP95Ms() || avgMs,
            drawCalls: renderer.info.render.calls,
            triangles: renderer.info.render.triangles,
            geometries: renderer.info.memory.geometries,
            textures: renderer.info.memory.textures,
            activeLights,
            pixelRatio: renderer.getPixelRatio(),
            heapMb: perfWithMem.memory
              ? Math.round(perfWithMem.memory.usedJSHeapSize / (1024 * 1024))
              : null,
          });
          perfAccumMs = 0;
          perfFrameCount = 0;
        }
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      isDisposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      unsubscribeQuality();
      unsubscribeAvatar();
      unsubscribeAvatarLoad();
      retryAvatarLoadRef.current = null;
      domEl.removeEventListener('pointerdown', handlePointerDown);
      domEl.removeEventListener('wheel', handleWheel);
      domEl.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      domEl.removeEventListener('click', handlePointerClick);
      domEl.removeEventListener('webglcontextlost', handleContextLost);
      domEl.removeEventListener('webglcontextrestored', handleContextRestored);
      window.removeEventListener('keydown', handleWindowKeyDown);
      window.removeEventListener('keyup', handleWindowKeyUp);
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('pointerlockchange', handlePointerLockChange);
      window.removeEventListener('resize', handleResize);
      window.visualViewport?.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleOrientationResize);
      window.clearTimeout(resizeDelayA);
      window.clearTimeout(resizeDelayB);
      resizeObserver?.disconnect();
      if (memoryActionsRef) memoryActionsRef.current = null;
      memoryManager.dispose();
      experienceController.dispose(handles);
      celestialSystem.dispose();
      albums.dispose();
      avatar.dispose();
      footstepDust.dispose();
      rockField.dispose();
      terrain.dispose();
      planets.dispose();
      if (mainComposer) {
        mainComposer.dispose();
      }
      disposeObject3DTree(scene);
      starTexture.dispose();
      softGlowTex.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div className="absolute inset-0 w-full h-full overflow-hidden select-none touch-none bg-[#0b0a1f] cursor-grab active:cursor-grabbing">
      <div ref={containerRef} className="absolute inset-0 w-full h-full" />

      {avatarLoadState === 'loading' && !isContextLost && (gameStage === 'LEVEL1_GAMEPLAY' || isWardrobeOpen) && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5 rounded-full border border-[#eef0f6]/15 bg-[#0e1024]/88 px-4 py-1.5 text-[11px] tracking-[0.12em] uppercase text-[#eef0f6]/82 shadow-lg"
        >
          <span className="h-2 w-2 rounded-full bg-[#9ae4ff] animate-pulse" />
          <span>Loading explorer model…</span>
        </div>
      )}

      {avatarLoadState === 'error' && !isContextLost && (
        <div
          role="alert"
          className="absolute bottom-8 left-1/2 -translate-x-1/2 z-40 flex flex-col sm:flex-row items-center gap-3 rounded-xl border border-[#f2a65a]/35 bg-[#12142b]/95 px-5 py-3 text-xs text-[#eef0f6] shadow-2xl max-w-md cursor-default"
        >
          <div className="text-center sm:text-left">
            <div className="font-semibold tracking-[0.06em] uppercase text-[#f0d698]">
              Explorer model unavailable
            </div>
            <div className="text-[#eef0f6]/72 text-[11px] mt-0.5">
              {avatarLoadError || 'The 3D astronaut file could not be loaded.'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => retryAvatarLoadRef.current?.()}
            className="shrink-0 rounded-lg border border-[#9ae4ff]/45 bg-[#9ae4ff]/15 hover:bg-[#9ae4ff]/25 px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-[#eef0f6] transition-colors cursor-pointer"
          >
            Retry Model
          </button>
        </div>
      )}

      {isContextLost && (
        <div
          role="alert"
          className="absolute inset-0 z-50 flex items-center justify-center bg-[#0b0a1f]/90 px-6 cursor-default"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#eef0f6]/18 bg-[#12142b]/95 p-6 text-center shadow-2xl">
            <div className="text-xs font-semibold uppercase tracking-[0.16em] text-[#f0d698]">
              Graphics context paused
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#eef0f6]/75">
              Waiting for WebGL to restore automatically. If the scene does not resume, reload the view.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg border border-[#9ae4ff]/45 bg-[#9ae4ff]/15 hover:bg-[#9ae4ff]/25 px-4 py-2 text-[11px] font-medium uppercase tracking-[0.12em] text-[#eef0f6] transition-colors cursor-pointer"
            >
              Reload View
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
