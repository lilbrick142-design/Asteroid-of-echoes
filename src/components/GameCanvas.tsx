import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  ActiveExperienceState,
  CollectibleItem,
  GameStage,
  PlayerControls,
  SongItem,
} from '../types';
import { SONGS_DATA, TOTAL_SONGS_COUNT } from '../data/songs';
import { TextureGenerator } from './TextureGenerator';
import { audioEngine } from '../services/audioEngine';
import { songExperienceManager } from '../services/SongExperienceManager';
import { assetManager } from '../services/assetManager';
import { qualitySettings } from '../services/qualitySettings';
import { ExperienceSceneController } from '../experiences/ExperienceSceneController';
import { CelestialEnvironmentSystem } from '../experiences/CelestialEnvironmentSystem';
import { ExperienceSceneHandles, SceneBaselineState } from '../experiences/types';
import { createSoftGlowTexture, disposeObject3DTree } from '../experiences/utils/proceduralShapes';
import { VerdantHavenManager } from '../level2/VerdantHavenManager';
import { VerdantHavenUiSnapshot } from '../level2/types';

export interface VerdantCanvasActions {
  interact: () => void;
  secondaryInteract: () => void;
  setPourHeld: (held: boolean) => void;
  closeLetter: () => void;
  turnLetterPage: (dir: -1 | 1) => void;
  toggleJournal: () => void;
  turnJournalPage: (dir: -1 | 1) => void;
  guideToPathway: () => void;
  skipToLevel2: () => void;
}

interface GameCanvasProps {
  gameStage: GameStage;
  collectedIds: number[];
  activeExperience: ActiveExperienceState;
  isModalOpen: boolean;
  onCollectSong: (song: SongItem) => void;
  onAllCollectedSequenceDone: () => void;
  playerControls: PlayerControls;
  onVerdantSnapshot?: (snapshot: VerdantHavenUiSnapshot) => void;
  verdantActionsRef?: React.MutableRefObject<VerdantCanvasActions | null>;
}

// Pre-allocated math helpers for zero-GC 60FPS render loop
const _dummyMat = new THREE.Matrix4();
const _dummyPos = new THREE.Vector3();
const _dummyRot = new THREE.Euler();
const _dummyQuat = new THREE.Quaternion();
const _dummyScale = new THREE.Vector3();

const _camDesiredPos = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _camCurrentLook = new THREE.Vector3(0, 0.8, 0);
const _camFwd = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _offsetVec = new THREE.Vector3();
const _adjustedCamPos = new THREE.Vector3();

const _raycaster = new THREE.Raycaster();
const _mouseVec = new THREE.Vector2();

const COLLECTIBLE_POSITIONS: [number, number, number][] = [
  [0, 1.8, 11.5],      // 1. My Love Mine All Mine — Mitski
  [-10.5, 1.8, 6.2],   // 2. Lady — Avenoir
  [10.5, 1.8, 6.2],    // 3. Heather — Conan Gray
  [-12.8, 1.8, -5.2],  // 4. Best Part — Daniel Caesar
  [12.8, 1.8, -5.2],   // 5. Midnight Sun — Zara Larsson
  [-6.8, 1.8, -13.2],  // 6. Come Over and Love Me
  [6.8, 1.8, -13.2],   // 7. Beige — Yoke Lore
];

