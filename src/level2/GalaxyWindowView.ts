import * as THREE from 'three';
import { disposeObject3DTree } from '../experiences/utils/proceduralShapes';
import { HAVEN_BASE_Y, OBS_BAY_CENTER_X, OBS_BAY_CENTER_Z, OBS_BAY_RADIUS } from './layout';

/**
 * Dynamic living galaxy backdrop & multi-frame curved Fresnel window glass
 * visible through the north Panoramic Observation Window of The Memory Deck.
 */
export class GalaxyWindowView {
  public readonly rootGroup = new THREE.Group();
  private readonly nebulaMat: THREE.ShaderMaterial;
  private readonly glassMat: THREE.ShaderMaterial;
  private readonly starPoints: THREE.Points;
  private readonly planetGroup = new THREE.Group();
  private readonly meteorGroup = new THREE.Group();
  private readonly meteors: { mesh: THREE.Mesh; speed: number; phase: number; yBase: number }[] = [];
  private readonly softGlowTex: THREE.CanvasTexture;

  constructor() {
    this.rootGroup.name = 'MemoryDeck_GalaxyWindow';

    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = 64;
    glowCanvas.height = 64;
    const gctx = glowCanvas.getContext('2d')!;
    const grad = gctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.4, 'rgba(175,212,255,0.45)');
    grad.addColorStop(1, 'rgba(120,165,255,0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 64, 64);
    this.softGlowTex = new THREE.CanvasTexture(glowCanvas);

    // 1. Curved Living Nebula Backdrop beyond the north window
    this.nebulaMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uMemoryBoost: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vPos;
        void main() {
          vUv = uv;
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uMemoryBoost;
        varying vec2 vUv;
        varying vec3 vPos;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        float fbm(vec2 p) {
          float s = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            s += a * noise(p);
            p = p * 2.03 + vec2(1.7, 9.2);
            a *= 0.5;
          }
          return s;
        }

        void main() {
          vec2 p = vUv * vec2(4.2, 2.4);
          float drift = uTime * 0.015;
          float n1 = fbm(p + vec2(drift, -drift * 0.6));
          float n2 = fbm(p * 1.6 - vec2(drift * 0.8, drift * 0.4) + n1 * 0.8);

          float band = exp(-pow((vUv.y - 0.52 - 0.14 * sin(vUv.x * 4.5)) * 3.1, 2.0));
          vec3 deepSpace = vec3(0.035, 0.045, 0.085);
          vec3 coolNebula = vec3(0.16, 0.28, 0.48);
          vec3 warmDust = vec3(0.68, 0.42, 0.25);
          vec3 roseDust = vec3(0.42, 0.20, 0.34);

          vec3 col = deepSpace;
          col = mix(col, coolNebula, smoothstep(0.32, 0.85, n1) * (0.45 + band * 0.55));
          col += warmDust * smoothstep(0.45, 0.92, n2) * band * (0.42 + uMemoryBoost * 0.18);
          col += roseDust * smoothstep(0.50, 0.95, n1 * n2 * 1.45) * 0.35;

          // Faint galactic core haze
          float core = exp(-length((vUv - vec2(0.55, 0.54)) * vec2(1.4, 2.8)) * 2.1);
          col += vec3(0.95, 0.78, 0.58) * core * 0.22;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const backdropDome = new THREE.Mesh(
      new THREE.CylinderGeometry(
        68,
        68,
        48,
        48,
        1,
        true,
        Math.PI * 0.52,
        Math.PI * 0.96
      ),
      this.nebulaMat
    );
    backdropDome.position.set(OBS_BAY_CENTER_X, HAVEN_BASE_Y + 8, OBS_BAY_CENTER_Z);
    this.rootGroup.add(backdropDome);

    // 2. Parallax Starfield inside Observation Vista
    const starCount = 460;
    const starPos = new Float32Array(starCount * 3);
    const starCols = new Float32Array(starCount * 3);
    const palette = [
      new THREE.Color(0xeef4ff),
      new THREE.Color(0xb8d4ff),
      new THREE.Color(0xffdcb8),
      new THREE.Color(0xf6c98e),
    ];
    for (let i = 0; i < starCount; i++) {
      const theta = Math.PI * (0.55 + Math.random() * 0.9);
      const r = 34 + Math.random() * 28;
      starPos[i * 3] = OBS_BAY_CENTER_X + Math.sin(theta) * r * (Math.random() > 0.5 ? 1 : -1) * 0.85;
      starPos[i * 3 + 1] = HAVEN_BASE_Y - 6 + Math.random() * 28;
      starPos[i * 3 + 2] = OBS_BAY_CENTER_Z - 14 - Math.abs(Math.cos(theta)) * r;

      const c = palette[i % palette.length];
      const br = 0.65 + Math.random() * 0.35;
      starCols[i * 3] = c.r * br;
      starCols[i * 3 + 1] = c.g * br;
      starCols[i * 3 + 2] = c.b * br;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starCols, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.42,
      map: this.softGlowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.starPoints = new THREE.Points(starGeo, starMat);
    this.rootGroup.add(this.starPoints);

    // 3. Distant Ringed World & Pale Moon framing the upper-right / upper-left pane
    this.planetGroup.position.set(14.5, HAVEN_BASE_Y + 9.2, OBS_BAY_CENTER_Z - 42);
    const planetBody = new THREE.Mesh(
      new THREE.SphereGeometry(5.8, 36, 28),
      new THREE.MeshStandardMaterial({
        color: 0x4c6282,
        emissive: 0x162238,
        emissiveIntensity: 0.55,
        roughness: 0.72,
        metalness: 0.08,
      })
    );
    this.planetGroup.add(planetBody);

    const ringGeo = new THREE.RingGeometry(7.6, 11.4, 56);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xcfb79a,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.38,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI * 0.38;
    ring.rotation.y = 0.28;
    this.planetGroup.add(ring);

    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 18, 14),
      new THREE.MeshStandardMaterial({
        color: 0xdad2c4,
        emissive: 0x2c2822,
        roughness: 0.88,
      })
    );
    moon.position.set(-19.0, 2.5, 4.0);
    this.planetGroup.add(moon);
    this.rootGroup.add(this.planetGroup);

    // 4. Subtle drifting distant meteors / luminous motes
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.035, 0.035),
        new THREE.MeshBasicMaterial({
          color: 0xffdeb4,
          transparent: true,
          opacity: 0.55,
        })
      );
      m.rotation.z = -0.22;
      this.meteorGroup.add(m);
      this.meteors.push({
        mesh: m,
        speed: 3.5 + i * 0.8,
        phase: i * 5.2,
        yBase: HAVEN_BASE_Y + 2.5 + i * 3.1,
      });
    }
    this.rootGroup.add(this.meteorGroup);

    // 5. Interior Curved Fresnel Glass Sheet (subtle warm/cool glass reflection, crisp view outside)
    this.glassMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      uniforms: {
        uEdgeColor: { value: new THREE.Color(0x7ea8d8) },
        uWarmReflect: { value: new THREE.Color(0xffc98a) },
      },
      vertexShader: `
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uEdgeColor;
        uniform vec3 uWarmReflect;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        void main() {
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          float ndotv = abs(dot(normalize(vWorldNormal), viewDir));
          float fresnel = pow(1.0 - clamp(ndotv, 0.0, 1.0), 2.6);
          float sillBand = smoothstep(0.24, 0.0, vUv.y) * 0.07;
          vec3 col = mix(uEdgeColor, uWarmReflect, 0.28 + sillBand * 3.0);
          float alpha = clamp(fresnel * 0.18 + sillBand, 0.0, 0.24);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    const innerGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(
        OBS_BAY_RADIUS - 0.14,
        OBS_BAY_RADIUS - 0.14,
        3.15,
        32,
        1,
        true,
        Math.PI * 0.56,
        Math.PI * 0.88
      ),
      this.glassMat
    );
    innerGlass.position.set(OBS_BAY_CENTER_X, HAVEN_BASE_Y + 2.65, OBS_BAY_CENTER_Z);
    this.rootGroup.add(innerGlass);
  }

  public update(elapsed: number, memoryAlpha: number) {
    if (!this.rootGroup.visible) return;
    this.nebulaMat.uniforms.uTime.value = elapsed;
    this.nebulaMat.uniforms.uMemoryBoost.value = memoryAlpha;
    this.planetGroup.rotation.y = Math.sin(elapsed * 0.03) * 0.08;
    this.starPoints.rotation.y = Math.sin(elapsed * 0.02) * 0.012;

    for (const mt of this.meteors) {
      const cycle = ((elapsed * mt.speed + mt.phase) % 34) - 17;
      mt.mesh.position.set(
        cycle,
        mt.yBase - cycle * 0.18,
        OBS_BAY_CENTER_Z - 32
      );
      const vis = Math.abs(cycle) < 14;
      mt.mesh.visible = vis;
    }
  }

  public dispose() {
    this.softGlowTex.dispose();
    disposeObject3DTree(this.rootGroup);
  }
}
