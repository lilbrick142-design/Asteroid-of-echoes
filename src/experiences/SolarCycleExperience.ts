import * as THREE from 'three';
import { SongItem } from '../types';
import {
  CameraOverrideTarget,
  ExperienceFrameState,
  ExperienceSceneHandles,
  ISongExperience,
} from './types';
import { disposeObject3DTree } from './utils/proceduralShapes';

// Pre-allocated colors for continuous sunrise -> midday -> sunset -> twilight interpolation
const _sunriseSkyTop = new THREE.Color(0x1e2b5e);
const _sunriseSkyHorizon = new THREE.Color(0xf49778);
const _middaySkyTop = new THREE.Color(0x1b63b8);
const _middaySkyHorizon = new THREE.Color(0x7cc6e8);
const _sunsetSkyTop = new THREE.Color(0x2f1652);
const _sunsetSkyHorizon = new THREE.Color(0xd9367a);
const _sunsetMidGlow = new THREE.Color(0xe67322);
const _duskSkyTop = new THREE.Color(0x0b0720);
const _duskSkyHorizon = new THREE.Color(0x3a163c);

const _tmpTop = new THREE.Color();
const _tmpHorizon = new THREE.Color();
const _tmpFog = new THREE.Color();
const _tmpSunCol = new THREE.Color();
const _tmpIslandCol = new THREE.Color();
const _tmpCloudCol = new THREE.Color();

const _camGoalPos = new THREE.Vector3();
const _camGoalLook = new THREE.Vector3();

interface CloudCluster {
  group: THREE.Group;
  baseAngle: number;
  radius: number;
  height: number;
  speed: number;
  scale: number;
  materials: THREE.MeshStandardMaterial[];
}

export class SolarCycleExperience implements ISongExperience {
  public readonly song: SongItem;
  public readonly rootGroup = new THREE.Group();

  private skyDomeMat: THREE.ShaderMaterial | null = null;
  private sunGroup = new THREE.Group();
  private sunSurfaceMat: THREE.ShaderMaterial | null = null;
  private lightRays: THREE.Mesh[] = [];
  private clouds: CloudCluster[] = [];
  private solarMotes: THREE.Points | null = null;
  private distantPlanet: THREE.Mesh | null = null;

  constructor(song: SongItem) {
    this.song = song;
    this.rootGroup.name = 'experience_solar_cycle';
  }