export const GameCanvas: React.FC<GameCanvasProps> = ({
  gameStage,
  collectedIds,
  activeExperience,
  isModalOpen,
  onCollectSong,
  onAllCollectedSequenceDone,
  playerControls,
  onVerdantSnapshot,
  verdantActionsRef,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  const gameStageRef = useRef<GameStage>(gameStage);
  const collectedIdsRef = useRef<number[]>(collectedIds);
  const activeExperienceRef = useRef<ActiveExperienceState>(activeExperience);
  const isModalOpenRef = useRef<boolean>(isModalOpen);
  const playerControlsRef = useRef<PlayerControls>(playerControls);
  const keysDownRef = useRef<Set<string>>(new Set());
  const onCollectSongRef = useRef(onCollectSong);
  const onAllCollectedRef = useRef(onAllCollectedSequenceDone);
  const onVerdantSnapshotRef = useRef(onVerdantSnapshot);
  onVerdantSnapshotRef.current = onVerdantSnapshot;

  useEffect(() => {
    gameStageRef.current = gameStage;
    if (gameStage !== 'LEVEL1_GAMEPLAY') {
      keysDownRef.current.clear();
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
    }
  }, [isModalOpen]);

  useEffect(() => {
    playerControlsRef.current = playerControls;
  }, [playerControls]);

  useEffect(() => {
    onCollectSongRef.current = onCollectSong;
  }, [onCollectSong]);

  useEffect(() => {
    onAllCollectedRef.current = onAllCollectedSequenceDone;
  }, [onAllCollectedSequenceDone]);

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
    const initialPreset = qualitySettings.getPreset();
    let isDisposed = false;

    // 1. Scene & Atmospheric Fog (dreamy luminous midnight-violet depth)
    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(0x110a2e, 0.0068);
    scene.fog = fog;

    // 2. Camera (near 0.06 so first-person EVA wrist cuffs & sleeves never near-clip)
    const camera = new THREE.PerspectiveCamera(
      50,
      window.innerWidth / window.innerHeight,
      0.06,
      1000
    );
    camera.position.set(0, 15, 45);
    scene.add(camera);

    // 3. Renderer + WebGL Context Recovery (bright dreamy ACES exposure)
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, initialPreset.maxPixelRatio)
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    renderer.shadowMap.enabled = !isSoftwareGl && initialPreset.enableShadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    const handleContextRestored = () => {
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    mountEl.innerHTML = '';
    mountEl.appendChild(renderer.domElement);

    // 4. Studio Reflection Environment (balanced metallic/crystalline sheen)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.42;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // 5. Three-Point + Hemisphere Dreamy Lighting Rig
    const ambientLight = new THREE.AmbientLight(0x3a2066, 0.54);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0x8ec6ee, 0x200e3b, 0.58);
    hemiLight.position.set(0, 50, 0);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xffe6b3, 1.32);
    sunLight.position.set(35, 55, 25);
    sunLight.castShadow = !isSoftwareGl && initialPreset.enableShadows;
    sunLight.shadow.mapSize.width = isSoftwareGl ? 1024 : 2048;
    sunLight.shadow.mapSize.height = isSoftwareGl ? 1024 : 2048;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 120;
    sunLight.shadow.camera.left = -28;
    sunLight.shadow.camera.right = 28;
    sunLight.shadow.camera.top = 28;
    sunLight.shadow.camera.bottom = -28;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    const cyanPointLight = new THREE.PointLight(0x4cc9f0, 1.45, 70);
    cyanPointLight.position.set(-18, 15, 12);
    scene.add(cyanPointLight);

    const pinkPointLight = new THREE.PointLight(0xf72585, 1.35, 70);
    pinkPointLight.position.set(18, 15, -12);
    scene.add(pinkPointLight);

    // 6. Starfield Skybox + Reusable Celestial Environment System
    const starTexture = TextureGenerator.createStarfieldTexture();
    const skyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(300, 32, 32),
      new THREE.MeshBasicMaterial({ map: starTexture, side: THREE.BackSide })
    );
    scene.add(skyMesh);

    const celestialSystem = new CelestialEnvironmentSystem(isSoftwareGl);
    celestialSystem.applyQualityPreset(initialPreset, isSoftwareGl);
    scene.add(celestialSystem.rootGroup);

    const softGlowTex = createSoftGlowTexture(128);
    softGlowTex.userData.sharedAsset = false;

    // 7. Distant Earth (Glowing Continents + Swirling Volumetric Cloud Shell + Atmospheric Rim) & Target Moon
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const earthTex = TextureGenerator.createEarthTexture();
    earthTex.anisotropy = Math.min(4, maxAniso);
    const earthMesh = new THREE.Mesh(
      new THREE.SphereGeometry(18, 40, 40),
      new THREE.MeshStandardMaterial({
        map: earthTex,
        roughness: 0.48,
        metalness: 0.10,
        emissive: 0x102247,
        emissiveIntensity: 0.42,
      })
    );
    earthMesh.position.set(-65, 28, -130);
    scene.add(earthMesh);

    const earthCloudUniforms = { uTime: { value: 0 } };
    const earthCloudMesh = new THREE.Mesh(
      new THREE.SphereGeometry(18.55, 36, 36),
      new THREE.ShaderMaterial({
        uniforms: earthCloudUniforms,
        vertexShader: `
          varying vec3 vDir;
          varying vec3 vNormal;
          varying vec3 vViewDir;
          void main() {
            vDir = normalize(position);
            vNormal = normalize(normalMatrix * normal);
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            vViewDir = normalize(-mvPos.xyz);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          varying vec3 vDir;
          varying vec3 vNormal;
          varying vec3 vViewDir;
          float hash(vec3 p) {
            p = fract(p * 0.3183099 + 0.1);
            p *= 17.0;
            return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
          }
          float noise(vec3 x) {
            vec3 i = floor(x);
            vec3 f = fract(x);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
                  mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
              mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                  mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
              f.z
            );
          }
          void main() {
            vec3 q = vDir * 4.2 + vec3(uTime * 0.04, 0.0, -uTime * 0.03);
            float n = noise(q) * 0.65 + noise(q * 2.2) * 0.35;
            float cloud = smoothstep(0.48, 0.78, n);
            float fresnel = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0), 1.8);
            vec3 col = mix(vec3(0.80, 0.92, 1.0), vec3(0.62, 0.84, 0.98), fresnel);
            gl_FragColor = vec4(col, cloud * 0.34 + fresnel * 0.18);
          }
        `,
        transparent: true,
        depthWrite: false,
      })
    );
    earthMesh.add(earthCloudMesh);

    const atmosphereMesh = new THREE.Mesh(
      new THREE.SphereGeometry(19.6, 36, 36),
      new THREE.ShaderMaterial({
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vViewDir;
          void main() {
            vNormal = normalize(normalMatrix * normal);
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            vViewDir = normalize(-mvPos.xyz);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: `
          varying vec3 vNormal;
          varying vec3 vViewDir;
          void main() {
            float rim = pow(clamp(0.78 + dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0), 2.2);
            gl_FragColor = vec4(0.38, 0.82, 0.98, rim * 0.65);
          }
        `,
        transparent: true,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    earthMesh.add(atmosphereMesh);

    const moonMat = new THREE.MeshStandardMaterial({
      color: 0xf7f3e4,
      emissive: 0x4d506b,
      emissiveIntensity: 0.34,
      roughness: 0.82,
    });
    const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(9.5, 40, 40), moonMat);
    moonMesh.position.set(95, 45, -170);
    scene.add(moonMesh);

    const moonHaloMesh = new THREE.Mesh(
      new THREE.SphereGeometry(10.5, 32, 32),
      new THREE.ShaderMaterial({
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vViewDir;
          void main() {
            vNormal = normalize(normalMatrix * normal);
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            vViewDir = normalize(-mvPos.xyz);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: `
          varying vec3 vNormal;
          varying vec3 vViewDir;
          void main() {
            float rim = pow(clamp(0.75 + dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0), 2.3);
            gl_FragColor = vec4(0.92, 0.88, 0.98, rim * 0.45);
          }
        `,
        transparent: true,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    moonMesh.add(moonHaloMesh);

    const moonCorona = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: softGlowTex,
        color: 0xfff2d6,
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    moonCorona.scale.setScalar(26);
    moonMesh.add(moonCorona);

    assetManager
      .loadPbrTextureSet('/assets/textures/moon_01', 'moon_01', 1, Math.min(4, maxAniso))
      .then((pbr) => {
        if (!pbr || isDisposed) return;
        moonMat.map = pbr.map;
        moonMat.normalMap = pbr.normalMap;
        moonMat.normalScale.set(0.85, 0.85);
        moonMat.roughnessMap = pbr.roughnessMap;
        moonMat.color.setHex(0xffffff);
        moonMat.needsUpdate = true;
      });

    // 7b. Ringed Lavender-Rose Gas Giant + Orbiting Moonlets
    const gasGiantGroup = new THREE.Group();
    gasGiantGroup.position.set(78, 22, -130);
    scene.add(gasGiantGroup);

    const ringGiantUniforms = { uTime: { value: 0 } };
    const gasGiantMesh = new THREE.Mesh(
      new THREE.SphereGeometry(11.5, 42, 42),
      new THREE.ShaderMaterial({
        uniforms: ringGiantUniforms,
        vertexShader: `
          varying vec3 vDir;
          varying vec3 vNormal;
          varying vec3 vViewDir;
          void main() {
            vDir = normalize(position);
            vNormal = normalize(normalMatrix * normal);
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            vViewDir = normalize(-mvPos.xyz);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          varying vec3 vDir;
          varying vec3 vNormal;
          varying vec3 vViewDir;
          void main() {
            float lat = vDir.y;
            float lon = atan(vDir.z, vDir.x);
            float swirl = sin(lat * 14.0 + sin(lon * 3.0 + uTime * 0.18) * 0.6) * 0.5 + 0.5;
            float fineBelt = sin(lat * 28.0 - cos(lon * 5.0 - uTime * 0.14) * 0.5) * 0.5 + 0.5;

            vec3 cLavender = vec3(0.62, 0.45, 0.94);
            vec3 cRose = vec3(0.98, 0.56, 0.80);
            vec3 cCreamGold = vec3(1.00, 0.86, 0.72);

            vec3 col = mix(cLavender, cRose, swirl);
            col = mix(col, cCreamGold, smoothstep(0.62, 0.96, fineBelt) * 0.65);

            float ndv = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
            float rim = pow(1.0 - ndv, 2.2);
            col += vec3(0.82, 0.66, 0.98) * rim * 0.48;
            gl_FragColor = vec4(col * (0.64 + ndv * 0.40), 1.0);
          }
        `,
      })
    );
    gasGiantGroup.add(gasGiantMesh);

    const gasGiantHalo = new THREE.Mesh(
      new THREE.SphereGeometry(12.3, 32, 32),
      new THREE.ShaderMaterial({
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vViewDir;
          void main() {
            vNormal = normalize(normalMatrix * normal);
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            vViewDir = normalize(-mvPos.xyz);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: `
          varying vec3 vNormal;
          varying vec3 vViewDir;
          void main() {
            float rim = pow(clamp(0.76 + dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0), 2.2);
            gl_FragColor = vec4(0.84, 0.56, 0.98, rim * 0.52);
          }
        `,
        transparent: true,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    gasGiantGroup.add(gasGiantHalo);

    const giantRingUniforms = { uTime: { value: 0 } };
    const giantRingGeo = new THREE.RingGeometry(15.5, 27.5, 72);
    giantRingGeo.rotateX(-Math.PI * 0.42);
    const giantRing = new THREE.Mesh(
      giantRingGeo,
      new THREE.ShaderMaterial({
        uniforms: giantRingUniforms,
        vertexShader: `
          varying vec3 vPos;
          void main() {
            vPos = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          varying vec3 vPos;
          void main() {
            float r = length(vPos);
            float t = clamp((r - 15.5) / 12.0, 0.0, 1.0);
            float edgeFade = smoothstep(0.0, 0.08, t) * smoothstep(1.0, 0.88, t);
            float cassini = 1.0 - smoothstep(0.0, 0.045, abs(t - 0.56)) * 0.78;
            float bands = 0.58 + 0.42 * sin(t * 42.0 + uTime * 0.3);
            float ang = atan(vPos.z, vPos.x);
            float shimmer = 0.85 + 0.15 * sin(ang * 4.0 - uTime * 0.6 + t * 8.0);

            vec3 c1 = vec3(0.96, 0.68, 0.88);
            vec3 c2 = vec3(0.52, 0.84, 0.98);
            vec3 c3 = vec3(0.98, 0.84, 0.64);
            vec3 col = mix(c1, c2, 0.5 + 0.5 * sin(t * 14.0));
            col = mix(col, c3, smoothstep(0.65, 0.95, bands) * 0.42);

            float alpha = edgeFade * cassini * bands * shimmer * 0.56;
            gl_FragColor = vec4(col * 0.98, alpha);
          }
        `,
        transparent: true,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    giantRing.rotation.z = 0.24;
    gasGiantGroup.add(giantRing);

    const moonletA = new THREE.Mesh(
      new THREE.SphereGeometry(0.65, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xffe5f4 })
    );
    const moonletB = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xa2f0ff })
    );
    gasGiantGroup.add(moonletA, moonletB);

    // 7c. Luminous Aqua-Gold Nebula Planet
    const aquaPlanetUniforms = { uTime: { value: 0 } };
    const aquaPlanetMesh = new THREE.Mesh(
      new THREE.SphereGeometry(7.5, 36, 36),
      new THREE.ShaderMaterial({
        uniforms: aquaPlanetUniforms,
        vertexShader: `
          varying vec3 vDir;
          varying vec3 vNormal;
          varying vec3 vViewDir;
          void main() {
            vDir = normalize(position);
            vNormal = normalize(normalMatrix * normal);
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            vViewDir = normalize(-mvPos.xyz);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          varying vec3 vDir;
          varying vec3 vNormal;
          varying vec3 vViewDir;
          void main() {
            float wave = sin(vDir.x * 5.0 + uTime * 0.35) * cos(vDir.y * 6.0 - uTime * 0.28) * sin(vDir.z * 5.0 + uTime * 0.2);
            float band = 0.5 + 0.5 * wave;
            vec3 cTeal = vec3(0.22, 0.80, 0.90);
            vec3 cGold = vec3(0.96, 0.80, 0.44);
            vec3 cViolet = vec3(0.54, 0.34, 0.88);
            vec3 col = mix(cViolet, cTeal, smoothstep(0.2, 0.8, band));
            col = mix(col, cGold, pow(band, 3.0) * 0.65);
            float ndv = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
            float rim = pow(1.0 - ndv, 2.0);
            col += vec3(0.50, 0.92, 0.98) * rim * 0.56;
            gl_FragColor = vec4(col * 0.92, 1.0);
          }
        `,
      })
    );
    aquaPlanetMesh.position.set(-94, 40, -96);
    scene.add(aquaPlanetMesh);

    const aquaPlanetCorona = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: softGlowTex,
        color: 0x64e0ff,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    aquaPlanetCorona.scale.setScalar(22);
    aquaPlanetMesh.add(aquaPlanetCorona);

    // 7d. Shimmering Celestial Aurora Borealis Ribbon Across Sky Dome
    const auroraUniforms = { uTime: { value: 0 } };
    const auroraGeo = new THREE.CylinderGeometry(132, 136, 36, 64, 12, true, 0.35, Math.PI * 1.15);
    const auroraMesh = new THREE.Mesh(
      auroraGeo,
      new THREE.ShaderMaterial({
        uniforms: auroraUniforms,
        vertexShader: `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec3 pos = position;
            float wave = sin(uv.x * 12.0 + uTime * 0.45) * 4.5 + cos(uv.x * 7.0 - uTime * 0.3) * 3.0;
            pos.x += wave;
            pos.z += cos(uv.x * 9.0 + uTime * 0.35) * 4.0;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            float endFade = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
            float vFade = smoothstep(0.0, 0.32, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
            float curtain = 0.5 + 0.5 * sin(vUv.x * 38.0 + sin(vUv.x * 9.0 + uTime * 0.5) * 2.5 + uTime * 0.7);
            float shimmer = 0.6 + 0.4 * cos(vUv.x * 22.0 - uTime * 0.55);

            vec3 cAqua = vec3(0.30, 0.90, 0.94);
            vec3 cViolet = vec3(0.62, 0.40, 0.96);
            vec3 cRose = vec3(0.96, 0.38, 0.74);
            vec3 col = mix(cAqua, cViolet, vUv.y);
            col = mix(col, cRose, smoothstep(0.55, 0.95, vUv.y) * 0.72);

            float alpha = endFade * vFade * pow(curtain, 1.6) * shimmer * 0.25;
            gl_FragColor = vec4(col * 1.05, alpha);
          }
        `,
        transparent: true,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    auroraMesh.position.set(0, 44, -22);
    auroraMesh.rotation.set(-0.22, Math.PI * 0.85, 0.08);
    scene.add(auroraMesh);

    // 8. Space Shuttle (Intro sequence)
    const shuttleGroup = new THREE.Group();
    const shuttleBodyGeo = new THREE.ConeGeometry(1.2, 5, 8);
    shuttleBodyGeo.rotateX(Math.PI / 2);
    shuttleGroup.add(
      new THREE.Mesh(
        shuttleBodyGeo,
        new THREE.MeshStandardMaterial({ color: 0xf8f9fa, roughness: 0.3, metalness: 0.6 })
      )
    );

    const visorGeo = new THREE.SphereGeometry(0.7, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    visorGeo.rotateX(Math.PI / 2);
    const visor = new THREE.Mesh(
      visorGeo,
      new THREE.MeshStandardMaterial({ color: 0x00b4d8, roughness: 0.1, metalness: 0.9 })
    );
    visor.position.set(0, 0.4, 0.8);
    shuttleGroup.add(visor);

    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.lineTo(2.5, -1.5);
    wingShape.lineTo(0, -2.5);
    wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.15, bevelEnabled: false });
    const wingMat = new THREE.MeshStandardMaterial({ color: 0x212529, roughness: 0.5 });

    const leftWing = new THREE.Mesh(wingGeo, wingMat);
    leftWing.rotation.x = Math.PI / 2;
    leftWing.position.set(0, 0, 0.5);
    shuttleGroup.add(leftWing);

    const rightWing = new THREE.Mesh(wingGeo, wingMat);
    rightWing.rotation.x = Math.PI / 2;
    rightWing.scale.set(-1, 1, 1);
    rightWing.position.set(0, 0, 0.5);
    shuttleGroup.add(rightWing);

    const thrusterGeo = new THREE.CylinderGeometry(0.4, 0.1, 1.2, 16);
    thrusterGeo.rotateX(Math.PI / 2);
    const thruster = new THREE.Mesh(
      thrusterGeo,
      new THREE.MeshBasicMaterial({ color: 0x48cae4, transparent: true, opacity: 0.85 })
    );
    thruster.position.set(0, 0, -2.8);
    shuttleGroup.add(thruster);
    shuttleGroup.position.set(0, 8, 12);
    scene.add(shuttleGroup);

    // 9. Main Asteroid Island Terrain (CC0 dark_rock_02 PBR + Glowing Mineral Fissures)
    const islandGeo = new THREE.CylinderGeometry(22, 17, 5.5, 42, 6);
    const posAttr = islandGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      const vz = posAttr.getZ(i);
      const noise =
        Math.sin(vx * 0.35) * Math.cos(vz * 0.35) * 1.15 +
        Math.cos(vx * 0.18 + vz * 0.22) * 0.32;
      posAttr.setY(i, vy + noise);
    }
    islandGeo.computeVertexNormals();

    const rockTexture = TextureGenerator.createAsteroidRockTexture();
    rockTexture.anisotropy = Math.min(4, maxAniso);
    const islandMat = new THREE.MeshStandardMaterial({
      color: 0x543f7d,
      emissive: 0x160c2b,
      emissiveIntensity: 0.22,
      roughness: 0.80,
      metalness: 0.16,
      map: rockTexture,
      flatShading: true,
    });
    const islandMesh = new THREE.Mesh(islandGeo, islandMat);
    islandMesh.position.set(0, -2.75, 0);
    islandMesh.receiveShadow = true;
    scene.add(islandMesh);

    assetManager
      .loadPbrTextureSet('/assets/textures/dark_rock_02', 'dark_rock_02', 3, Math.min(4, maxAniso))
      .then((pbr) => {
        if (!pbr || isDisposed) return;
        islandMat.map = pbr.map;
        islandMat.normalMap = pbr.normalMap;
        islandMat.normalScale.set(0.75, 0.75);
        islandMat.roughnessMap = pbr.roughnessMap;
        islandMat.flatShading = false;
        islandMat.needsUpdate = true;
      });

    const pathGeo = new THREE.RingGeometry(7.5, 18.2, 48);
    pathGeo.rotateX(-Math.PI / 2);
    const pathMat = new THREE.MeshStandardMaterial({
      color: 0x761fb5,
      emissive: 0xc22f84,
      emissiveIntensity: 0.28,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const pathMesh = new THREE.Mesh(pathGeo, pathMat);
    pathMesh.position.set(0, 0.05, 0);
    pathMesh.receiveShadow = true;
    scene.add(pathMesh);

    // Glowing mineral vein fissures etched across the outer asteroid rim
    const fissureGroup = new THREE.Group();
    const fissureMat = new THREE.MeshBasicMaterial({
      color: 0x56cfe1,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let f = 0; f < 6; f++) {
      const fGeo = new THREE.RingGeometry(15.2 + (f % 2) * 1.6, 15.46 + (f % 2) * 1.6, 12, 1, 0, Math.PI * 0.28);
      fGeo.rotateX(-Math.PI / 2);
      const fissure = new THREE.Mesh(fGeo, fissureMat);
      fissure.position.y = 0.08;
      fissure.rotation.y = (f / 6) * Math.PI * 2 + 0.3;
      fissureGroup.add(fissure);
    }
    scene.add(fissureGroup);

    // 10. Instanced Multi-Prism Bioluminescent Crystal Clusters
    const shardA = new THREE.ConeGeometry(0.32, 2.2, 5);
    shardA.translate(0, 1.1, 0);
    const shardB = new THREE.ConeGeometry(0.22, 1.5, 5);
    shardB.rotateZ(0.28);
    shardB.translate(0.26, 0.72, 0.14);
    const shardC = new THREE.ConeGeometry(0.19, 1.25, 5);
    shardC.rotateX(-0.26);
    shardC.translate(-0.24, 0.6, -0.16);
    const crystalClusterGeo = mergeGeometries([shardA, shardB, shardC]) ?? new THREE.ConeGeometry(0.38, 2.2, 5);
    shardA.dispose();
    shardB.dispose();
    shardC.dispose();

    const crystalCount = 22;
    const crystalInstanced = new THREE.InstancedMesh(
      crystalClusterGeo,
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        emissive: 0xffffff,
        emissiveIntensity: 0.48,
        roughness: 0.16,
        metalness: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.1,
        ior: 1.65,
        flatShading: true,
      }),
      crystalCount
    );
    const cyanColor = new THREE.Color(0x4cc9f0);
    const pinkColor = new THREE.Color(0xf72585);
    for (let i = 0; i < crystalCount; i++) {
      const angle = (i / crystalCount) * Math.PI * 2 + Math.random() * 0.15;
      const radius = 14.2 + Math.random() * 5.6;
      _dummyPos.set(Math.cos(angle) * radius, 0.05, Math.sin(angle) * radius);
      _dummyRot.set((Math.random() - 0.5) * 0.25, Math.random() * Math.PI, (Math.random() - 0.5) * 0.25);
      _dummyScale.set(0.95 + Math.random() * 0.35, 0.8 + Math.random() * 0.55, 0.95 + Math.random() * 0.35);
      _dummyMat.compose(_dummyPos, _dummyQuat.setFromEuler(_dummyRot), _dummyScale);
      crystalInstanced.setMatrixAt(i, _dummyMat);
      crystalInstanced.setColorAt(i, i % 2 === 0 ? cyanColor : pinkColor);
    }
    crystalInstanced.instanceMatrix.needsUpdate = true;
    if (crystalInstanced.instanceColor) crystalInstanced.instanceColor.needsUpdate = true;
    crystalInstanced.computeBoundingSphere();
    scene.add(crystalInstanced);

    // Perimeter CC0 boulders (moon_rock_03) & cosmic moss tufts (shrub_sorrel_01)
    const perimeterPropsGroup = new THREE.Group();
    scene.add(perimeterPropsGroup);
    Promise.all([
      assetManager.loadModelClone('/assets/models/moon_rock_03/moon_rock_03_1k.gltf', 2.4),
      assetManager.loadModelClone('/assets/models/shrub_sorrel_01/shrub_sorrel_01_1k.gltf', 1.15),
    ]).then(([rockTemplate, mossTemplate]) => {
      if (isDisposed) return;
      if (rockTemplate) {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + 0.32;
          const r = 18.6 + (i % 2) * 1.4;
          const b = rockTemplate.clone(true);
          b.userData.sharedAsset = true;
          b.position.set(Math.cos(a) * r, -0.35, Math.sin(a) * r);
          b.rotation.y = a * 2.1;
          b.scale.setScalar(0.68 + (i % 3) * 0.28);
          perimeterPropsGroup.add(b);
        }
      }
      if (mossTemplate) {
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2 + 0.14;
          const r = 15.8 + (i % 3) * 1.4;
          const m = mossTemplate.clone(true);
          m.userData.sharedAsset = true;
          m.position.set(Math.cos(a) * r, -0.1, Math.sin(a) * r);
          m.rotation.y = a * 1.7;
          m.scale.setScalar(0.75 + (i % 2) * 0.35);
          perimeterPropsGroup.add(m);
        }
      }
    });

    // 11. Instanced Floating Asteroid Rocks (upgraded asynchronously to CC0 moon_rock_02 geometry)
    const rockCount = 38;
    const rockInstanced = new THREE.InstancedMesh<THREE.BufferGeometry, THREE.Material>(
      new THREE.DodecahedronGeometry(1.2, 1),
      new THREE.MeshStandardMaterial({
        color: 0x5c4d7d,
        roughness: 0.85,
        metalness: 0.18,
        flatShading: true,
      }),
      rockCount
    );
    rockInstanced.frustumCulled = false;
    const rockTransforms: {
      pos: THREE.Vector3;
      rotSpeed: THREE.Vector3;
      floatFreq: number;
      scale: number;
    }[] = [];
    for (let i = 0; i < rockCount; i++) {
      const baseAngle = (i / rockCount) * Math.PI * 2;
      const dist = 23.0 + Math.random() * 12;
      const pos = new THREE.Vector3(
        Math.cos(baseAngle) * dist,
        (Math.random() - 0.5) * 8 + 2.0,
        Math.sin(baseAngle) * dist
      );
      rockTransforms.push({
        pos,
        rotSpeed: new THREE.Vector3(
          (Math.random() - 0.5) * 0.5,
          (Math.random() - 0.5) * 0.7,
          (Math.random() - 0.5) * 0.5
        ),
        floatFreq: 0.8 + Math.random() * 1.5,
        scale: 0.8 + Math.random() * 1.4,
      });
    }
    scene.add(rockInstanced);

    assetManager
      .loadFirstMeshData('/assets/models/moon_rock_02/moon_rock_02_1k.gltf', 2.4)
      .then((meshData) => {
        if (!meshData || isDisposed) return;
        rockInstanced.geometry.dispose();
        meshData.geometry.center();
        rockInstanced.geometry = meshData.geometry;
        rockInstanced.material = meshData.material;
      });

    // 12. Luminous Twinkling Stardust Particles + Outer Orbital Halo Ring
    const particleCount = 520;
    const stardustGeo = new THREE.BufferGeometry();
    const stardustPositions = new Float32Array(particleCount * 3);
    const stardustColors = new Float32Array(particleCount * 3);
    const stardustInitialY = new Float32Array(particleCount);
    const stardustSpeeds = new Float32Array(particleCount);
    const paletteColors = [
      new THREE.Color(0x56cfe1),
      new THREE.Color(0xff4d9e),
      new THREE.Color(0xffe169),
      new THREE.Color(0xc77dff),
    ];
    for (let i = 0; i < particleCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.random() * 34.0;
      const y = Math.random() * 14.0 + 0.4;
      stardustPositions[i * 3] = Math.cos(angle) * radius;
      stardustPositions[i * 3 + 1] = y;
      stardustPositions[i * 3 + 2] = Math.sin(angle) * radius;
      stardustInitialY[i] = y;
      stardustSpeeds[i] = 1.0 + Math.random() * 2.2;
      const pc = paletteColors[i % paletteColors.length];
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
        size: 0.48,
        vertexColors: true,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    scene.add(stardustPoints);

    const haloRingCount = 280;
    const haloRingPos = new Float32Array(haloRingCount * 3);
    const haloRingCol = new Float32Array(haloRingCount * 3);
    for (let i = 0; i < haloRingCount; i++) {
      const a = (i / haloRingCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.1;
      const r = 20.6 + (Math.random() - 0.5) * 2.2;
      haloRingPos[i * 3] = Math.cos(a) * r;
      haloRingPos[i * 3 + 1] = 0.35 + (Math.random() - 0.5) * 1.4;
      haloRingPos[i * 3 + 2] = Math.sin(a) * r;
      const hc = paletteColors[(i + 1) % paletteColors.length];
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
        size: 0.42,
        vertexColors: true,
        transparent: true,
        opacity: 0.56,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    scene.add(orbitalHaloPoints);

    // 13. Astronaut Player Model (Composite multi-part group)
    const playerGroup = new THREE.Group();
    const suitMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.45, 0.7, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xf8f9fa, roughness: 0.35, metalness: 0.1 })
    );
    suitMesh.position.y = 0.8;
    suitMesh.castShadow = !isSoftwareGl;
    playerGroup.add(suitMesh);

    const helmetMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xffb703, metalness: 0.95, roughness: 0.05 })
    );
    helmetMesh.position.set(0, 1.15, 0.15);
    playerGroup.add(helmetMesh);

    const backpack = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.6, 0.35),
      new THREE.MeshStandardMaterial({ color: 0x3d405b, roughness: 0.5 })
    );
    backpack.position.set(0, 0.85, -0.38);
    playerGroup.add(backpack);

    const containerCoreMat = new THREE.MeshStandardMaterial({
      color: 0x4cc9f0,
      emissive: 0x4cc9f0,
      emissiveIntensity: 0.9,
      roughness: 0.1,
    });
    const containerCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), containerCoreMat);
    containerCore.position.set(0, 0.85, -0.58);
    playerGroup.add(containerCore);

    const asteroid1Walkables: THREE.Object3D[] = [islandMesh, pathMesh];
    islandMesh.updateMatrixWorld(true);
    pathMesh.updateMatrixWorld(true);
    const _a1RayOrigin = new THREE.Vector3();
    const _a1RayDown = new THREE.Vector3(0, -1, 0);
    const sampleAsteroid1GroundY = (x: number, z: number): number => {
      _a1RayOrigin.set(x, 20, z);
      _raycaster.set(_a1RayOrigin, _a1RayDown);
      const hits = _raycaster.intersectObjects(asteroid1Walkables, false);
      return hits.length > 0 ? hits[0].point.y - 0.01 : 0.05;
    };

    const playerPosRef = {
      current: new THREE.Vector3(0, sampleAsteroid1GroundY(0, 0), 0),
    };
    const playerVel = new THREE.Vector3();
    let playerTargetPos: THREE.Vector3 | null = null;
    let playerAngle = 0;
    playerGroup.rotation.order = 'YXZ';
    playerGroup.position.copy(playerPosRef.current);
    scene.add(playerGroup);

    // 14. Seven Album Collectibles
    const collectiblesGroup = new THREE.Group();
    const collectiblesData: CollectibleItem[] = [];

    SONGS_DATA.forEach((song, idx) => {
      const pos = COLLECTIBLE_POSITIONS[idx];
      collectiblesData.push({
        id: song.id,
        song,
        position: pos,
        isCollected: false,
        collectingAnimationProgress: 0,
      });

      const albumGroup = new THREE.Group();
      albumGroup.name = `collectible_${song.id}`;
      albumGroup.position.set(pos[0], pos[1], pos[2]);

      const albumTex = TextureGenerator.createAlbumTexture(song, maxAniso);
      const albumMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.65, 1.65, 0.08),
        new THREE.MeshStandardMaterial({ map: albumTex, roughness: 0.28, metalness: 0.2 })
      );
      albumMesh.castShadow = !isSoftwareGl;
      albumGroup.add(albumMesh);

      const glowMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(2.4, 2.4),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(song.color),
          transparent: true,
          opacity: 0.36,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      glowMesh.position.z = -0.05;
      albumGroup.add(glowMesh);

      const beamMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.65, 9, 16, 1, true),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(song.color),
          transparent: true,
          opacity: 0.2,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      beamMesh.position.y = 4.5;
      albumGroup.add(beamMesh);

      const pLight = new THREE.PointLight(song.color, 1.35, 7);
      pLight.position.y = -0.5;
      albumGroup.add(pLight);

      collectiblesGroup.add(albumGroup);
    });
    scene.add(collectiblesGroup);

    // 15. Orbit Ring (collected albums) & Dissolution Particles + Level 2 Manager
    const orbitRingGroup = new THREE.Group();
    scene.add(orbitRingGroup);

    const dissolveCount = 280;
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

    const verdantManager = new VerdantHavenManager(
      scene,
      camera,
      isSoftwareGl,
      maxAniso,
      (snap) => {
        onVerdantSnapshotRef.current?.(snap);
      }
    );

    let completionTriggered = false;
    let completionOverlayShown = false;
    let albumOrbitElapsed = 0;
    let albumDissolveInitialized = false;
    let albumDissolveDone = false;

    if (verdantActionsRef) {
      verdantActionsRef.current = {
        interact: () => verdantManager.handleInteract(playerPosRef.current),
        secondaryInteract: () => verdantManager.handleSecondaryInteract(),
        setPourHeld: (held: boolean) => verdantManager.setPourHeld(held),
        closeLetter: () => verdantManager.closeLetter(),
        turnLetterPage: (dir: -1 | 1) => verdantManager.turnLetterPage(dir),
        toggleJournal: () => verdantManager.toggleJournal(),
        turnJournalPage: (dir: -1 | 1) => verdantManager.turnJournalPage(dir),
        guideToPathway: () =>
          verdantManager.guideToPathwayStart(playerPosRef.current, asteroid1Walkables),
        skipToLevel2: () => {
          completionTriggered = true;
          completionOverlayShown = true;
          playerTargetPos = null;
          playerVel.set(0, 0, 0);
          keysDownRef.current.clear();
          exploreYaw = 0;
          explorePitch = 0;
          inspectYaw = 0;
          inspectPitch = 0;
          playerAngle = Math.PI;
          verdantManager.skipToVerdantHaven(playerPosRef.current);
          playerGroup.visible = true;
          playerGroup.position.copy(playerPosRef.current);
          playerGroup.rotation.set(0, playerAngle, 0);
          camera.position.set(10, playerPosRef.current.y + 13.5, playerPosRef.current.z + 15);
          _camCurrentLook.set(0, playerPosRef.current.y + 1.2, playerPosRef.current.z - 8);
          camera.lookAt(_camCurrentLook);
        },
      };
    }

    // 16. Baseline Snapshot & ExperienceSceneController Setup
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
      skyColor: new THREE.Color(0x110a2e),
      exposure: renderer.toneMappingExposure,
      environmentIntensity: scene.environmentIntensity,
    };

    let customRenderPass: (() => void) | null = null;
    const experienceController = new ExperienceSceneController();

    // 16b. Dreamy Cinema Selective Bloom Post-Processing Pipeline
    let mainComposer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let bloomActive = !isSoftwareGl && initialPreset.enableBloom;

    if (!isSoftwareGl) {
      mainComposer = new EffectComposer(renderer);
      mainComposer.setPixelRatio(Math.min(window.devicePixelRatio, initialPreset.maxPixelRatio));
      mainComposer.setSize(window.innerWidth, window.innerHeight);
      mainComposer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        0.28,
        0.48,
        0.78
      );
      bloomPass.enabled = bloomActive;
      mainComposer.addPass(bloomPass);
      mainComposer.addPass(new OutputPass());
    }

    const unsubscribeQuality = qualitySettings.subscribe((preset) => {
      const targetPr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, preset.maxPixelRatio);
      renderer.setPixelRatio(targetPr);
      renderer.shadowMap.enabled = !isSoftwareGl && preset.enableShadows;
      sunLight.castShadow = !isSoftwareGl && preset.enableShadows;
      celestialSystem.applyQualityPreset(preset, isSoftwareGl);
      bloomActive = !isSoftwareGl && preset.enableBloom;
      if (mainComposer && bloomPass) {
        mainComposer.setPixelRatio(targetPr);
        bloomPass.enabled = bloomActive;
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

    // 17. Pointer Drag Camera Orbit + Click Interaction + Non-Sticking Keyboard Input
    let exploreYaw = 0;
    let explorePitch = 0;
    let inspectYaw = 0;
    let inspectPitch = 0;
    let isPointerDown = false;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let dragAccumDist = 0;
    let lastClickDragDist = 0;

    const clearHeldMovementKeys = () => {
      keysDownRef.current.clear();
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

    const handlePointerDown = (e: PointerEvent) => {
      if (isModalOpenRef.current) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      isPointerDown = true;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      dragAccumDist = 0;

      if (
        gameStageRef.current === 'LEVEL1_GAMEPLAY' &&
        verdantManager.isFirstPersonMode()
      ) {
        if (verdantManager.canPourWaterNow()) {
          verdantManager.setPourHeld(true);
        } else if (
          !verdantManager.isReadingInputCaptured() &&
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
      if (isModalOpenRef.current) return;
      const stage = gameStageRef.current;

      // Pointer Lock first-person mouse look inside greenhouse
      if (
        stage === 'LEVEL1_GAMEPLAY' &&
        verdantManager.isFirstPersonMode() &&
        document.pointerLockElement === domEl
      ) {
        verdantManager.addFirstPersonLook(e.movementX, e.movementY);
        return;
      }

      if (!isPointerDown) return;
      if (stage !== 'LEVEL1_GAMEPLAY' && stage !== 'LEVEL1_BRIEF') return;

      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      dragAccumDist += Math.hypot(dx, dy);

      if (stage === 'LEVEL1_GAMEPLAY' && verdantManager.isFirstPersonMode()) {
        verdantManager.addFirstPersonLook(dx, dy);
        return;
      }

      if (dragAccumDist > 4) {
        const hasCamOverride = Boolean(
          activeExperienceRef.current.selectedMemory ||
            experienceController.getCameraOverride(handles)
        );
        if (hasCamOverride) {
          inspectYaw = THREE.MathUtils.clamp(inspectYaw - dx * 0.0045, -0.78, 0.78);
          inspectPitch = THREE.MathUtils.clamp(inspectPitch + dy * 0.0035, -0.32, 0.42);
        } else {
          exploreYaw -= dx * 0.0055;
          explorePitch = THREE.MathUtils.clamp(explorePitch + dy * 0.0045, -0.22, 0.55);
        }
      }
    };

    const handlePointerUp = () => {
      if (isPointerDown) {
        lastClickDragDist = dragAccumDist;
      }
      isPointerDown = false;
      verdantManager.setPourHeld(false);
    };

    const handlePointerLockChange = () => {
      verdantManager.setPointerLocked(document.pointerLockElement === domEl);
    };

    const handlePointerClick = (event: MouseEvent) => {
      if (isModalOpenRef.current) return;
      if (gameStageRef.current !== 'LEVEL1_GAMEPLAY') return;
      if (verdantManager.isFirstPersonMode() || verdantManager.isAirlockTransitioning()) {
        return;
      }
      if (lastClickDragDist > 6) {
        lastClickDragDist = 0;
        return;
      }
      lastClickDragDist = 0;

      _mouseVec.x = (event.clientX / window.innerWidth) * 2 - 1;
      _mouseVec.y = -(event.clientY / window.innerHeight) * 2 + 1;
      _raycaster.setFromCamera(_mouseVec, camera);

      // Give active 3D experience first click priority (e.g. clicking memory frames or exiting close-up)
      if (experienceController.handlePointerClick(_raycaster, handles)) {
        return;
      }

      // If inspecting a close-up or watching a spectacle camera, ignore ground walk clicks
      if (
        activeExperienceRef.current.selectedMemory ||
        experienceController.getCameraOverride(handles)
      ) {
        return;
      }

      const walkTargets: THREE.Object3D[] = [islandMesh, pathMesh, ...verdantManager.getWalkableMeshes()];
      const intersects = _raycaster.intersectObjects(walkTargets, false);
      if (intersects.length > 0) {
        const pt = intersects[0].point;
        playerTargetPos = new THREE.Vector3(pt.x, pt.y, pt.z);
      }
    };

    const handleWindowKeyDown = (e: KeyboardEvent) => {
      if (isModalOpenRef.current || gameStageRef.current !== 'LEVEL1_GAMEPLAY') return;

      const lower = e.key.toLowerCase();

      // Letter / Botanical Journal page navigation intercepts A/D/Left/Right cleanly
      if (!e.repeat && verdantManager.isReadingInputCaptured()) {
        if (lower === 'a' || e.key === 'ArrowLeft') {
          e.preventDefault();
          if (verdantManager.isLetterSequenceActive()) {
            verdantManager.turnLetterPage(-1);
          } else {
            verdantManager.turnJournalPage(-1);
          }
          return;
        }
        if (lower === 'd' || e.key === 'ArrowRight') {
          e.preventDefault();
          if (verdantManager.isLetterSequenceActive()) {
            verdantManager.turnLetterPage(1);
          } else {
            verdantManager.turnJournalPage(1);
          }
          return;
        }
      }

      const moveKey = normalizeMoveKey(e);
      if (moveKey) {
        if (e.key.startsWith('Arrow')) e.preventDefault();
        keysDownRef.current.add(moveKey);
        return;
      }

      if (lower === 'j' && !e.repeat) {
        verdantManager.toggleJournal();
      } else if (lower === 'f' && !e.repeat) {
        verdantManager.handleSecondaryInteract();
      } else if (lower === 'e') {
        if (experienceController.handleInteract(handles)) return;
        if (verdantManager.canPourWaterNow()) {
          verdantManager.setPourHeld(true);
          if (!e.repeat) {
            verdantManager.handleInteract(playerPosRef.current);
          }
        } else if (!e.repeat) {
          verdantManager.handleInteract(playerPosRef.current);
        }
      } else if (e.key === 'Escape') {
        if (activeExperienceRef.current.selectedMemory) {
          songExperienceManager.setSelectedMemory(null);
        } else {
          verdantManager.handleEscape();
        }
      }
    };

    const handleWindowKeyUp = (e: KeyboardEvent) => {
      const moveKey = normalizeMoveKey(e);
      if (moveKey) {
        keysDownRef.current.delete(moveKey);
      }
      if (e.key.toLowerCase() === 'e') {
        verdantManager.setPourHeld(false);
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        clearHeldMovementKeys();
        isPointerDown = false;
        verdantManager.setPourHeld(false);
      }
    };

    const handleWindowBlur = () => {
      clearHeldMovementKeys();
      isPointerDown = false;
      verdantManager.setPourHeld(false);
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', handlePointerDown);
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
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (mainComposer) {
        mainComposer.setSize(w, h);
      }
    };
    window.addEventListener('resize', handleResize);

    // 18. Main Loop State
    let frameId = 0;
    const clock = new THREE.Clock();
    let transitionProgress = 0;
    let completionNotifyTimer = 0;
    let lastCollectedLen = collectedIdsRef.current.length;
    let prevExpSongId: number | null = null;
    let prevSelectedMemId: string | null = null;

    const resetLevelObjects = () => {
      completionTriggered = false;
      completionOverlayShown = false;
      completionNotifyTimer = 0;
      albumOrbitElapsed = 0;
      albumDissolveInitialized = false;
      albumDissolveDone = false;
      dissolvePoints.visible = false;
      dissolveMat.opacity = 0;
      if (bloomPass) {
        bloomPass.strength = 0.28;
        bloomPass.radius = 0.48;
        bloomPass.threshold = 0.78;
      }
      renderer.toneMappingExposure = 0.98;
      verdantManager.resetToLocked();
      playerGroup.visible = true;
      playerPosRef.current.set(0, sampleAsteroid1GroundY(0, 0), 0);
      playerVel.set(0, 0, 0);
      playerTargetPos = null;
      playerAngle = 0;
      exploreYaw = 0;
      explorePitch = 0;
      inspectYaw = 0;
      inspectPitch = 0;
      keysDownRef.current.clear();
      playerGroup.position.copy(playerPosRef.current);
      playerGroup.rotation.set(0, 0, 0);

      for (let i = orbitRingGroup.children.length - 1; i >= 0; i--) {
        const child = orbitRingGroup.children[i];
        if (child === dissolvePoints) continue;
        orbitRingGroup.remove(child);
        disposeObject3DTree(child);
      }

      collectiblesData.forEach((item) => {
        item.isCollected = false;
        const g = collectiblesGroup.getObjectByName(`collectible_${item.id}`);
        if (g) {
          g.visible = true;
          g.scale.setScalar(1);
          g.position.set(item.position[0], item.position[1], item.position[2]);
        }
      });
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

      const delta = Math.min(0.1, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      const stage = gameStageRef.current;
      const collected = collectedIdsRef.current;
      const activeExp = activeExperienceRef.current;

      // Detect replay reset (collectedIds went from >0 back to 0)
      if (lastCollectedLen > 0 && collected.length === 0) {
        resetLevelObjects();
      }
      lastCollectedLen = collected.length;

      // Subtle background cosmic drift, animated hero planets, aurora & celestial system
      skyMesh.rotation.y = elapsed * 0.004;
      earthMesh.rotation.y = elapsed * 0.015;
      earthCloudMesh.rotation.y = elapsed * 0.009;
      earthCloudUniforms.uTime.value = elapsed;
      moonMesh.rotation.y = elapsed * 0.008;

      ringGiantUniforms.uTime.value = elapsed;
      giantRingUniforms.uTime.value = elapsed;
      gasGiantMesh.rotation.y = elapsed * 0.02;
      moonletA.position.set(
        Math.cos(elapsed * 0.45) * 19.5,
        Math.sin(elapsed * 0.45) * 4.5,
        Math.sin(elapsed * 0.45) * 19.5
      );
      moonletB.position.set(
        Math.cos(-elapsed * 0.32 + 1.8) * 25.0,
        Math.cos(-elapsed * 0.32) * 5.2,
        Math.sin(-elapsed * 0.32 + 1.8) * 25.0
      );

      aquaPlanetUniforms.uTime.value = elapsed;
      aquaPlanetMesh.rotation.y = -elapsed * 0.018;
      auroraUniforms.uTime.value = elapsed;
      orbitalHaloPoints.rotation.y = elapsed * 0.045;
      celestialSystem.update(delta, elapsed);

      // Update Instanced Floating Rocks
      for (let i = 0; i < rockTransforms.length; i++) {
        const r = rockTransforms[i];
        const currentY = r.pos.y + Math.sin(elapsed * r.floatFreq + i) * 0.45;
        _dummyPos.set(r.pos.x, currentY, r.pos.z);
        _dummyRot.set(elapsed * r.rotSpeed.x, elapsed * r.rotSpeed.y, elapsed * r.rotSpeed.z);
        _dummyScale.setScalar(r.scale);
        _dummyMat.compose(_dummyPos, _dummyQuat.setFromEuler(_dummyRot), _dummyScale);
        rockInstanced.setMatrixAt(i, _dummyMat);
      }
      rockInstanced.instanceMatrix.needsUpdate = true;

      // Update Stardust Particles
      const posArr = stardustPoints.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < particleCount; i++) {
        posArr[i * 3 + 1] = stardustInitialY[i] + Math.sin(elapsed * stardustSpeeds[i] + i) * 0.6;
      }
      stardustPoints.geometry.attributes.position.needsUpdate = true;

      // Shuttle hover during intro
      shuttleGroup.position.y = 8 + Math.sin(elapsed * 1.5) * 0.8;
      shuttleGroup.rotation.z = Math.sin(elapsed * 0.8) * 0.08;

      // Update Active 3D Song Experience
      experienceController.update(delta, elapsed, activeExp, handles);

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

      // Update Level 2: The Verdant Haven (if unlocked)
      verdantManager.update(
        delta,
        elapsed,
        playerPosRef.current,
        playerGroup,
        keysDownRef.current,
        playerControlsRef.current
      );
      const isVerdantFirstPerson =
        verdantManager.isFirstPersonMode() || verdantManager.isAirlockTransitioning();

      // Camera Choreography (bypassed cleanly when inside Level 2 first-person/airlock mode)
      const camOverride = experienceController.getCameraOverride(handles);
      if (isVerdantFirstPerson) {
        // VerdantHavenManager manages first-person eye camera & airlock glide
      } else if (stage === 'INTRO_NARRATION') {
        camera.position.set(
          Math.sin(elapsed * 0.18) * 9,
          15 + Math.cos(elapsed * 0.12) * 3,
          45
        );
        camera.lookAt(0, 5, 0);
      } else if (stage === 'TRANSITION_TO_LEVEL1') {
        transitionProgress = Math.min(1, transitionProgress + delta * 0.65);
        const ease = transitionProgress * transitionProgress * (3 - 2 * transitionProgress);
        shuttleGroup.position.z = THREE.MathUtils.lerp(12, -10, ease);
        shuttleGroup.position.y = THREE.MathUtils.lerp(8, 2, ease);
        shuttleGroup.scale.setScalar(THREE.MathUtils.lerp(1, 0.2, ease));
        camera.position.set(
          THREE.MathUtils.lerp(0, 14.14, ease),
          THREE.MathUtils.lerp(15, 14, ease),
          THREE.MathUtils.lerp(45, 14.14, ease)
        );
        camera.lookAt(0, 0.8, 0);
        if (transitionProgress >= 0.99) shuttleGroup.visible = false;
      } else if (stage === 'LEVEL1_BRIEF' || stage === 'LEVEL1_GAMEPLAY') {
        const revealCam =
          keysDownRef.current.size === 0 ? verdantManager.getPathwayRevealCamera() : null;
        if (camOverride) {
          // Rotate base scenic camera cleanly around look target using inspectYaw / inspectPitch
          _offsetVec.copy(camOverride.position).sub(camOverride.lookAt);
          _offsetVec.applyAxisAngle(_worldUp, inspectYaw);
          const pitchScale = 1 + inspectPitch * 0.55;
          _adjustedCamPos.copy(camOverride.lookAt).add(_offsetVec);
          _adjustedCamPos.y = Math.max(
            1.8,
            camOverride.lookAt.y + _offsetVec.y * pitchScale + inspectPitch * 3.2
          );
          const dampFactor = 1 - Math.exp(-6.5 * delta);
          camera.position.lerp(_adjustedCamPos, dampFactor);
          _camCurrentLook.lerp(camOverride.lookAt, dampFactor);
          camera.lookAt(_camCurrentLook);
        } else if (revealCam) {
          const dampFactor = 1 - Math.exp(-3.2 * delta);
          camera.position.lerp(revealCam.position, dampFactor);
          _camCurrentLook.lerp(revealCam.lookAt, dampFactor);
          camera.lookAt(_camCurrentLook);
        } else {
          inspectYaw = THREE.MathUtils.damp(inspectYaw, 0, 8, delta);
          inspectPitch = THREE.MathUtils.damp(inspectPitch, 0, 8, delta);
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
          const dampFactor = 1 - Math.exp(-10 * delta);
          camera.position.lerp(_camDesiredPos, dampFactor);
          _camCurrentLook.lerp(_camLookTarget, dampFactor);
          camera.lookAt(_camCurrentLook);
        }
      } else if (stage === 'LEVEL1_COMPLETION' || stage === 'LEVEL1_FINISHED') {
        const pPos = playerPosRef.current;
        _camDesiredPos.set(pPos.x * 0.5 + 18, 22, pPos.z + 24);
        _camLookTarget.set(0, 0, -24);
        const dampFactor = 1 - Math.exp(-5 * delta);
        camera.position.lerp(_camDesiredPos, dampFactor);
        _camCurrentLook.lerp(_camLookTarget, dampFactor);
        camera.lookAt(_camCurrentLook);
      }

      // Input Resolution: Exploration Movement vs Cinematic Spectacle Look/Orbit (third-person only)
      if (stage === 'LEVEL1_GAMEPLAY' && !isModalOpenRef.current && !isVerdantFirstPerson) {
        const held = keysDownRef.current;
        const ctrls = playerControlsRef.current;

        let axisRight = 0;
        let axisForward = 0;
        if (held.has('up') || ctrls.forward) axisForward += 1;
        if (held.has('down') || ctrls.backward) axisForward -= 1;
        if (held.has('right') || ctrls.right) axisRight += 1;
        if (held.has('left') || ctrls.left) axisRight -= 1;
        if (ctrls.joystickVector.x !== 0 || ctrls.joystickVector.y !== 0) {
          axisRight = ctrls.joystickVector.x;
          axisForward = -ctrls.joystickVector.y;
        }

        const isCinematicLookMode = Boolean(camOverride || activeExp.selectedMemory);

        if (isCinematicLookMode) {
          // Cinematic spectacle / close-up inspect: damp player to clean stop & steer camera look offset
          const stopFactor = 1 - Math.exp(-14 * delta);
          playerVel.multiplyScalar(Math.max(0, 1 - stopFactor));
          if (playerVel.lengthSq() < 0.002) playerVel.set(0, 0, 0);
          playerTargetPos = null;

          if (axisRight !== 0 || axisForward !== 0) {
            const len = Math.max(1, Math.hypot(axisRight, axisForward));
            inspectYaw = THREE.MathUtils.clamp(
              inspectYaw - (axisRight / len) * delta * 0.95,
              -0.78,
              0.78
            );
            inspectPitch = THREE.MathUtils.clamp(
              inspectPitch + (axisForward / len) * delta * 0.65,
              -0.32,
              0.42
            );
          }

          verdantManager.resolveThirdPersonPosition(
            playerPosRef.current,
            0,
            asteroid1Walkables
          );
          playerGroup.position.copy(playerPosRef.current);
          playerGroup.rotation.x = 0;
          playerGroup.rotation.z = 0;
        } else {
          // Camera-relative ground exploration movement
          camera.getWorldDirection(_camFwd);
          _camFwd.y = 0;
          if (_camFwd.lengthSq() < 1e-4) {
            const yaw = Math.PI * 0.25 + exploreYaw;
            _camFwd.set(-Math.sin(yaw), 0, -Math.cos(yaw));
          } else {
            _camFwd.normalize();
          }
          _camRight.crossVectors(_camFwd, _worldUp).normalize();

          const maxSpeed = 9.2;
          const accelFactor = 1 - Math.exp(-16 * delta);
          const decelFactor = 1 - Math.exp(-18 * delta);

          if (axisRight !== 0 || axisForward !== 0) {
            playerTargetPos = null;
            if (activeExp.status !== 'idle') {
              camera.userData.playerHasMovedInExp = true;
            }
            const len = Math.hypot(axisRight, axisForward);
            const normR = axisRight / len;
            const normF = axisForward / len;
            const desiredVx = (_camFwd.x * normF + _camRight.x * normR) * maxSpeed;
            const desiredVz = (_camFwd.z * normF + _camRight.z * normR) * maxSpeed;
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
              playerVel.x = THREE.MathUtils.lerp(playerVel.x, dx * maxSpeed, accelFactor);
              playerVel.z = THREE.MathUtils.lerp(playerVel.z, dz * maxSpeed, accelFactor);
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

          playerPosRef.current.x += playerVel.x * delta;
          playerPosRef.current.z += playerVel.z * delta;

          const speed = Math.hypot(playerVel.x, playerVel.z);
          if (speed > 0.2) {
            const targetAngle = Math.atan2(playerVel.x, playerVel.z);
            let diff = targetAngle - playerAngle;
            while (diff < -Math.PI) diff += Math.PI * 2;
            while (diff > Math.PI) diff -= Math.PI * 2;
            playerAngle += diff * Math.min(1, delta * 14);
          }

          verdantManager.resolveThirdPersonPosition(
            playerPosRef.current,
            speed,
            asteroid1Walkables
          );
          verdantManager.updateExteriorProximityPrompt(playerPosRef.current);

          playerGroup.position.copy(playerPosRef.current);
          playerGroup.rotation.y = playerAngle;
          playerGroup.rotation.x = speed > 0.4 ? 0.07 : 0;
          playerGroup.rotation.z = speed > 0.4 ? Math.sin(elapsed * 10) * 0.04 : 0;
        }
      }

      // Album Collectibles (locked while an experience is active)
      const canCollect = songExperienceManager.canCollectAlbum();
      for (let i = 0; i < collectiblesData.length; i++) {
        const item = collectiblesData[i];
        const albumGroup = collectiblesGroup.getObjectByName(`collectible_${item.id}`);
        if (!albumGroup) continue;

        if (collected.includes(item.id)) {
          albumGroup.visible = false;
          item.isCollected = true;
          continue;
        }

        // Dim uncollected albums slightly while another song experience is active
        albumGroup.position.y = item.position[1] + Math.sin(elapsed * 2.5 + item.id) * 0.35;
        albumGroup.rotation.y = elapsed * 0.6 + item.id;

        if (stage === 'LEVEL1_GAMEPLAY' && canCollect) {
          const pPos = playerPosRef.current;
          const distToPlayer = Math.hypot(pPos.x - item.position[0], pPos.z - item.position[2]);

          if (distToPlayer < 3.6) {
            albumGroup.position.x = THREE.MathUtils.lerp(albumGroup.position.x, pPos.x, delta * 5);
            albumGroup.position.y = THREE.MathUtils.lerp(albumGroup.position.y, pPos.y + 0.9, delta * 5);
            albumGroup.position.z = THREE.MathUtils.lerp(albumGroup.position.z, pPos.z, delta * 5);
            albumGroup.scale.multiplyScalar(0.91);

            if (distToPlayer < 1.2 || albumGroup.scale.x < 0.16) {
              audioEngine.playCollectChime();
              item.isCollected = true;
              albumGroup.visible = false;
              onCollectSongRef.current(item.song);
            }
          }
        }
      }

      // Backpack core glow scales with 7 collected songs
      containerCoreMat.emissiveIntensity =
        0.32 + (collected.length / TOTAL_SONGS_COUNT) * 1.15 + Math.sin(elapsed * 4) * 0.14;

      // Level 1 Completion Sequence (once all 7 are collected AND no song experience is currently playing)
      const noActiveExp = activeExp.status === 'idle' || activeExp.song === null;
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
          audioEngine.playBridgeRisingSound();
          verdantManager.unlockFromAlbumCompletion();

          SONGS_DATA.forEach((song) => {
            const orbitTex = TextureGenerator.createAlbumTexture(song, maxAniso);
            const orbitMesh = new THREE.Mesh(
              new THREE.BoxGeometry(1.2, 1.2, 0.05),
              new THREE.MeshStandardMaterial({
                map: orbitTex,
                transparent: true,
                opacity: 1,
                roughness: 0.35,
              })
            );
            orbitMesh.name = `orbit_album_${song.id}`;
            orbitRingGroup.add(orbitMesh);
          });
        }

        if (!isVerdantFirstPerson && !albumDissolveDone) {
          albumOrbitElapsed += delta;
          const pPos = playerPosRef.current;
          orbitRingGroup.visible = !verdantManager.isInsideGreenhouse();
          orbitRingGroup.position.set(pPos.x, pPos.y + 1.55, pPos.z);

          // 0..5s: balanced 3D orbit with subtle individual tilt and depth variation
          // 5.0..7.6s: covers dissolve into drifting starlight particles & calm surroundings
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
            const radius = 4.2 + Math.sin(idx * 1.3 + albumOrbitElapsed * 0.8) * 0.35 + dissolveT * 1.4;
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

                dissolveVel[p * 3] = Math.cos(baseAngle) * (0.45 + Math.random() * 0.75) + (Math.random() - 0.5) * 0.35;
                dissolveVel[p * 3 + 1] = 0.25 + Math.random() * 0.7;
                dissolveVel[p * 3 + 2] = Math.sin(baseAngle) * (0.45 + Math.random() * 0.75) + (Math.random() - 0.5) * 0.35;

                tmpCol.set(song.color || '#a5f3fc');
                cAttr[p * 3] = tmpCol.r;
                cAttr[p * 3 + 1] = tmpCol.g;
                cAttr[p * 3 + 2] = tmpCol.b;
              }
              dissolveGeo.attributes.position.needsUpdate = true;
              dissolveGeo.attributes.color.needsUpdate = true;
            }

            const pAttr = dissolveGeo.attributes.position.array as Float32Array;
            for (let p = 0; p < dissolveCount; p++) {
              pAttr[p * 3] += dissolveVel[p * 3] * delta;
              pAttr[p * 3 + 1] += dissolveVel[p * 3 + 1] * delta;
              pAttr[p * 3 + 2] += dissolveVel[p * 3 + 2] * delta;
            }
            dissolveGeo.attributes.position.needsUpdate = true;
            // Peak particle visibility shortly after breakup, then drift and fade away
            const fadeCurve = dissolveT < 0.28 ? dissolveT / 0.28 : 1 - (dissolveT - 0.28) / 0.72;
            dissolveMat.opacity = THREE.MathUtils.clamp(fadeCurve * 0.85, 0, 1);

            if (bloomPass) {
              bloomPass.strength = THREE.MathUtils.lerp(0.28, 0.2, dissolveT);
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

        completionNotifyTimer += delta;
        if (!completionOverlayShown && completionNotifyTimer >= 5.8 && stage === 'LEVEL1_GAMEPLAY') {
          completionOverlayShown = true;
          onAllCollectedRef.current();
        }
      }

      // Level 2 Restrained Atmospheric Grading (leaves Level 1 100% untouched)
      const mood = verdantManager.getRenderingMoodState(playerPosRef.current);
      if (noActiveExp && (mood.isInsideGreenhouse || mood.isOnHavenExterior)) {
        const targetExposure = mood.isInsideGreenhouse
          ? THREE.MathUtils.lerp(0.89, 0.83, mood.spotlightAlpha)
          : 0.94;
        renderer.toneMappingExposure = THREE.MathUtils.damp(
          renderer.toneMappingExposure,
          targetExposure,
          5,
          delta
        );
        if (bloomPass) {
          const targetStrength = mood.isInsideGreenhouse
            ? THREE.MathUtils.lerp(0.11, 0.08, mood.spotlightAlpha)
            : 0.16;
          const targetThreshold = mood.isInsideGreenhouse
            ? THREE.MathUtils.lerp(0.89, 0.93, mood.spotlightAlpha)
            : 0.85;
          const targetRadius = mood.isInsideGreenhouse ? 0.34 : 0.4;
          bloomPass.strength = THREE.MathUtils.damp(bloomPass.strength, targetStrength, 5, delta);
          bloomPass.threshold = THREE.MathUtils.damp(bloomPass.threshold, targetThreshold, 5, delta);
          bloomPass.radius = THREE.MathUtils.damp(bloomPass.radius, targetRadius, 5, delta);
        }
      } else if (noActiveExp && !mood.isInsideGreenhouse && !mood.isOnHavenExterior) {
        const isOrbitalDissolving =
          collected.length === TOTAL_SONGS_COUNT && albumDissolveInitialized && !albumDissolveDone;
        if (!isOrbitalDissolving) {
          renderer.toneMappingExposure = THREE.MathUtils.damp(
            renderer.toneMappingExposure,
            0.98,
            5,
            delta
          );
          if (bloomPass) {
            bloomPass.strength = THREE.MathUtils.damp(bloomPass.strength, 0.28, 5, delta);
            bloomPass.threshold = THREE.MathUtils.damp(bloomPass.threshold, 0.78, 5, delta);
            bloomPass.radius = THREE.MathUtils.damp(bloomPass.radius, 0.48, 5, delta);
          }
        }
      }

      // Render Frame (custom pass if provided, otherwise adaptive bloom composer on GPU)
      if (customRenderPass) {
        customRenderPass();
      } else if (mainComposer && bloomActive) {
        mainComposer.render();
      } else {
        renderer.render(scene, camera);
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
      domEl.removeEventListener('pointerdown', handlePointerDown);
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
      if (verdantActionsRef) verdantActionsRef.current = null;
      verdantManager.dispose();
      experienceController.dispose(handles);
      celestialSystem.dispose();
      if (mainComposer) {
        mainComposer.dispose();
      }
      disposeObject3DTree(scene);
      softGlowTex.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 w-full h-full overflow-hidden select-none bg-slate-950 cursor-crosshair"
    />
  );
};
