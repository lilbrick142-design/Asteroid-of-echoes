import * as THREE from 'three';
import { SongItem } from '../types';
import {
  CameraOverrideTarget,
  ExperienceFrameState,
  ExperiencePromptInfo,
  ExperienceSceneHandles,
  ISongExperience,
} from './types';
import { createSoftGlowTexture, disposeObject3DTree } from './utils/proceduralShapes';
import { audioEngine } from '../services/audioEngine';

// Pre-allocated math helpers — deep indigo/lavender/rose twilight palette
const _heatherFog = new THREE.Color(0x110b26);
const _heatherAmbient = new THREE.Color(0x3a2b60);
const _heatherHemiSky = new THREE.Color(0xb8a6f8);
const _heatherHemiGround = new THREE.Color(0x1b1332);
const _heatherSun = new THREE.Color(0xe6d2ff);
const _heatherCyan = new THREE.Color(0x7ac4e6);
const _heatherPink = new THREE.Color(0xd992e8);
const _heatherIsland = new THREE.Color(0x281e42);
const _heatherPath = new THREE.Color(0x785fe6);

const _nebulaA = new THREE.Color(0x291752);
const _nebulaB = new THREE.Color(0x6ec3e8);
const _nebulaC = new THREE.Color(0xd292f4);

const _starCenter = new THREE.Vector3(-1.0, 8.8, -19.5);
const _camGoalPos = new THREE.Vector3();
const _camGoalLook = new THREE.Vector3();

interface EjectaFilament {
  dir: THREE.Vector3;
  speed: number;
  phase: number;
}

export class LavenderDreamExperience implements ISongExperience {
  public readonly song: SongItem;
  public readonly rootGroup = new THREE.Group();

  private starSystemGroup = new THREE.Group();
  private glowTexture: THREE.CanvasTexture | null = null;

  // Phase 1: Massive Aging Supergiant with turbulent iron-core instability
  private supergiantMesh: THREE.Mesh | null = null;
  private supergiantUniforms: {
    uTime: { value: number };
    uOpacity: { value: number };
    uInstability: { value: number };
    uCollapse: { value: number };
  };
  private supergiantHalo: THREE.Sprite | null = null;

  // Phase 2: Core-Collapse Supernova Shock Breakout
  private breakoutFlashSprite: THREE.Sprite | null = null;
  private forwardShockShell: THREE.Mesh | null = null;
  private forwardShockUniforms: {
    uTime: { value: number };
    uOpacity: { value: number };
  };

  // Phase 3: Expanding Asymmetric Filamentary Supernova Remnant (SNR)
  private snrFilamentShell: THREE.Mesh | null = null;
  private snrFilamentUniforms: {
    uTime: { value: number };
    uOpacity: { value: number };
  };
  private ejectaKnotsPoints: THREE.Points | null = null;
  private ejectaPosArr: Float32Array | null = null;
  private ejectaList: EjectaFilament[] = [];

  // Central Spinning Magnetized Pulsar Remnant & Synchrotron Nebula Beams
  private pulsarGroup = new THREE.Group();
  private pulsarCoreMesh: THREE.Mesh | null = null;
  private pulsarHalo: THREE.Sprite | null = null;
  private starLight: THREE.PointLight | null = null;

  // Ambient twilight stardust drifting above asteroid
  private groundMistPoints: THREE.Points | null = null;
  // Interactive photosphere / remnant harmonic scan ring
  private scanShell: THREE.Mesh | null = null;
  private scanShellMat: THREE.MeshBasicMaterial | null = null;
  private scanPulse = 0;
  private harmonicBoost = 0;
  private closeFocusActive = false;
  private hasExplodedState = false;
  private cameraAngleIdx = 0;
  private readonly cameraAngleLabels = [
    'Observatory Wide',
    'Photosphere Close',
    'Collapse Horizon',
  ] as const;

  constructor(song: SongItem) {
    this.song = song;
    this.rootGroup.name = 'experience_supernova_remnant';

    this.supergiantUniforms = {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uInstability: { value: 0 },
      uCollapse: { value: 0 },
    };
    this.forwardShockUniforms = {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
    };
    this.snrFilamentUniforms = {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
    };
  }