  public enter(handles: ExperienceSceneHandles): void {
    // 1. Atmospheric Gradient Sky Dome (blends scattering with sun altitude)
    const skyGeo = new THREE.SphereGeometry(220, 32, 24);
    this.skyDomeMat = new THREE.ShaderMaterial({
      uniforms: {
        uTopColor: { value: new THREE.Color(0x1e2b5e) },
        uHorizonColor: { value: new THREE.Color(0xf49778) },
        uSunDir: { value: new THREE.Vector3(0, 0.2, -1) },
        uAlpha: { value: 0 },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform float uAlpha;
        varying vec3 vWorldDir;

        void main() {
          float h = clamp(vWorldDir.y * 0.8 + 0.25, 0.0, 1.0);
          vec3 sky = mix(uHorizonColor, uTopColor, pow(h, 0.72));
          float sunAlign = max(0.0, dot(normalize(vWorldDir), normalize(uSunDir)));
          sky += uHorizonColor * pow(sunAlign, 10.0) * 0.48;
          gl_FragColor = vec4(sky, uAlpha * 0.88);
        }
      `,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
    });
    const skyDome = new THREE.Mesh(skyGeo, this.skyDomeMat);
    this.rootGroup.add(skyDome);

    // 2. Detailed Textured 3D Sun (Convection Granulation + Sunspots + Limb Darkening)
    const sunCoreGeo = new THREE.SphereGeometry(6.8, 40, 40);
    this.sunSurfaceMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uCoreColor: { value: new THREE.Color(0xfcd98a) },
        uGlowColor: { value: new THREE.Color(0xe66418) },
      },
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
        uniform vec3 uCoreColor;
        uniform vec3 uGlowColor;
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

        float fbm(vec3 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p = p * 2.1 + vec3(0.11, -0.14, 0.09);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 np = normalize(vLocal) * 4.5;
          float granules = fbm(np + vec3(uTime * 0.14, -uTime * 0.09, uTime * 0.07));
          float fineCells = fbm(np * 2.6 - vec3(uTime * 0.22, 0.2, 0.0));
          float sunspots = smoothstep(0.66, 0.84, fbm(np * 0.72 + vec3(0.0, uTime * 0.04, 0.0)));

          float ndv = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
          float limbDark = pow(ndv, 0.42);

          float plasma = clamp(granules * 0.65 + fineCells * 0.45 - sunspots * 0.52, 0.05, 1.0);
          vec3 col = mix(uGlowColor * 0.58, uCoreColor, plasma);
          col *= mix(0.48, 1.02, limbDark);

          gl_FragColor = vec4(clamp(col, 0.0, 1.05), 1.0);
        }
      `,
    });
    this.sunGroup.add(new THREE.Mesh(sunCoreGeo, this.sunSurfaceMat));

    const coronaGeo = new THREE.SphereGeometry(9.0, 24, 24);
    const coronaMat = new THREE.MeshBasicMaterial({
      color: 0xff9f1c,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sunGroup.add(new THREE.Mesh(coronaGeo, coronaMat));

    const rayGeo = new THREE.ConeGeometry(2.4, 24, 8, 1, true);
    rayGeo.translate(0, 12, 0);
    for (let i = 0; i < 8; i++) {
      const rayMat = new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ray = new THREE.Mesh(rayGeo, rayMat);
      ray.rotation.z = (i / 8) * Math.PI * 2;
      ray.rotation.x = 0.15;
      this.lightRays.push(ray);
      this.sunGroup.add(ray);
    }

    this.rootGroup.add(this.sunGroup);

    // 3. Stylized Drifting Clouds catching sunrise/midday/sunset tints
    const cloudCount = Number(this.song.experienceParams.cloudClusters) || 14;
    const puffGeo = new THREE.DodecahedronGeometry(1.5, 1);

    for (let i = 0; i < cloudCount; i++) {
      const cGroup = new THREE.Group();
      const mats: THREE.MeshStandardMaterial[] = [];
      const puffCount = 3 + (i % 3);

      for (let p = 0; p < puffCount; p++) {
        const mat = new THREE.MeshStandardMaterial({
          color: 0xf7e4d6,
          emissive: 0xd97d5f,
          emissiveIntensity: 0.18,
          roughness: 0.9,
          transparent: true,
          opacity: 0.72,
        });
        mats.push(mat);
        const puff = new THREE.Mesh(puffGeo, mat);
        puff.position.set((p - 1) * 1.4, Math.sin(p * 1.7) * 0.4, (p % 2) * 0.5);
        puff.scale.set(1.2 - p * 0.12, 0.72, 0.95);
        cGroup.add(puff);
      }

      this.rootGroup.add(cGroup);
      this.clouds.push({
        group: cGroup,
        baseAngle: (i / cloudCount) * Math.PI * 2,
        radius: 25 + (i % 4) * 6,
        height: 4.5 + (i % 5) * 2.4,
        speed: 0.025 + (i % 3) * 0.01,
        scale: 0.9 + (i % 3) * 0.35,
        materials: mats,
      });
    }

    // 4. Distant Celestial Companion Planet
    const planetGeo = new THREE.SphereGeometry(5.5, 24, 24);
    const planetMat = new THREE.MeshStandardMaterial({
      color: 0x6d597a,
      roughness: 0.78,
      metalness: 0.12,
    });
    this.distantPlanet = new THREE.Mesh(planetGeo, planetMat);
    this.distantPlanet.position.set(42, 22, -75);
    this.rootGroup.add(this.distantPlanet);

    // 5. Golden Atmospheric Particles
    const moteCount = 180;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 24;
      motePos[i * 3] = Math.cos(a) * r;
      motePos[i * 3 + 1] = 0.8 + Math.random() * 12;
      motePos[i * 3 + 2] = Math.sin(a) * r;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    this.solarMotes = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({
        color: 0xffd166,
        size: 0.24,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.rootGroup.add(this.solarMotes);

    handles.scene.add(this.rootGroup);
  }

  public update(frame: ExperienceFrameState, handles: ExperienceSceneHandles): void {
    const { delta, elapsed, songProgress, transitionAlpha } = frame;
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

    const t = THREE.MathUtils.clamp(songProgress, 0, 1);

    // Arc angle from East horizon -> Zenith -> West horizon
    const sunAngle = THREE.MathUtils.lerp(-0.08, Math.PI + 0.08, t);
    const orbitR = Number(this.song.experienceParams.sunOrbitRadius) || 68;
    const sunX = -Math.cos(sunAngle) * orbitR;
    const sunY = Math.sin(sunAngle) * (orbitR * 0.52) + 3.5;
    const sunZ = -44 - Math.sin(sunAngle) * 14;

    this.sunGroup.position.set(sunX, sunY, sunZ);
    this.sunGroup.scale.setScalar(Math.max(0.001, transitionAlpha));

    for (let i = 0; i < this.lightRays.length; i++) {
      this.lightRays[i].rotation.z += delta * 0.08;
    }
    if (this.sunSurfaceMat) {
      this.sunSurfaceMat.uniforms.uTime.value = elapsed;
    }

    // Color phases & dynamic star visibility across solar cycle
    let starVis = 0.7;
    if (t < 0.28) {
      const k = t / 0.28;
      _tmpTop.copy(_sunriseSkyTop).lerp(_middaySkyTop, k);
      _tmpHorizon.copy(_sunriseSkyHorizon).lerp(_middaySkyHorizon, k);
      _tmpSunCol.setHex(0xffb36b).lerp(new THREE.Color(0xfff1c9), k);
      _tmpCloudCol.setHex(0xffcdb2).lerp(new THREE.Color(0xf2f4f8), k);
      starVis = THREE.MathUtils.lerp(0.68, 0.14, k);
    } else if (t < 0.62) {
      const k = (t - 0.28) / 0.34;
      _tmpTop.copy(_middaySkyTop).lerp(_sunsetSkyTop, k * 0.35);
      _tmpHorizon.copy(_middaySkyHorizon).lerp(_sunsetMidGlow, k * 0.55);
      _tmpSunCol.setHex(0xfff1c9).lerp(new THREE.Color(0xffbe55), k);
      _tmpCloudCol.setHex(0xf2f4f8).lerp(new THREE.Color(0xffd6a5), k);
      starVis = THREE.MathUtils.lerp(0.14, 0.28, k);
    } else if (t < 0.9) {
      const k = (t - 0.62) / 0.28;
      _tmpTop.copy(_middaySkyTop).lerp(_sunsetSkyTop, 0.35 + k * 0.65);
      _tmpHorizon.copy(_sunsetMidGlow).lerp(_sunsetSkyHorizon, k);
      _tmpSunCol.setHex(0xffbe55).lerp(new THREE.Color(0xff5d8f), k);
      _tmpCloudCol.setHex(0xffd6a5).lerp(new THREE.Color(0xff8fab), k);
      starVis = THREE.MathUtils.lerp(0.28, 1.05, k);
    } else {
      const k = (t - 0.9) / 0.1;
      _tmpTop.copy(_sunsetSkyTop).lerp(_duskSkyTop, k);
      _tmpHorizon.copy(_sunsetSkyHorizon).lerp(_duskSkyHorizon, k);
      _tmpSunCol.setHex(0xff5d8f).lerp(new THREE.Color(0x9d4edd), k);
      _tmpCloudCol.setHex(0xff8fab).lerp(new THREE.Color(0x6d597a), k);
      starVis = THREE.MathUtils.lerp(1.05, 1.28, k);
    }

    if (this.sunSurfaceMat) {
      this.sunSurfaceMat.uniforms.uCoreColor.value.copy(_tmpSunCol);
      this.sunSurfaceMat.uniforms.uGlowColor.value.copy(_tmpHorizon);
    }

    if (this.skyDomeMat) {
      this.skyDomeMat.uniforms.uTopColor.value.copy(_tmpTop);
      this.skyDomeMat.uniforms.uHorizonColor.value.copy(_tmpHorizon);
      this.skyDomeMat.uniforms.uSunDir.value.set(sunX, sunY, sunZ).normalize();
      this.skyDomeMat.uniforms.uAlpha.value = transitionAlpha;
    }

    // Dynamic star visibility & twilight constellations responding to solar altitude
    celestialSystem?.blendModulation(transitionAlpha, {
      starBrightness: starVis * 1.18,
      nebulaOpacity: 0.30 + starVis * 0.32,
      constellationOpacity: THREE.MathUtils.clamp(starVis * 1.2, 0.25, 1.25),
    });

    // Dynamic asteroid lighting tracking the 3D sun position
    _tmpFog.copy(baseline.fogColor).lerp(_tmpHorizon, transitionAlpha * 0.45);
    fog.color.copy(_tmpFog);

    sunLight.position.lerpVectors(baseline.sunPosition, this.sunGroup.position, transitionAlpha);
    sunLight.color.copy(baseline.sunColor).lerp(_tmpSunCol, transitionAlpha);
    sunLight.intensity = THREE.MathUtils.lerp(
      baseline.sunIntensity,
      0.95 + Math.max(0, Math.sin(sunAngle)) * 0.55,
      transitionAlpha
    );

    ambientLight.color.copy(baseline.ambientColor).lerp(_tmpTop, transitionAlpha);
    ambientLight.intensity = THREE.MathUtils.lerp(
      baseline.ambientIntensity,
      0.34 + Math.max(0, Math.sin(sunAngle)) * 0.2,
      transitionAlpha
    );
    hemiLight.color.copy(baseline.hemiSkyColor).lerp(_tmpHorizon, transitionAlpha);
    hemiLight.groundColor.copy(baseline.hemiGroundColor).lerp(_tmpTop, transitionAlpha * 0.6);
    cyanLight.color.copy(baseline.cyanLightColor).lerp(_tmpHorizon, transitionAlpha);
    pinkLight.color.copy(baseline.pinkLightColor).lerp(_tmpSunCol, transitionAlpha);

    const islandMat = islandMesh.material as THREE.MeshStandardMaterial;
    _tmpIslandCol.setHex(0x42324f).lerp(_tmpHorizon, 0.22);
    islandMat.color.copy(baseline.islandColor).lerp(_tmpIslandCol, transitionAlpha);

    const pathMat = pathMesh.material as THREE.MeshStandardMaterial;
    pathMat.color.copy(baseline.pathColor).lerp(_tmpSunCol, transitionAlpha);

    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      const angle = c.baseAngle + elapsed * c.speed;
      c.group.position.set(
        Math.cos(angle) * c.radius,
        c.height + Math.sin(elapsed * 0.45 + i) * 0.35,
        Math.sin(angle) * c.radius
      );
      c.group.lookAt(0, c.height, 0);
      c.group.scale.setScalar(Math.max(0.001, c.scale * transitionAlpha));

      for (let m = 0; m < c.materials.length; m++) {
        c.materials[m].color.copy(_tmpCloudCol);
        c.materials[m].emissive.copy(_tmpHorizon);
        c.materials[m].opacity = 0.72 * transitionAlpha;
      }
    }

    if (this.distantPlanet) {
      this.distantPlanet.scale.setScalar(Math.max(0.001, transitionAlpha));
      this.distantPlanet.rotation.y = elapsed * 0.05;
    }

    if (this.solarMotes) {
      this.solarMotes.rotation.y = elapsed * 0.04;
      (this.solarMotes.material as THREE.PointsMaterial).color.copy(_tmpSunCol);
      (this.solarMotes.material as THREE.PointsMaterial).opacity = 0.56 * transitionAlpha;
    }

    renderer.toneMappingExposure = THREE.MathUtils.lerp(baseline.exposure, 0.96, transitionAlpha);
  }

  public getCameraOverride(): CameraOverrideTarget | null {
    _camGoalPos.set(0, 7.6, 17.5);
    _camGoalLook.set(
      this.sunGroup.position.x * 0.24,
      Math.max(5.5, this.sunGroup.position.y * 0.38),
      -26
    );
    return {
      position: _camGoalPos,
      lookAt: _camGoalLook,
      weight: 1.0,
    };
  }

  public dispose(handles: ExperienceSceneHandles): void {
    handles.scene.remove(this.rootGroup);
    disposeObject3DTree(this.rootGroup);
    this.skyDomeMat = null;
    this.sunSurfaceMat = null;
    this.lightRays = [];
    this.clouds = [];
    this.solarMotes = null;
    this.distantPlanet = null;
  }
}
