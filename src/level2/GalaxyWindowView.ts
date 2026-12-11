import * as THREE from 'three';
import { disposeObject3DTree } from '../experiences/utils/proceduralShapes';
import { HAVEN_BASE_Y, OBS_BAY_CENTER_X, OBS_BAY_CENTER_Z, OBS_BAY_RADIUS } from './layout';

/**
 * Reinforced curved panoramic Fresnel observation viewport glass & exterior window ledge trim
 * for The Memory Deck. Intentionally contains NO opaque skybox or stand-in planets so the real
 * Level 1 universe (sky dome, aurora, Earth, Moon, ringed Gas Giant, stars, and rock field)
 * shines directly through the north glass.
 */
export class GalaxyWindowView {
  public readonly rootGroup = new THREE.Group();
  private readonly glassMat: THREE.ShaderMaterial;
  private readonly sillDustPoints: THREE.Points;
  private readonly dustBasePos: Float32Array;
  private readonly softGlowTex: THREE.CanvasTexture;

  constructor() {
    this.rootGroup.name = 'MemoryDeck_GalaxyWindow';

    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = 64;
    glowCanvas.height = 64;
    const gctx = glowCanvas.getContext('2d')!;
    const grad = gctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.45, 'rgba(175,212,255,0.4)');
    grad.addColorStop(1, 'rgba(120,165,255,0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 64, 64);
    this.softGlowTex = new THREE.CanvasTexture(glowCanvas);

    // 1. Curved Reinforced Panoramic Glass Pane (crystal-clear center, subtle Fresnel edge & sill glow)
    this.glassMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uEdgeColor: { value: new THREE.Color(0x88b4e6) },
        uWarmReflect: { value: new THREE.Color(0xffc98a) },
        uMemoryBoost: { value: 0 },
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
        uniform float uTime;
        uniform vec3 uEdgeColor;
        uniform vec3 uWarmReflect;
        uniform float uMemoryBoost;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        void main() {
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          float ndotv = abs(dot(normalize(vWorldNormal), viewDir));
          float fresnel = pow(1.0 - clamp(ndotv, 0.0, 1.0), 3.0);
          float sillBand = smoothstep(0.18, 0.0, vUv.y) * 0.08;
          float topBand = smoothstep(0.86, 1.0, vUv.y) * 0.06;
          float microSpec = pow(max(0.0, sin(vUv.x * 16.0 + vUv.y * 6.0 + uTime * 0.08)), 18.0) * 0.035;
          vec3 col = mix(uEdgeColor, uWarmReflect, 0.24 + sillBand * 3.0 + uMemoryBoost * 0.15);
          float alpha = clamp(fresnel * 0.2 + sillBand + topBand + microSpec, 0.0, 0.26);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    const innerGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(
        OBS_BAY_RADIUS - 0.14,
        OBS_BAY_RADIUS - 0.14,
        3.22,
        36,
        1,
        true,
        Math.PI * 0.56,
        Math.PI * 0.88
      ),
      this.glassMat
    );
    innerGlass.position.set(OBS_BAY_CENTER_X, HAVEN_BASE_Y + 2.52, OBS_BAY_CENTER_Z);
    this.rootGroup.add(innerGlass);

    // 2. Sparse Floating Exterior Ice/Regolith Motes Right Outside the Glass (depth parallax)
    const moteCount = 64;
    this.dustBasePos = new Float32Array(moteCount * 3);
    const dustPos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const a = Math.PI * (0.58 + Math.random() * 0.84);
      const r = OBS_BAY_RADIUS + 2.5 + Math.random() * 18.0;
      const x = OBS_BAY_CENTER_X + Math.cos(a - Math.PI * 0.5) * r;
      const y = HAVEN_BASE_Y + 0.5 + Math.random() * 6.5;
      const z = OBS_BAY_CENTER_Z - Math.sin(a - Math.PI * 0.5) * r;
      this.dustBasePos[i * 3] = x;
      this.dustBasePos[i * 3 + 1] = y;
      this.dustBasePos[i * 3 + 2] = z;
      dustPos[i * 3] = x;
      dustPos[i * 3 + 1] = y;
      dustPos[i * 3 + 2] = z;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      size: 0.18,
      map: this.softGlowTex,
      color: 0xc2d8f8,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.sillDustPoints = new THREE.Points(dustGeo, dustMat);
    this.rootGroup.add(this.sillDustPoints);
  }

  public update(elapsed: number, memoryAlpha: number) {
    if (!this.rootGroup.visible) return;
    this.glassMat.uniforms.uTime.value = elapsed;
    this.glassMat.uniforms.uMemoryBoost.value = memoryAlpha;

    const arr = this.sillDustPoints.geometry.attributes.position.array as Float32Array;
    for (let i = 0; i < arr.length / 3; i++) {
      arr[i * 3] = this.dustBasePos[i * 3] + Math.sin(elapsed * 0.25 + i * 0.7) * 0.38;
      arr[i * 3 + 1] = this.dustBasePos[i * 3 + 1] + Math.cos(elapsed * 0.32 + i) * 0.14;
    }
    this.sillDustPoints.geometry.attributes.position.needsUpdate = true;
  }

  public dispose() {
    this.softGlowTex.dispose();
    disposeObject3DTree(this.rootGroup);
  }
}