  public enter(handles: ExperienceSceneHandles): void {
    this.glowTexture = createSoftGlowTexture(128);
    this.glowTexture.userData.sharedAsset = false;

    this.starSystemGroup.position.copy(_starCenter);
    this.rootGroup.add(this.starSystemGroup);

    // 1. Massive Aging Supergiant Star (convective plume turbulence before core collapse)
    const giantGeo = new THREE.SphereGeometry(3.8, 52, 52);
    const giantMat = new THREE.ShaderMaterial({
      uniforms: this.supergiantUniforms,
      vertexShader: `
        uniform float uTime;
        uniform float uInstability;
        uniform float uCollapse;
        varying vec3 vNormal;
        varying vec3 vLocalPos;
        varying vec3 vViewDir;

        void main() {
          vLocalPos = position;
          float waveA = sin(position.x * 1.5 + uTime * 2.4) * cos(position.y * 1.6 - uTime * 1.9);
          float waveB = sin(position.z * 2.1 + uTime * 3.1);
          float swell = (waveA * 0.7 + waveB * 0.3) * (0.08 + uInstability * 0.38);
          float pinch = 1.0 - uCollapse * 0.58;
          vec3 displaced = position * pinch + normal * (swell * pinch);

          vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vec4 mvPos = viewMatrix * worldPos;
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        uniform float uInstability;
        uniform float uCollapse;
        varying vec3 vNormal;
        varying vec3 vLocalPos;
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
            mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
                mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
            f.z
          );
        }

        float fbm(vec3 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p = p * 2.08 + vec3(0.15, -0.11, 0.09);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 p = normalize(vLocalPos) * 3.2;
          float n1 = fbm(p + vec3(uTime * 0.18, -uTime * 0.12, uTime * 0.09));
          float n2 = fbm(p * 2.1 - vec3(uTime * 0.25, 0.4, -uTime * 0.16));
          float cell = smoothstep(0.24, 0.80, n1 * 0.62 + n2 * 0.48);

          float rim = 1.0 - clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);

          vec3 cCoolEnvelope = vec3(0.36, 0.14, 0.46);
          vec3 cLavenderBand = vec3(0.74, 0.46, 0.88);
          vec3 cHotPlume     = vec3(0.95, 0.72, 0.56);
          vec3 cCollapseBlue = vec3(0.54, 0.78, 1.00);

          vec3 col = mix(cCoolEnvelope, cLavenderBand, cell);
          col = mix(col, cHotPlume, smoothstep(0.58, 0.92, cell) * (0.65 + uInstability * 0.45));
          col = mix(col, cCollapseBlue, uCollapse * 0.72 + pow(rim, 2.0) * 0.48);

          gl_FragColor = vec4(clamp(col * (0.95 + uInstability * 0.25), 0.0, 1.05), uOpacity);
        }
      `,
      transparent: true,
      depthWrite: true,
    });
    this.supergiantMesh = new THREE.Mesh(giantGeo, giantMat);
    this.starSystemGroup.add(this.supergiantMesh);

    this.supergiantHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTexture,
        color: 0xc8a4f8,
        transparent: true,
        opacity: 0.38,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.supergiantHalo.scale.setScalar(11.0);
    this.starSystemGroup.add(this.supergiantHalo);

    // 2. Supernova Core-Collapse Shock Breakout Flash + Forward Shock Shell
    this.breakoutFlashSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTexture,
        color: 0xeaf4ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.breakoutFlashSprite.scale.setScalar(2.0);
    this.starSystemGroup.add(this.breakoutFlashSprite);

    const shockGeo = new THREE.SphereGeometry(1, 36, 36);
    const shockMat = new THREE.ShaderMaterial({
      uniforms: this.forwardShockUniforms,
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vLocal;
        varying vec3 vViewDir;
        void main() {
          vLocal = position;
          vNormal = normalize(normalMatrix * normal);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        varying vec3 vNormal;
        varying vec3 vLocal;
        varying vec3 vViewDir;

        void main() {
          float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewDir))), 2.8);
          float ripple = 0.65 + 0.35 * sin(vLocal.x * 8.0 + uTime * 2.0) * cos(vLocal.y * 7.0 - uTime * 1.5);
          vec3 col = mix(vec3(0.48, 0.84, 1.0), vec3(0.86, 0.62, 1.0), ripple);
          float alpha = (0.12 + rim * 0.92) * uOpacity;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.85));
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    this.forwardShockShell = new THREE.Mesh(shockGeo, shockMat);
    this.starSystemGroup.add(this.forwardShockShell);

    // Delicate interactive scan ring that illuminates supergiant plumes or supernova remnant filaments
    this.scanShellMat = new THREE.MeshBasicMaterial({
      color: 0xaed8ff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      wireframe: true,
    });
    this.scanShell = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), this.scanShellMat);
    this.scanShell.visible = false;
    this.starSystemGroup.add(this.scanShell);

    // 3. Expanding Asymmetric Filamentary Supernova Remnant (Crab/Cas A style)
    const snrGeo = new THREE.SphereGeometry(1, 48, 48);
    // Slightly deform geometry into believable asymmetric shock lobes
    const snrPos = snrGeo.attributes.position;
    for (let i = 0; i < snrPos.count; i++) {
      const vx = snrPos.getX(i);
      const vy = snrPos.getY(i);
      const vz = snrPos.getZ(i);
      const asym =
        1.0 +
        0.16 * Math.sin(vx * 3.1 + vy * 2.2) +
        0.11 * Math.cos(vz * 4.2 - vx * 1.8);
      snrPos.setXYZ(i, vx * asym, vy * asym * 0.88, vz * asym);
    }
    snrGeo.computeVertexNormals();

    const snrMat = new THREE.ShaderMaterial({
      uniforms: this.snrFilamentUniforms,
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vLocal;
        varying vec3 vViewDir;
        void main() {
          vLocal = position;
          vNormal = normalize(normalMatrix * normal);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        varying vec3 vNormal;
        varying vec3 vLocal;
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
          vec3 np = normalize(vLocal) * 5.2;
          float n1 = noise(np + vec3(uTime * 0.05, -uTime * 0.04, 0.0));
          float n2 = noise(np * 2.2 - vec3(uTime * 0.07, 0.3, uTime * 0.05));
          // Ridge noise creates sharp supernova shock-filament webs
          float ridge1 = 1.0 - abs(n1 * 2.0 - 1.0);
          float ridge2 = 1.0 - abs(n2 * 2.0 - 1.0);
          float web = pow(ridge1, 2.2) * 0.65 + pow(ridge2, 2.5) * 0.55;

          float fresnel = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewDir))), 1.45);

          vec3 cHydrogenRose = vec3(0.92, 0.44, 0.68); // H-alpha filaments
          vec3 cOxygenCyan   = vec3(0.45, 0.82, 0.98); // O[III] outer shock knots
          vec3 cLavender     = vec3(0.72, 0.56, 0.96); // Synchrotron nebula glow
          vec3 cSulfurGold   = vec3(0.94, 0.74, 0.42); // Warm ejecta streaks

          vec3 col = mix(cLavender, cHydrogenRose, smoothstep(0.25, 0.75, n1));
          col = mix(col, cOxygenCyan, pow(ridge2, 2.0) * 0.6);
          col = mix(col, cSulfurGold, smoothstep(0.72, 0.96, n1 * n2 * 2.2) * 0.55);

          float alpha = clamp((0.18 + fresnel * 0.82) * web * 1.35 * uOpacity, 0.0, 0.9);
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    this.snrFilamentShell = new THREE.Mesh(snrGeo, snrMat);
    this.starSystemGroup.add(this.snrFilamentShell);

    // 4. Expanding Ejecta Knots & Debris Filaments
    const ejectaCount = 420;
    this.ejectaPosArr = new Float32Array(ejectaCount * 3);
    const ejectaCols = new Float32Array(ejectaCount * 3);
    const ejectaPalette = [
      new THREE.Color(0xb8c0ff),
      new THREE.Color(0xe0aaff),
      new THREE.Color(0x72efdd),
      new THREE.Color(0xffafcc),
      new THREE.Color(0xffd166),
    ];

    for (let i = 0; i < ejectaCount; i++) {
      // Cluster slightly into clumpy filament rays rather than uniform sphere
      const clusterSeed = Math.floor(i / 14);
      const baseTheta = (clusterSeed * 2.39996) % (Math.PI * 2);
      const basePhi = Math.acos(1 - 2 * ((clusterSeed % 17) / 17));
      const theta = baseTheta + (Math.random() - 0.5) * 0.36;
      const phi = basePhi + (Math.random() - 0.5) * 0.34;

      const dir = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta),
        Math.cos(phi),
        Math.sin(phi) * Math.sin(theta)
      ).normalize();

      this.ejectaList.push({
        dir,
        speed: 0.55 + Math.random() * 1.15,
        phase: Math.random() * Math.PI * 2,
      });

      const c = ejectaPalette[i % ejectaPalette.length];
      ejectaCols[i * 3] = c.r;
      ejectaCols[i * 3 + 1] = c.g;
      ejectaCols[i * 3 + 2] = c.b;
    }

    const ejectaGeo = new THREE.BufferGeometry();
    ejectaGeo.setAttribute('position', new THREE.BufferAttribute(this.ejectaPosArr, 3));
    ejectaGeo.setAttribute('color', new THREE.BufferAttribute(ejectaCols, 3));
    this.ejectaKnotsPoints = new THREE.Points(
      ejectaGeo,
      new THREE.PointsMaterial({
        map: this.glowTexture,
        size: 0.62,
        vertexColors: true,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.ejectaKnotsPoints.frustumCulled = false;
    this.starSystemGroup.add(this.ejectaKnotsPoints);

    // 5. Central Magnetized Spinning Pulsar Remnant & Synchrotron Cones
    this.pulsarGroup.rotation.set(0.42, 0, -0.35);
    this.pulsarCoreMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0xd8f0ff, transparent: true, opacity: 0 })
    );
    this.pulsarGroup.add(this.pulsarCoreMesh);

    this.pulsarHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTexture,
        color: 0x9bd6ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.pulsarHalo.scale.setScalar(5.0);
    this.pulsarGroup.add(this.pulsarHalo);

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x9bd6ff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const beamTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.06, 6.5, 16, 1, true).translate(0, 3.25, 0),
      beamMat
    );
    const beamBot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.55, 6.5, 16, 1, true).translate(0, -3.25, 0),
      beamMat
    );
    this.pulsarGroup.add(beamTop, beamBot);
    this.starSystemGroup.add(this.pulsarGroup);

    this.starLight = new THREE.PointLight(0xd8b4fe, 2.4, 95);
    this.starSystemGroup.add(this.starLight);

    // 6. Soft Twilight Stardust Mist over Asteroid Surface
    const mistCount = Number(this.song.experienceParams.petalCount) || 160;
    const mistPos = new Float32Array(mistCount * 3);
    for (let i = 0; i < mistCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 1.5 + Math.random() * 17.5;
      mistPos[i * 3] = Math.cos(a) * r;
      mistPos[i * 3 + 1] = 0.3 + Math.random() * 6.5;
      mistPos[i * 3 + 2] = Math.sin(a) * r;
    }
    const mistGeo = new THREE.BufferGeometry();
    mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
    this.groundMistPoints = new THREE.Points(
      mistGeo,
      new THREE.PointsMaterial({
        map: this.glowTexture,
        color: 0xd8b4fe,
        size: 0.38,
        transparent: true,
        opacity: 0.58,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.rootGroup.add(this.groundMistPoints);

    handles.scene.add(this.rootGroup);
  }

  public update(frame: ExperienceFrameState, handles: ExperienceSceneHandles): void {
    const { delta, elapsed, songProgress, transitionAlpha, beatPulse } = frame;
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
      renderer,
      celestialSystem,
    } = handles;

    this.scanPulse = Math.max(0, this.scanPulse - delta * 0.58);
    this.harmonicBoost = THREE.MathUtils.damp(
      this.harmonicBoost,
      this.scanPulse > 0.05 ? 1 : 0,
      3.5,
      delta
    );

    fog.color.copy(baseline.fogColor).lerp(_heatherFog, transitionAlpha);
    ambientLight.color.copy(baseline.ambientColor).lerp(_heatherAmbient, transitionAlpha);
    ambientLight.intensity = THREE.MathUtils.lerp(baseline.ambientIntensity, 0.56, transitionAlpha);
    hemiLight.color.copy(baseline.hemiSkyColor).lerp(_heatherHemiSky, transitionAlpha);
    hemiLight.groundColor.copy(baseline.hemiGroundColor).lerp(_heatherHemiGround, transitionAlpha);
    sunLight.color.copy(baseline.sunColor).lerp(_heatherSun, transitionAlpha);
    sunLight.intensity = THREE.MathUtils.lerp(baseline.sunIntensity, 1.05, transitionAlpha);
    cyanLight.color.copy(baseline.cyanLightColor).lerp(_heatherCyan, transitionAlpha);
    pinkLight.color.copy(baseline.pinkLightColor).lerp(_heatherPink, transitionAlpha);

    const islandMat = islandMesh.material as THREE.MeshStandardMaterial;
    islandMat.color.copy(baseline.islandColor).lerp(_heatherIsland, transitionAlpha);
    const pathMat = pathMesh.material as THREE.MeshStandardMaterial;
    pathMat.color.copy(baseline.pathColor).lerp(_heatherPath, transitionAlpha);

    // Core-Collapse Supernova Scientific Timeline across songProgress (0.0 -> 1.0):
    // 0.00 -> 0.28: Massive Supergiant builds convective & nuclear burning instability
    // 0.28 -> 0.36: Iron core reaches Chandrasekhar limit -> Rapid Core Collapse Pinch
    // 0.36 -> 0.48: Supernova Shock Breakout + Forward Blast Wave
    // 0.44 -> 1.00: Expanding Asymmetric Filamentary Supernova Remnant + Central Pulsar
    const instability = THREE.MathUtils.smoothstep(songProgress, 0.05, 0.28);
    const collapsePinch =
      THREE.MathUtils.smoothstep(songProgress, 0.27, 0.35) *
      (1.0 - THREE.MathUtils.smoothstep(songProgress, 0.35, 0.41));
    const hasExploded = songProgress >= 0.35;
    this.hasExplodedState = hasExploded;
    const snAge = Math.max(0, (songProgress - 0.35) / 0.65); // 0 -> 1 after core bounce
    const breakoutFlash = hasExploded ? Math.exp(-snAge * 7.5) : 0;

    celestialSystem?.blendModulation(transitionAlpha, {
      starBrightness: 1.02 + breakoutFlash * 0.2 + this.harmonicBoost * 0.14,
      nebulaOpacity: 0.48 + this.harmonicBoost * 0.14,
      nebulaA: _nebulaA,
      nebulaB: _nebulaB,
      nebulaC: _nebulaC,
      waveIntensity: breakoutFlash * 0.42 + this.scanPulse * 0.28,
    });

    this.starSystemGroup.scale.setScalar(Math.max(0.001, transitionAlpha));

    // Update interactive scan lattice sweeping out from star / pulsar
    if (this.scanShell && this.scanShellMat) {
      this.scanShell.visible = this.scanPulse > 0.01;
      if (this.scanShell.visible) {
        const p = 1 - this.scanPulse;
        const maxR = hasExploded ? 17.5 : 8.5;
        this.scanShell.scale.setScalar(1.2 + p * maxR);
        this.scanShell.rotation.y = elapsed * 0.35;
        this.scanShell.rotation.x = p * 0.7;
        this.scanShellMat.opacity = Math.sin(this.scanPulse * Math.PI) * 0.26 * transitionAlpha;
        this.scanShellMat.color.setHex(hasExploded ? 0x8be2ff : 0xf4c8ff);
      }
    }

    // 1. Aging Supergiant Photosphere (vanishes cleanly upon supernova breakout)
    if (this.supergiantMesh && this.supergiantHalo) {
      const supergiantVis = 1.0 - THREE.MathUtils.smoothstep(songProgress, 0.35, 0.40);
      this.supergiantMesh.visible = supergiantVis > 0.01;
      const pulse =
        1.0 +
        Math.sin(elapsed * (2.0 + instability * 4.5)) * (0.04 + instability * 0.12) +
        beatPulse * 0.032 +
        this.harmonicBoost * 0.05;
      this.supergiantMesh.scale.setScalar(pulse);
      this.supergiantMesh.rotation.y = elapsed * 0.14;

      this.supergiantUniforms.uTime.value = elapsed + this.harmonicBoost * 0.6;
      this.supergiantUniforms.uInstability.value = Math.min(1.25, instability + this.harmonicBoost * 0.35);
      this.supergiantUniforms.uCollapse.value = collapsePinch;
      this.supergiantUniforms.uOpacity.value = supergiantVis * transitionAlpha;

      (this.supergiantHalo.material as THREE.SpriteMaterial).opacity =
        (0.58 + instability * 0.24 + this.harmonicBoost * 0.18) * supergiantVis * transitionAlpha;
      this.supergiantHalo.scale.setScalar((11.5 + instability * 2.8) * (1 - collapsePinch * 0.45));
    }

    // 2. Supernova Breakout Flash & Forward Shock Shell
    if (this.breakoutFlashSprite) {
      (this.breakoutFlashSprite.material as THREE.SpriteMaterial).opacity =
        breakoutFlash * 0.68 * transitionAlpha;
      this.breakoutFlashSprite.scale.setScalar(
        breakoutFlash > 0.02 ? 2.2 + (1 - breakoutFlash) * 10.5 : 0.01
      );
    }

    if (this.forwardShockShell) {
      this.forwardShockShell.visible = hasExploded && snAge < 0.75;
      if (this.forwardShockShell.visible) {
        const blastR = 1.8 + snAge * 24.0;
        this.forwardShockShell.scale.setScalar(blastR);
        this.forwardShockUniforms.uTime.value = elapsed;
        this.forwardShockUniforms.uOpacity.value =
          Math.max(0, 1.0 - snAge / 0.75) * 0.52 * transitionAlpha;
      }
    }

    // 3. Expanding Asymmetric Filamentary Supernova Remnant
    if (this.snrFilamentShell) {
      this.snrFilamentShell.visible = hasExploded;
      if (hasExploded) {
        const snrR = 2.0 + Math.pow(snAge, 0.78) * 13.5;
        this.snrFilamentShell.scale.setScalar(snrR);
        this.snrFilamentShell.rotation.y = elapsed * 0.045;
        this.snrFilamentUniforms.uTime.value = elapsed;
        this.snrFilamentUniforms.uOpacity.value =
          THREE.MathUtils.smoothstep(snAge, 0, 0.12) *
          THREE.MathUtils.lerp(0.92, 0.64, snAge) *
          transitionAlpha;
      }
    }

    // 4. Clumpy Expanding Ejecta Filaments
    if (this.ejectaKnotsPoints && this.ejectaPosArr) {
      this.ejectaKnotsPoints.visible = hasExploded;
      if (hasExploded) {
        const baseR = 1.8 + Math.pow(snAge, 0.75) * 15.8;
        for (let i = 0; i < this.ejectaList.length; i++) {
          const ep = this.ejectaList[i];
          const r = baseR * ep.speed;
          this.ejectaPosArr[i * 3] = ep.dir.x * r + Math.sin(elapsed * 0.4 + ep.phase) * 0.18;
          this.ejectaPosArr[i * 3 + 1] = ep.dir.y * r;
          this.ejectaPosArr[i * 3 + 2] = ep.dir.z * r + Math.cos(elapsed * 0.4 + ep.phase) * 0.18;
        }
        this.ejectaKnotsPoints.geometry.attributes.position.needsUpdate = true;
        (this.ejectaKnotsPoints.material as THREE.PointsMaterial).opacity =
          THREE.MathUtils.smoothstep(snAge, 0, 0.12) *
          THREE.MathUtils.lerp(0.92, 0.56, snAge) *
          transitionAlpha;
      }
    }

    // 5. Spinning Central Pulsar Remnant & Synchrotron Jets
    const pulsarReveal = hasExploded ? THREE.MathUtils.smoothstep(snAge, 0.08, 0.25) : 0;
    this.pulsarGroup.visible = pulsarReveal > 0.01;
    if (this.pulsarGroup.visible) {
      this.pulsarGroup.rotation.y += delta * 7.5;
      this.pulsarGroup.scale.setScalar(pulsarReveal);
      if (this.pulsarCoreMesh && this.pulsarHalo) {
        (this.pulsarCoreMesh.material as THREE.MeshBasicMaterial).opacity =
          pulsarReveal * 0.98 * transitionAlpha;
        (this.pulsarHalo.material as THREE.SpriteMaterial).opacity =
          pulsarReveal * 0.78 * transitionAlpha;
      }
      // Beam meshes (children 2 and 3) share beamMat
      const beamMesh = this.pulsarGroup.children[2] as THREE.Mesh | undefined;
      if (beamMesh) {
        (beamMesh.material as THREE.MeshBasicMaterial).opacity =
          pulsarReveal * 0.52 * transitionAlpha;
      }
    }

    if (this.starLight) {
      this.starLight.intensity = (2.4 + breakoutFlash * 2.8) * transitionAlpha;
    }

    if (this.groundMistPoints) {
      this.groundMistPoints.rotation.y = elapsed * 0.035;
      (this.groundMistPoints.material as THREE.PointsMaterial).opacity = 0.68 * transitionAlpha;
    }

    renderer.toneMappingExposure = THREE.MathUtils.lerp(
      baseline.exposure,
      0.96 + breakoutFlash * 0.05,
      transitionAlpha
    );
  }

  public getCameraOverride(): CameraOverrideTarget | null {
    if (this.closeFocusActive || this.cameraAngleIdx === 1) {
      // Photosphere / Pulsar Core Close Observation
      _camGoalPos.set(this.hasExplodedState ? 3.2 : 1.8, 9.6, this.hasExplodedState ? -8.2 : -6.2);
      _camGoalLook.copy(_starCenter);
    } else if (this.cameraAngleIdx === 2) {
      // Collapse Horizon dramatic low angle from the asteroid rim
      _camGoalPos.set(-11.5, 4.2, 8.8);
      _camGoalLook.set(_starCenter.x, _starCenter.y + 0.6, _starCenter.z);
    } else {
      _camGoalPos.set(0, 10.6, 10.2);
      _camGoalLook.copy(_starCenter);
    }
    return {
      position: _camGoalPos,
      lookAt: _camGoalLook,
      weight: 1.0,
    };
  }

  public onInteract(): boolean {
    this.scanPulse = 1.0;
    audioEngine.playInteractionChime(this.hasExplodedState ? 1.24 : 0.94);
    return true;
  }

  public onSecondaryInteract(): boolean {
    this.closeFocusActive = !this.closeFocusActive;
    audioEngine.playInteractionChime(this.closeFocusActive ? 1.15 : 0.9);
    return true;
  }

  public cycleCameraAngle(): boolean {
    this.closeFocusActive = false;
    this.cameraAngleIdx = (this.cameraAngleIdx + 1) % this.cameraAngleLabels.length;
    audioEngine.playInteractionChime(1.04);
    return true;
  }

  public getCameraModeLabel(): string {
    return this.closeFocusActive
      ? this.hasExplodedState
        ? 'Pulsar Focus'
        : 'Core Focus'
      : this.cameraAngleLabels[this.cameraAngleIdx];
  }

  public getContextualPrompt(): ExperiencePromptInfo {
    return {
      label: this.hasExplodedState ? 'Scan Remnant Nebula' : 'Scan Supergiant Surface',
      objectName: this.hasExplodedState ? 'Supernova Remnant' : 'Aging Supergiant',
      keyHint: 'E',
      secondaryLabel: this.closeFocusActive ? 'Pull Back View' : 'Close Observation',
      secondaryKeyHint: 'F',
      cameraModeLabel: this.getCameraModeLabel(),
    };
  }

  public dispose(handles: ExperienceSceneHandles): void {
    handles.scene.remove(this.rootGroup);
    disposeObject3DTree(this.rootGroup);
    if (this.glowTexture) {
      this.glowTexture.dispose();
      this.glowTexture = null;
    }
    this.supergiantMesh = null;
    this.supergiantHalo = null;
    this.breakoutFlashSprite = null;
    this.forwardShockShell = null;
    this.scanShell = null;
    this.scanShellMat = null;
    this.snrFilamentShell = null;
    this.ejectaKnotsPoints = null;
    this.ejectaPosArr = null;
    this.ejectaList = [];
    this.pulsarCoreMesh = null;
    this.pulsarHalo = null;
    this.starLight = null;
    this.groundMistPoints = null;
  }
}
