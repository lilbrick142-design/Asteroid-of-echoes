import * as THREE from 'three';

export interface FootstepDustPoolHandle {
  points: THREE.Points;
  spawnPuff: (worldX: number, worldY: number, worldZ: number, moveDirX?: number, moveDirZ?: number) => void;
  update: (delta: number) => void;
  dispose: () => void;
}

/**
 * Single-draw-call pooled lunar regolith dust puff system (zero per-frame allocations).
 * Spawns soft drifting dust grains whenever the astronaut's left or right boot plants.
 */
export function createFootstepDustPool(maxParticles = 48): FootstepDustPoolHandle {
  const positions = new Float32Array(maxParticles * 3);
  const alphas = new Float32Array(maxParticles);
  const sizes = new Float32Array(maxParticles);

  const velX = new Float32Array(maxParticles);
  const velY = new Float32Array(maxParticles);
  const velZ = new Float32Array(maxParticles);
  const ages = new Float32Array(maxParticles);
  const lifetimes = new Float32Array(maxParticles);

  // Park inactive particles far out of view
  for (let i = 0; i < maxParticles; i++) {
    positions[i * 3 + 1] = -999;
    ages[i] = 999;
    lifetimes[i] = 1;
    alphas[i] = 0;
    sizes[i] = 0;
  }

  const geometry = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  const alphaAttr = new THREE.BufferAttribute(alphas, 1);
  const sizeAttr = new THREE.BufferAttribute(sizes, 1);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  alphaAttr.setUsage(THREE.DynamicDrawUsage);
  sizeAttr.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', posAttr);
  geometry.setAttribute('aAlpha', alphaAttr);
  geometry.setAttribute('aSize', sizeAttr);

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uColor: { value: new THREE.Color('#d8d0e8') },
      uWarmColor: { value: new THREE.Color('#f1dfb4') },
    },
    vertexShader: `
      attribute float aAlpha;
      attribute float aSize;
      varying float vAlpha;
      void main() {
        vAlpha = aAlpha;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * (220.0 / max(1.0, -mvPos.z)), 0.0, 42.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform vec3 uWarmColor;
      varying float vAlpha;
      void main() {
        if (vAlpha <= 0.004) discard;
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c) * 2.0;
        if (d > 1.0) discard;
        float soft = pow(1.0 - d, 2.2);
        vec3 col = mix(uColor, uWarmColor, soft * 0.28);
        gl_FragColor = vec4(col, soft * vAlpha * 0.48);
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'lunar_footstep_dust';
  points.frustumCulled = false;

  let cursor = 0;
  let activeCount = 0;

  const spawnPuff = (
    worldX: number,
    worldY: number,
    worldZ: number,
    moveDirX = 0,
    moveDirZ = 0
  ): void => {
    const burst = 5;
    for (let k = 0; k < burst; k++) {
      const i = cursor;
      cursor = (cursor + 1) % maxParticles;
      const angle = (k / burst) * Math.PI * 2 + Math.random() * 0.9;
      const radial = 0.26 + Math.random() * 0.42;
      positions[i * 3] = worldX + Math.cos(angle) * 0.08;
      positions[i * 3 + 1] = worldY + 0.04 + Math.random() * 0.04;
      positions[i * 3 + 2] = worldZ + Math.sin(angle) * 0.08;

      velX[i] = Math.cos(angle) * radial - moveDirX * 0.22;
      velY[i] = 0.34 + Math.random() * 0.36;
      velZ[i] = Math.sin(angle) * radial - moveDirZ * 0.22;

      ages[i] = 0;
      lifetimes[i] = 0.58 + Math.random() * 0.32;
      alphas[i] = 0.95;
      sizes[i] = 0.24 + Math.random() * 0.2;
    }
    activeCount = maxParticles;
    posAttr.needsUpdate = true;
    alphaAttr.needsUpdate = true;
    sizeAttr.needsUpdate = true;
  };

  const update = (delta: number): void => {
    if (activeCount === 0) return;
    const dt = Math.min(Math.max(delta, 0.001), 0.1);
    let anyAlive = false;
    const drag = Math.exp(-3.1 * dt);

    for (let i = 0; i < maxParticles; i++) {
      const life = lifetimes[i];
      if (ages[i] >= life) continue;

      ages[i] += dt;
      const t = ages[i] / life;
      if (t >= 1) {
        alphas[i] = 0;
        sizes[i] = 0;
        positions[i * 3 + 1] = -999;
        continue;
      }

      anyAlive = true;
      velX[i] *= drag;
      velZ[i] *= drag;
      // Gentle low-gravity lunar arc settle
      velY[i] -= 0.42 * dt;

      positions[i * 3] += velX[i] * dt;
      positions[i * 3 + 1] += velY[i] * dt;
      positions[i * 3 + 2] += velZ[i] * dt;

      // Soft bloom-in then fade-out while expanding slightly
      const fadeIn = Math.min(1, t * 5.5);
      const fadeOut = (1 - t) * (1 - t);
      alphas[i] = fadeIn * fadeOut;
      sizes[i] += dt * 0.46;
    }

    posAttr.needsUpdate = true;
    alphaAttr.needsUpdate = true;
    sizeAttr.needsUpdate = true;
    if (!anyAlive) activeCount = 0;
  };

  const dispose = (): void => {
    geometry.dispose();
    material.dispose();
  };

  return { points, spawnPuff, update, dispose };
}
