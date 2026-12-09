import * as THREE from 'three';
import { SongItem } from '../types';
import {
  CameraOverrideTarget,
  ExperienceFrameState,
  ExperiencePromptInfo,
  ExperienceSceneHandles,
  ISongExperience,
} from './types';
import {
  create3DTextGroup,
  createSoftGlowTexture,
  disposeObject3DTree,
} from './utils/proceduralShapes';
import { audioEngine } from '../services/audioEngine';

// Pre-allocated math helpers
const _nurseryFog = new THREE.Color(0x040512);
const _nurseryAmbient = new THREE.Color(0x1f1938);
const _nurseryHemiSky = new THREE.Color(0x8ecae6);
const _nurseryHemiGround = new THREE.Color(0x0c091a);
const _nurserySun = new THREE.Color(0xffe19c);
const _nurseryCyan = new THREE.Color(0x6bb8ff);
const _nurseryPink = new THREE.Color(0xf497b6);
const _nurseryIsland = new THREE.Color(0x191b2e);
const _nurseryPath = new THREE.Color(0xc9934c);

const _nebulaColA = new THREE.Color(0x162458);
const _nebulaColB = new THREE.Color(0x692fc8);
const _nebulaColC = new THREE.Color(0xdf8f58);

const _emberColor = new THREE.Color(0xff6b35);
const _ignitionColor = new THREE.Color(0xfff8e7);
const _tmpColor = new THREE.Color();
const _camGoalPos = new THREE.Vector3();
const _camGoalLook = new THREE.Vector3();

interface HeroStarBirth {
  group: THREE.Group;
  center: THREE.Vector3;
  coreMesh: THREE.Mesh;
  coronaSprite: THREE.Sprite;
  spikesGroup: THREE.Group;
  shockwaveRing: THREE.Mesh;
  finalColor: THREE.Color;
  birthStart: number;
  birthSpan: number;
  baseScale: number;
  twinkleOffset: number;
}

interface AccretionParticle {
  starIdx: number;
  baseAngle: number;
  baseRadius: number;
  yOffset: number;
  orbitSpeed: number;
  tilt: number;
}

export class StarTributeExperience implements ISongExperience {
  public readonly song: SongItem;
  public readonly rootGroup = new THREE.Group();

  private glowTexture: THREE.CanvasTexture | null = null;
  private nebulaPlanes: THREE.Mesh[] = [];
  private nebulaUniforms: {
    uTime: { value: number };
    uOpacity: { value: number };
    uFlashBoost: { value: number };
  };

  private heroStars: HeroStarBirth[] = [];
  private accretionParticles: AccretionParticle[] = [];
  private accretionPoints: THREE.Points | null = null;
  private accretionPosArr: Float32Array | null = null;

  private minorStars: THREE.Points | null = null;
  private minorStarCount = 72;
  private minorThresholds: Float32Array = new Float32Array(72);

  private constellations: THREE.LineSegments | null = null;
  private ignitionLight: THREE.PointLight | null = null;

  // Dedicated 3D Geometric Text ("I LOVE YOU" + "YOU ARE THE BEST")
  private textContainerGroup = new THREE.Group();
  private topTextMeshes: THREE.Mesh[] = [];
  private mainTextMeshes: THREE.Mesh[] = [];
  private textMat: THREE.MeshPhysicalMaterial | null = null;
  private textFrontLight: THREE.PointLight | null = null;
  private textRimLight: THREE.PointLight | null = null;
  private textContrastSprite: THREE.Sprite | null = null;

  private dustFocusPulse = 0;
  private highlightConstellations = false;
  private currentProgress = 0;
  private cameraAngleIdx = 0;
  private readonly cameraAngleLabels = [
    'Nebula Cradle',
    'Protostar Close',
    'Constellation Sky',
  ] as const;

  constructor(song: SongItem) {
    this.song = song;
    this.rootGroup.name = 'experience_stellar_nursery';
    this.nebulaUniforms = {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uFlashBoost: { value: 0 },
    };
  }

  public enter(handles: ExperienceSceneHandles): void {
    this.glowTexture = createSoftGlowTexture(128);
    this.glowTexture.userData.sharedAsset = false;

    // 1. Swirling 3D Layered Gas & Dust Nebulae (FBM Shader Clouds behind the text)
    const nebulaShaderMat = new THREE.ShaderMaterial({
      uniforms: this.nebulaUniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        uniform float uFlashBoost;
        varying vec2 vUv;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.52;
          mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
          for (int i = 0; i < 5; i++) {
            v += a * noise(p);
            p = rot * p * 2.02 + vec2(1.3, -0.9);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec2 p = vUv - 0.5;
          float dist = length(p);
          float radialMask = smoothstep(0.50, 0.12, dist);
          if (radialMask <= 0.002) discard;

          float ang = atan(p.y, p.x);
          vec2 swirlUv = vec2(
            p.x * cos(dist * 2.4 - uTime * 0.07) - p.y * sin(dist * 2.4 - uTime * 0.07),
            p.x * sin(dist * 2.4 - uTime * 0.07) + p.y * cos(dist * 2.4 - uTime * 0.07)
          );

          float n1 = fbm(swirlUv * 5.0 + vec2(uTime * 0.03, -uTime * 0.02));
          float n2 = fbm(swirlUv * 8.2 - vec2(uTime * 0.025, ang * 0.15));
          float wisps = smoothstep(0.30, 0.80, n1 * 0.65 + n2 * 0.45);

          vec3 cDeepBlue = vec3(0.11, 0.20, 0.52);
          vec3 cViolet   = vec3(0.45, 0.20, 0.68);
          vec3 cRose     = vec3(0.78, 0.34, 0.54);
          vec3 cGold     = vec3(0.92, 0.68, 0.36);

          vec3 col = mix(cDeepBlue, cViolet, smoothstep(0.25, 0.72, n1));
          col = mix(col, cRose, smoothstep(0.45, 0.85, n2));
          col = mix(col, cGold, smoothstep(0.58, 0.92, n1 * n2 * 1.9) * (0.5 + uFlashBoost * 0.6));

          float alpha = wisps * radialMask * uOpacity * (0.85 + uFlashBoost * 0.25);
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });

    const cloudConfigs = [
      { pos: [-18, 13, -38], scale: 42, rotY: 0.35 },
      { pos: [17, 14, -44], scale: 46, rotY: -0.4 },
      { pos: [0, 17, -56], scale: 58, rotY: 0.1 },
    ];

    const cloudGeo = new THREE.PlaneGeometry(1, 1, 1, 1);
    cloudConfigs.forEach((cfg) => {
      const m = new THREE.Mesh(cloudGeo, nebulaShaderMat);
      m.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
      m.scale.setScalar(cfg.scale);
      m.rotation.y = cfg.rotY;
      this.nebulaPlanes.push(m);
      this.rootGroup.add(m);
    });

    // 2. Hero Stellar Nurseries (11 staggered star births framing the sky around the 3D text)
    const heroCoords: [number, number, number][] = [
      [-15, 13.5, -24],
      [-6, 15.8, -28],
      [6, 15.6, -26],
      [16, 13.0, -23],
      [-19, 8.5, -27],
      [18, 8.2, -25],
      [-11, 6.2, -23],
      [11, 6.0, -22],
      [0, 13.8, -24],
      [-17, 15.8, -25],
      [17, 15.8, -25],
    ];
    const spectralTints = [
      new THREE.Color(0xffe9b5),
      new THREE.Color(0xaed4ff),
      new THREE.Color(0xffcad4),
      new THREE.Color(0xffda85),
      new THREE.Color(0xdcc0fc),
    ];

    const coreGeo = new THREE.SphereGeometry(0.4, 16, 16);
    const shockGeo = new THREE.RingGeometry(0.75, 1.0, 48);
    const spikeGeo = new THREE.PlaneGeometry(0.14, 3.4);

    const heroCount = heroCoords.length;
    const particlesPerHero = 38;
    const totalAccretion = heroCount * particlesPerHero;
    this.accretionPosArr = new Float32Array(totalAccretion * 3);
    const accretionCols = new Float32Array(totalAccretion * 3);
    const constCoords: number[] = [];

    for (let i = 0; i < heroCount; i++) {
      const [hx, hy, hz] = heroCoords[i];
      const center = new THREE.Vector3(hx, hy, hz);
      const finalColor = spectralTints[i % spectralTints.length];

      const sGroup = new THREE.Group();
      sGroup.position.copy(center);

      const coreMat = new THREE.MeshBasicMaterial({
        color: finalColor.clone(),
        transparent: true,
        opacity: 0,
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      sGroup.add(coreMesh);

      const coronaSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTexture,
          color: finalColor.clone(),
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      coronaSprite.scale.setScalar(3.2);
      sGroup.add(coronaSprite);

      const spikesGroup = new THREE.Group();
      const spikeMat = new THREE.MeshBasicMaterial({
        map: this.glowTexture,
        color: 0xfff5dc,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const spikeV = new THREE.Mesh(spikeGeo, spikeMat);
      const spikeH = new THREE.Mesh(spikeGeo, spikeMat);
      spikeH.rotation.z = Math.PI / 2;
      spikesGroup.add(spikeV, spikeH);
      sGroup.add(spikesGroup);

      const shockwaveRing = new THREE.Mesh(
        shockGeo,
        new THREE.MeshBasicMaterial({
          color: finalColor,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      sGroup.add(shockwaveRing);

      this.rootGroup.add(sGroup);

      this.heroStars.push({
        group: sGroup,
        center,
        coreMesh,
        coronaSprite,
        spikesGroup,
        shockwaveRing,
        finalColor,
        birthStart: 0.04 + (i / heroCount) * 0.62,
        birthSpan: 0.24,
        baseScale: 0.8 + (i % 3) * 0.25,
        twinkleOffset: i * 1.37,
      });

      for (let p = 0; p < particlesPerHero; p++) {
        const idx = i * particlesPerHero + p;
        const angle = (p / particlesPerHero) * Math.PI * 2 + Math.random() * 0.5;
        const radius = 1.6 + Math.random() * 4.2;
        this.accretionParticles.push({
          starIdx: i,
          baseAngle: angle,
          baseRadius: radius,
          yOffset: (Math.random() - 0.5) * 2.0,
          orbitSpeed: 1.4 + Math.random() * 1.8,
          tilt: (Math.random() - 0.5) * 0.7,
        });

        accretionCols[idx * 3] = finalColor.r;
        accretionCols[idx * 3 + 1] = finalColor.g;
        accretionCols[idx * 3 + 2] = finalColor.b;
      }

      if (i > 0 && i % 3 !== 0) {
        const prev = heroCoords[i - 1];
        constCoords.push(prev[0], prev[1], prev[2], hx, hy, hz);
      }
    }

    const accGeo = new THREE.BufferGeometry();
    accGeo.setAttribute('position', new THREE.BufferAttribute(this.accretionPosArr, 3));
    accGeo.setAttribute('color', new THREE.BufferAttribute(accretionCols, 3));
    this.accretionPoints = new THREE.Points(
      accGeo,
      new THREE.PointsMaterial({
        map: this.glowTexture,
        size: 0.55,
        vertexColors: true,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.accretionPoints.frustumCulled = false;
    this.rootGroup.add(this.accretionPoints);

    // 3. Nascent Background Stars Joining the Starfield
    const minorPos = new Float32Array(this.minorStarCount * 3);
    const minorCol = new Float32Array(this.minorStarCount * 3);
    for (let i = 0; i < this.minorStarCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 24 + Math.random() * 52;
      minorPos[i * 3] = Math.cos(a) * r;
      minorPos[i * 3 + 1] = 6 + Math.random() * 28;
      minorPos[i * 3 + 2] = Math.sin(a) * r - 12;

      const tint = spectralTints[i % spectralTints.length];
      minorCol[i * 3] = tint.r;
      minorCol[i * 3 + 1] = tint.g;
      minorCol[i * 3 + 2] = tint.b;
      this.minorThresholds[i] = 0.08 + (i / this.minorStarCount) * 0.78;
    }

    const minorGeo = new THREE.BufferGeometry();
    minorGeo.setAttribute('position', new THREE.BufferAttribute(minorPos, 3));
    minorGeo.setAttribute('color', new THREE.BufferAttribute(minorCol, 3));
    minorGeo.setDrawRange(0, 0);
    this.minorStars = new THREE.Points(
      minorGeo,
      new THREE.PointsMaterial({
        map: this.glowTexture,
        size: 0.95,
        vertexColors: true,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.rootGroup.add(this.minorStars);

    // 4. Subtle Constellation Links
    const constGeo = new THREE.BufferGeometry();
    constGeo.setAttribute('position', new THREE.Float32BufferAttribute(constCoords, 3));
    constGeo.setDrawRange(0, 0);
    this.constellations = new THREE.LineSegments(
      constGeo,
      new THREE.LineBasicMaterial({
        color: 0xe6c373,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      })
    );
    this.rootGroup.add(this.constellations);

    // 5. Dynamic Starbirth Illumination Light
    this.ignitionLight = new THREE.PointLight(0xffd166, 0, 85);
    this.ignitionLight.position.set(0, 14, -22);
    this.rootGroup.add(this.ignitionLight);

    // 6. Crystal-Clear Luminous Extruded 3D Text ("I LOVE YOU" & "YOU ARE THE BEST")
    this.textMat = new THREE.MeshPhysicalMaterial({
      color: 0xfff2d6,
      emissive: 0xd98a2b,
      emissiveIntensity: 0.40,
      roughness: 0.20,
      metalness: 0.26,
      clearcoat: 0.55,
      clearcoatRoughness: 0.18,
    });

    this.textContrastSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTexture,
        color: 0x09061d,
        transparent: true,
        opacity: 0,
        blending: THREE.NormalBlending,
        depthWrite: false,
      })
    );
    this.textContrastSprite.position.set(0, 10.2, -14.8);
    this.textContrastSprite.scale.set(24, 10.5, 1);
    this.rootGroup.add(this.textContrastSprite);

    const topRes = create3DTextGroup('I LOVE YOU', this.textMat, 1.22, 0.16);
    topRes.group.position.set(0, 11.5, -12.0);
    topRes.letterMeshes.forEach((m) => {
      m.userData.baseY = m.position.y;
      m.scale.setScalar(0.001);
    });
    this.topTextMeshes = topRes.letterMeshes;
    this.textContainerGroup.add(topRes.group);

    const mainRes = create3DTextGroup('YOU ARE THE BEST', this.textMat, 1.04, 0.14);
    mainRes.group.position.set(0, 8.95, -11.2);
    mainRes.letterMeshes.forEach((m) => {
      m.userData.baseY = m.position.y;
      m.scale.setScalar(0.001);
    });
    this.mainTextMeshes = mainRes.letterMeshes;
    this.textContainerGroup.add(mainRes.group);

    this.textFrontLight = new THREE.PointLight(0xffeec4, 2.8, 36);
    this.textFrontLight.position.set(3.2, 13.2, -4.5);
    this.textContainerGroup.add(this.textFrontLight);

    this.textRimLight = new THREE.PointLight(0xff8fab, 1.6, 32);
    this.textRimLight.position.set(-6.5, 9.2, -7.2);
    this.textContainerGroup.add(this.textRimLight);

    this.rootGroup.add(this.textContainerGroup);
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
      camera,
      renderer,
      celestialSystem,
      playerPosRef,
    } = handles;

    this.currentProgress = songProgress;
    this.dustFocusPulse = Math.max(0, this.dustFocusPulse - delta * 0.62);
    const playerShiftX = THREE.MathUtils.clamp(playerPosRef.current.x * 0.045, -0.7, 0.7);
    const playerShiftZ = THREE.MathUtils.clamp(playerPosRef.current.z * 0.045, -0.7, 0.7);

    const newbornLightLift = THREE.MathUtils.clamp(songProgress * 1.1, 0, 1);
    fog.color.copy(baseline.fogColor).lerp(_nurseryFog, transitionAlpha);
    ambientLight.color.copy(baseline.ambientColor).lerp(_nurseryAmbient, transitionAlpha);
    ambientLight.intensity = THREE.MathUtils.lerp(
      baseline.ambientIntensity,
      0.68 + newbornLightLift * 0.28,
      transitionAlpha
    );
    hemiLight.color.copy(baseline.hemiSkyColor).lerp(_nurseryHemiSky, transitionAlpha);
    hemiLight.groundColor.copy(baseline.hemiGroundColor).lerp(_nurseryHemiGround, transitionAlpha);
    sunLight.color.copy(baseline.sunColor).lerp(_nurserySun, transitionAlpha);
    sunLight.intensity = THREE.MathUtils.lerp(
      baseline.sunIntensity,
      1.16 + newbornLightLift * 0.32,
      transitionAlpha
    );
    cyanLight.color.copy(baseline.cyanLightColor).lerp(_nurseryCyan, transitionAlpha);
    pinkLight.color.copy(baseline.pinkLightColor).lerp(_nurseryPink, transitionAlpha);

    const islandMat = islandMesh.material as THREE.MeshStandardMaterial;
    islandMat.color.copy(baseline.islandColor).lerp(_nurseryIsland, transitionAlpha);
    const pathMat = pathMesh.material as THREE.MeshStandardMaterial;
    pathMat.color.copy(baseline.pathColor).lerp(_nurseryPath, transitionAlpha);

    celestialSystem?.blendModulation(transitionAlpha, {
      starBrightness: 0.94 + newbornLightLift * 0.36 + this.dustFocusPulse * 0.25 + beatPulse * 0.06,
      nebulaOpacity: 0.52 + this.dustFocusPulse * 0.16,
      constellationOpacity: this.highlightConstellations ? 1.35 : 0.75,
      nebulaA: _nebulaColA,
      nebulaB: _nebulaColB,
      nebulaC: _nebulaColC,
    });

    // Update Hero Star Births
    let peakFlashTotal = 0;
    for (let i = 0; i < this.heroStars.length; i++) {
      const hs = this.heroStars[i];
      const localP = THREE.MathUtils.clamp((songProgress - hs.birthStart) / hs.birthSpan, 0, 2.5);

      const coreMat = hs.coreMesh.material as THREE.MeshBasicMaterial;
      const coronaMat = hs.coronaSprite.material as THREE.SpriteMaterial;
      const shockMat = hs.shockwaveRing.material as THREE.MeshBasicMaterial;
      const spikeChild = hs.spikesGroup.children[0] as THREE.Mesh;
      const spikeMat = spikeChild.material as THREE.MeshBasicMaterial;

      hs.shockwaveRing.lookAt(camera.position);
      hs.spikesGroup.lookAt(camera.position);

      if (localP <= 0.001) {
        coreMat.opacity = 0;
        coronaMat.opacity = 0;
        shockMat.opacity = 0;
        spikeMat.opacity = 0;
        hs.coreMesh.scale.setScalar(0.01);
        continue;
      }

      if (localP < 0.44) {
        const collapseT = localP / 0.44;
        const heat = collapseT * collapseT;
        _tmpColor.copy(_emberColor).lerp(hs.finalColor, heat);
        coreMat.color.copy(_tmpColor);
        coreMat.opacity = heat * 0.9 * transitionAlpha;
        hs.coreMesh.scale.setScalar((0.35 + heat * 0.72) * hs.baseScale);

        coronaMat.color.copy(_tmpColor);
        coronaMat.opacity = heat * 0.5 * transitionAlpha;
        hs.coronaSprite.scale.setScalar((1.6 + heat * 2.8) * hs.baseScale);

        shockMat.opacity = 0;
        spikeMat.opacity = 0;
      } else if (localP < 0.72) {
        const burstT = (localP - 0.44) / 0.28;
        const flashEnv = Math.sin(burstT * Math.PI);
        peakFlashTotal = Math.max(peakFlashTotal, flashEnv);

        _tmpColor.copy(hs.finalColor).lerp(_ignitionColor, flashEnv * 0.72);
        coreMat.color.copy(_tmpColor);
        coreMat.opacity = transitionAlpha;
        hs.coreMesh.scale.setScalar((1.05 + flashEnv * 0.95) * hs.baseScale);

        coronaMat.color.copy(_tmpColor);
        coronaMat.opacity = (0.58 + flashEnv * 0.28) * transitionAlpha;
        hs.coronaSprite.scale.setScalar((3.8 + flashEnv * 5.2) * hs.baseScale);

        spikeMat.opacity = flashEnv * 1.15 * transitionAlpha;
        hs.spikesGroup.scale.setScalar((0.75 + flashEnv * 1.25) * hs.baseScale);
        hs.spikesGroup.rotation.z = elapsed * 0.25 + hs.twinkleOffset;

        const shockScale = 0.6 + burstT * 7.4;
        hs.shockwaveRing.scale.setScalar(shockScale * hs.baseScale);
        shockMat.opacity = (1.0 - burstT) * 0.72 * transitionAlpha;
      } else {
        const settleT = THREE.MathUtils.clamp((localP - 0.72) / 0.3, 0, 1);
        const twinkle = 0.86 + Math.sin(elapsed * 2.4 + hs.twinkleOffset) * 0.14;

        coreMat.color.copy(hs.finalColor);
        coreMat.opacity = transitionAlpha;
        hs.coreMesh.scale.setScalar(THREE.MathUtils.lerp(1.15, 0.88, settleT) * hs.baseScale * twinkle);

        coronaMat.color.copy(hs.finalColor);
        coronaMat.opacity = 0.72 * twinkle * transitionAlpha;
        hs.coronaSprite.scale.setScalar(THREE.MathUtils.lerp(4.8, 3.6, settleT) * hs.baseScale * twinkle);

        spikeMat.opacity = 0.38 * twinkle * transitionAlpha;
        hs.spikesGroup.scale.setScalar(0.68 * hs.baseScale * twinkle);
        shockMat.opacity = 0;
      }
    }

    // Update Accretion -> Dispersal Dust Particles
    if (this.accretionPoints && this.accretionPosArr) {
      for (let i = 0; i < this.accretionParticles.length; i++) {
        const ap = this.accretionParticles[i];
        const hs = this.heroStars[ap.starIdx];
        const localP = THREE.MathUtils.clamp((songProgress - hs.birthStart) / hs.birthSpan, 0, 1.5);

        let radialMult = 1.0;
        if (localP < 0.44) {
          radialMult = THREE.MathUtils.lerp(1.25, 0.18, localP / 0.44);
        } else {
          const dispT = THREE.MathUtils.clamp((localP - 0.44) / 0.65, 0, 1);
          radialMult = THREE.MathUtils.lerp(0.22, 1.9, dispT);
        }

        const pullFactor = 1.0 - this.dustFocusPulse * 0.42;
        const r = ap.baseRadius * radialMult * pullFactor;
        const spinBoost =
          (localP < 0.44 ? 1.0 + (localP / 0.44) * 2.4 : 0.65) + this.dustFocusPulse * 2.2;
        const angle = ap.baseAngle + elapsed * ap.orbitSpeed * spinBoost;

        this.accretionPosArr[i * 3] = hs.center.x + Math.cos(angle) * r + playerShiftX;
        this.accretionPosArr[i * 3 + 1] =
          hs.center.y +
          ap.yOffset * Math.min(1.1, radialMult) +
          Math.sin(angle * 2) * ap.tilt * r * 0.2;
        this.accretionPosArr[i * 3 + 2] = hs.center.z + Math.sin(angle) * r + playerShiftZ;
      }
      this.accretionPoints.geometry.attributes.position.needsUpdate = true;
      (this.accretionPoints.material as THREE.PointsMaterial).opacity =
        Math.min(1, (0.82 + this.dustFocusPulse * 0.18) * transitionAlpha);
    }

    if (this.minorStars) {
      let revealedCount = 0;
      while (
        revealedCount < this.minorStarCount &&
        songProgress >= this.minorThresholds[revealedCount]
      ) {
        revealedCount++;
      }
      this.minorStars.geometry.setDrawRange(0, revealedCount);
      (this.minorStars.material as THREE.PointsMaterial).opacity =
        (0.86 + beatPulse * 0.12) * transitionAlpha;
    }

    if (this.constellations) {
      const totalVerts = this.constellations.geometry.attributes.position.count;
      const revealed = this.highlightConstellations
        ? totalVerts
        : Math.floor(THREE.MathUtils.clamp((songProgress - 0.25) * 1.4, 0, 1) * (totalVerts / 2)) * 2;
      this.constellations.geometry.setDrawRange(0, revealed);
      (this.constellations.material as THREE.LineBasicMaterial).opacity =
        (this.highlightConstellations ? 0.78 : 0.34 + this.dustFocusPulse * 0.26) * transitionAlpha;
    }

    this.nebulaUniforms.uTime.value = elapsed;
    this.nebulaUniforms.uOpacity.value = 0.52 * transitionAlpha;
    this.nebulaUniforms.uFlashBoost.value = Math.min(1.4, peakFlashTotal + this.dustFocusPulse * 0.65);

    if (this.ignitionLight) {
      this.ignitionLight.intensity =
        (1.0 + peakFlashTotal * 2.2 + this.dustFocusPulse * 1.6 + newbornLightLift * 0.9) * transitionAlpha;
    }

    // Update 3D Geometric Text ("I LOVE YOU" / "YOU ARE THE BEST") with brisk luminous reveal
    if (this.textMat) {
      this.textMat.emissiveIntensity = 0.38 + Math.sin(elapsed * 2.0) * 0.06 + peakFlashTotal * 0.12;
    }
    if (this.textFrontLight) {
      this.textFrontLight.intensity = (2.8 + peakFlashTotal * 0.6) * transitionAlpha;
    }
    if (this.textRimLight) {
      this.textRimLight.intensity = 1.6 * transitionAlpha;
    }
    if (this.textContrastSprite) {
      (this.textContrastSprite.material as THREE.SpriteMaterial).opacity =
        0.44 * THREE.MathUtils.smoothstep(songProgress, 0.0, 0.05) * transitionAlpha;
    }
    this.textContainerGroup.scale.setScalar(Math.max(0.001, transitionAlpha));

    const topCount = Math.max(1, this.topTextMeshes.length);
    for (let i = 0; i < this.topTextMeshes.length; i++) {
      const m = this.topTextMeshes[i];
      const charStart = (i / topCount) * 0.04;
      const charT = THREE.MathUtils.smoothstep(songProgress, charStart, charStart + 0.035);
      const lift = (1 - charT) * -0.42;
      m.scale.setScalar(Math.max(0.001, charT));
      m.position.y = (m.userData.baseY as number) + lift + Math.sin(elapsed * 1.8 + i * 0.45) * 0.045 * charT;
    }

    const mainCount = Math.max(1, this.mainTextMeshes.length);
    for (let i = 0; i < this.mainTextMeshes.length; i++) {
      const m = this.mainTextMeshes[i];
      const charStart = 0.04 + (i / mainCount) * 0.06;
      const charT = THREE.MathUtils.smoothstep(songProgress, charStart, charStart + 0.04);
      const lift = (1 - charT) * -0.38;
      m.scale.setScalar(Math.max(0.001, charT));
      m.position.y = (m.userData.baseY as number) + lift + Math.sin(elapsed * 1.6 + i * 0.32 + 1.2) * 0.038 * charT;
    }

    renderer.toneMappingExposure = THREE.MathUtils.lerp(
      baseline.exposure,
      0.98 + peakFlashTotal * 0.06,
      transitionAlpha
    );
  }

  public getCameraOverride(handles: ExperienceSceneHandles): CameraOverrideTarget | null {
    // Automatically scale camera distance cleanly on narrow viewports so full text never clips
    const aspectScale = Math.max(1.0, 1.45 / Math.max(0.55, handles.camera.aspect));
    const camZ = -11.2 + 23.8 * aspectScale;
    if (this.cameraAngleIdx === 1) {
      _camGoalPos.set(-6.5, 11.4, camZ - 3.6);
      _camGoalLook.set(0, 10.6, -15.5);
    } else if (this.cameraAngleIdx === 2) {
      _camGoalPos.set(0, 5.4, camZ + 4.5);
      _camGoalLook.set(0, 12.2, -20.0);
    } else {
      _camGoalPos.set(0, 10.2, camZ);
      _camGoalLook.set(0, 10.1, -13.5);
    }
    return {
      position: _camGoalPos,
      lookAt: _camGoalLook,
      weight: 1.0,
    };
  }

  public onInteract(): boolean {
    this.dustFocusPulse = 1.0;
    const harmonic = this.currentProgress > 0.55 ? 1.32 : 1.08;
    audioEngine.playInteractionChime(harmonic);
    return true;
  }

  public onSecondaryInteract(): boolean {
    this.highlightConstellations = !this.highlightConstellations;
    audioEngine.playInteractionChime(this.highlightConstellations ? 1.25 : 0.92);
    return true;
  }

  public cycleCameraAngle(): boolean {
    this.cameraAngleIdx = (this.cameraAngleIdx + 1) % this.cameraAngleLabels.length;
    audioEngine.playInteractionChime(1.04);
    return true;
  }

  public getCameraModeLabel(): string {
    return this.cameraAngleLabels[this.cameraAngleIdx];
  }

  public getContextualPrompt(): ExperiencePromptInfo {
    const label =
      this.currentProgress < 0.45
        ? 'Gather Starlight Dust'
        : this.currentProgress < 0.78
          ? 'Pulse Ignition Shimmer'
          : 'Chime Constellations';
    return {
      label,
      objectName: 'Stellar Nursery',
      keyHint: 'E',
      secondaryLabel: this.highlightConstellations ? 'Soften Star Threads' : 'Trace Constellations',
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
    this.nebulaPlanes = [];
    this.heroStars = [];
    this.accretionParticles = [];
    this.accretionPoints = null;
    this.accretionPosArr = null;
    this.minorStars = null;
    this.constellations = null;
    this.ignitionLight = null;
    this.topTextMeshes = [];
    this.mainTextMeshes = [];
    this.textMat = null;
    this.textFrontLight = null;
    this.textRimLight = null;
    this.textContrastSprite = null;
  }
}
