import * as THREE from 'three';
import { AppearanceConfig } from '../types';
import { disposeObject3DTree } from '../experiences/utils/proceduralShapes';

export interface PlayerAvatarHandle {
  group: THREE.Group;
  containerCoreMat: THREE.MeshStandardMaterial;
  applyAppearance: (config: AppearanceConfig) => void;
  update: (delta: number, elapsed: number, moveSpeedNorm: number, collectedRatio: number) => void;
  dispose: () => void;
}

/**
 * Detailed stylized astronaut (~1,900 tris total) with articulated limbs, magnetic boots,
 * recessed curved reflective visor, dual-cell backpack with glowing echo core, chest beacon,
 * and 3 optional toggleable accessories (moon pin, helmet flower sprig, waving scarf ribbon).
 * applyAppearance() only updates material properties & visibility — zero geometry rebuilds.
 */
export function createPlayerAvatar(initialConfig: AppearanceConfig): PlayerAvatarHandle {
  const group = new THREE.Group();
  group.name = 'player_astronaut_avatar';

  // Inner body pivot allows subtle breathing/bob without shifting ground contact root
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  // Shared editable materials
  const suitMat = new THREE.MeshStandardMaterial({
    color: initialConfig.suitColor,
    roughness: 0.42,
    metalness: 0.14,
  });

  const suitSecondaryMat = new THREE.MeshStandardMaterial({
    color: initialConfig.suitColor,
    roughness: 0.58,
    metalness: 0.1,
  });

  const helmetMat = new THREE.MeshStandardMaterial({
    color: initialConfig.helmetColor,
    roughness: 0.18,
    metalness: 0.25,
  });

  const visorMat = new THREE.MeshPhysicalMaterial({
    color: initialConfig.visorTint,
    roughness: 0.06,
    metalness: 0.88,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    emissive: new THREE.Color(initialConfig.visorTint),
    emissiveIntensity: 0.18,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: initialConfig.trimAccent,
    roughness: 0.26,
    metalness: 0.78,
  });

  const bootMat = new THREE.MeshStandardMaterial({
    color: '#2c253d',
    roughness: 0.55,
    metalness: 0.35,
  });

  const containerCoreMat = new THREE.MeshStandardMaterial({
    color: initialConfig.coreGlow,
    emissive: new THREE.Color(initialConfig.coreGlow),
    emissiveIntensity: 0.42,
    roughness: 0.18,
    metalness: 0.25,
  });

  const chestLightMat = new THREE.MeshStandardMaterial({
    color: '#f3eef8',
    emissive: new THREE.Color(initialConfig.coreGlow),
    emissiveIntensity: 0.9,
    roughness: 0.15,
  });

  // ── Legs & Magnetic Boots (root y = 0 sits cleanly at boot soles) ──────────
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.2, 0.72, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.34, 6, 12), suitMat);
    thigh.position.y = -0.26;
    thigh.castShadow = true;
    hip.add(thigh);

    const kneeBand = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.02, 6, 14), trimMat);
    kneeBand.rotation.x = Math.PI / 2;
    kneeBand.position.y = -0.34;
    hip.add(kneeBand);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.36), bootMat);
    boot.position.set(0, -0.61, 0.05);
    boot.castShadow = true;
    hip.add(boot);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.39), trimMat);
    sole.position.set(0, -0.695, 0.05);
    hip.add(sole);

    return hip;
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  // ── Torso, Waist Ring & Collar ──────────────────────────────────────────────
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.41, 0.62, 8, 16), suitMat);
  torso.position.set(0, 1.16, 0);
  torso.scale.set(1.02, 1.0, 0.84);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.055, 8, 22), trimMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.02, 0.86, 1);
  belt.position.set(0, 0.82, 0);
  bodyPivot.add(belt);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.055, 8, 22), trimMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 1.62, 0);
  bodyPivot.add(collar);

  // Chest control plate + soft beacon light
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.1), suitSecondaryMat);
  chestPlate.position.set(0, 1.24, 0.33);
  chestPlate.castShadow = true;
  bodyPivot.add(chestPlate);

  const chestBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 14), chestLightMat);
  chestBeacon.rotation.x = Math.PI / 2;
  chestBeacon.position.set(0.08, 1.26, 0.38);
  bodyPivot.add(chestBeacon);

  const chestBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.02), trimMat);
  chestBar.position.set(-0.06, 1.26, 0.385);
  bodyPivot.add(chestBar);

  // ── Arms & Gloved Hands ─────────────────────────────────────────────────────
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.46, 1.44, 0);

    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), suitSecondaryMat);
    pad.castShadow = true;
    shoulder.add(pad);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.44, 6, 12), suitMat);
    upper.position.set(side * 0.06, -0.28, 0.02);
    upper.rotation.z = side * 0.16;
    upper.castShadow = true;
    shoulder.add(upper);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.022, 6, 14), trimMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(side * 0.1, -0.5, 0.04);
    shoulder.add(cuff);

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), bootMat);
    glove.scale.set(0.95, 1.15, 1.1);
    glove.position.set(side * 0.11, -0.6, 0.06);
    glove.castShadow = true;
    shoulder.add(glove);

    return shoulder;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  bodyPivot.add(leftArm, rightArm);

  // ── Helmet & Curved Recessed Visor ──────────────────────────────────────────
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.98, 0);
  bodyPivot.add(headGroup);

  const helmetShell = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 18), helmetMat);
  helmetShell.castShadow = true;
  helmetShell.receiveShadow = true;
  headGroup.add(helmetShell);

  const visorRim = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.032, 10, 24), trimMat);
  visorRim.position.set(0, 0.01, 0.25);
  visorRim.scale.set(1.06, 0.86, 0.6);
  headGroup.add(visorRim);

  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.355, 22, 16, -Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.28, Math.PI * 0.44),
    visorMat
  );
  visor.position.set(0, 0.01, 0.095);
  visor.rotation.y = Math.PI / 2;
  headGroup.add(visor);

  // Small ear comm pods
  for (const side of [-1, 1] as const) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.07, 12), trimMat);
    pod.rotation.z = Math.PI / 2;
    pod.position.set(side * 0.41, 0.0, -0.02);
    headGroup.add(pod);
  }

  // Subtle antenna on right helmet pod
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.015, 0.24, 6), trimMat);
  antenna.position.set(0.43, 0.16, -0.06);
  antenna.rotation.z = -0.14;
  headGroup.add(antenna);

  const antennaTip = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), chestLightMat);
  antennaTip.position.set(0.45, 0.28, -0.06);
  headGroup.add(antennaTip);

  // ── Dual-Cell Backpack & Glowing Echo Core ──────────────────────────────────
  const packGroup = new THREE.Group();
  packGroup.position.set(0, 1.24, -0.44);
  bodyPivot.add(packGroup);

  const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.72, 0.28), suitSecondaryMat);
  packBody.castShadow = true;
  packGroup.add(packBody);

  const packCapTop = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 0.31), trimMat);
  packCapTop.position.y = 0.36;
  packGroup.add(packCapTop);

  const packCapBottom = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.3), trimMat);
  packCapBottom.position.y = -0.35;
  packGroup.add(packCapBottom);

  for (const side of [-1, 1] as const) {
    const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.62, 12), suitMat);
    cell.position.set(side * 0.24, 0, -0.03);
    cell.castShadow = true;
    packGroup.add(cell);
  }

  // Exposed luminous Echo Core cylinder (driven externally via containerCoreMat)
  const coreHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.46, 14), containerCoreMat);
  coreHousing.position.set(0, 0.01, -0.12);
  packGroup.add(coreHousing);

  const coreGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.145, 0.48, 14, 1, true),
    new THREE.MeshPhysicalMaterial({
      color: '#f3eef8',
      transparent: true,
      opacity: 0.26,
      roughness: 0.08,
      metalness: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  coreGlass.position.set(0, 0.01, -0.12);
  packGroup.add(coreGlass);

  // ── Optional Accessory 1: Crescent Moon Pin on Chest ────────────────────────
  const moonPinGroup = new THREE.Group();
  moonPinGroup.position.set(-0.22, 1.42, 0.33);
  moonPinGroup.rotation.z = 0.35;
  const moonShape = new THREE.Shape();
  moonShape.absarc(0, 0, 0.065, 0.4, Math.PI * 2 - 0.4, false);
  moonShape.absarc(0.03, 0.008, 0.052, Math.PI * 2 - 0.55, 0.55, true);
  const moonPinMat = new THREE.MeshStandardMaterial({
    color: '#f1dfb4',
    emissive: new THREE.Color('#e3b29c'),
    emissiveIntensity: 0.35,
    metalness: 0.85,
    roughness: 0.18,
  });
  const moonPin = new THREE.Mesh(
    new THREE.ExtrudeGeometry(moonShape, { depth: 0.014, bevelEnabled: false }),
    moonPinMat
  );
  moonPinGroup.add(moonPin);
  bodyPivot.add(moonPinGroup);

  // ── Optional Accessory 2: Helmet Flower Sprig ───────────────────────────────
  const flowerSprigGroup = new THREE.Group();
  flowerSprigGroup.position.set(-0.37, 0.17, 0.1);
  flowerSprigGroup.rotation.set(0.2, -0.35, 0.48);

  const stemMat = new THREE.MeshStandardMaterial({ color: '#5c8f6f', roughness: 0.7 });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.16, 6), stemMat);
  stem.position.y = 0.08;
  flowerSprigGroup.add(stem);

  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.038, 6, 6), stemMat);
  leaf.scale.set(0.55, 1.35, 0.25);
  leaf.position.set(-0.025, 0.08, 0.01);
  leaf.rotation.z = 0.7;
  flowerSprigGroup.add(leaf);

  const petalMat = new THREE.MeshStandardMaterial({
    color: '#f2b8c6',
    emissive: new THREE.Color('#d94e75'),
    emissiveIntensity: 0.28,
    roughness: 0.45,
  });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), petalMat);
    p.scale.set(0.85, 1.25, 0.35);
    p.position.set(Math.cos(a) * 0.036, 0.17 + Math.sin(a) * 0.025, 0.015);
    p.rotation.z = a;
    flowerSprigGroup.add(p);
  }
  const bud = new THREE.Mesh(
    new THREE.SphereGeometry(0.022, 6, 6),
    new THREE.MeshStandardMaterial({ color: '#f1dfb4', emissive: '#f1dfb4', emissiveIntensity: 0.4 })
  );
  bud.position.set(0, 0.17, 0.028);
  flowerSprigGroup.add(bud);
  headGroup.add(flowerSprigGroup);

  // ── Optional Accessory 3: Waving Scarf Ribbon (vertex-shader wind) ──────────
  const scarfGroup = new THREE.Group();
  scarfGroup.position.set(0, 1.6, 0);

  const scarfUniforms = {
    uTime: { value: 0 },
    uSpeed: { value: 0 },
    uColor: { value: new THREE.Color(initialConfig.trimAccent) },
  };

  const scarfNeck = new THREE.Mesh(
    new THREE.TorusGeometry(0.325, 0.048, 8, 20),
    new THREE.MeshStandardMaterial({
      color: initialConfig.trimAccent,
      roughness: 0.78,
      metalness: 0.05,
    })
  );
  scarfNeck.rotation.x = Math.PI / 2;
  scarfGroup.add(scarfNeck);

  const ribbonGeo = new THREE.PlaneGeometry(0.19, 1.05, 4, 16);
  ribbonGeo.translate(0, -0.525, 0); // anchor top at neck
  const ribbonMat = new THREE.ShaderMaterial({
    uniforms: scarfUniforms,
    side: THREE.DoubleSide,
    transparent: false,
    vertexShader: `
      uniform float uTime;
      uniform float uSpeed;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float dist = 1.0 - uv.y; // 0 at collar, 1 at tail tip
        float waveAmp = (0.09 + uSpeed * 0.16) * dist * dist;
        float sway = sin(uTime * (3.2 + uSpeed * 4.5) - dist * 5.2) * waveAmp;
        float lift = (0.28 + uSpeed * 0.42) * dist;
        p.x += sway + cos(uTime * 2.1 - dist * 3.0) * 0.04 * dist;
        p.z -= lift + sin(uTime * 2.7 - dist * 4.1) * waveAmp * 0.65;
        p.y += uSpeed * 0.18 * dist;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float stripe = smoothstep(0.08, 0.11, vUv.y) * (1.0 - smoothstep(0.14, 0.17, vUv.y));
        vec3 col = mix(uColor * (0.76 + 0.24 * vUv.y), vec3(0.95, 0.88, 0.72), stripe * 0.7);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbonMesh.position.set(0.24, -0.02, -0.22);
  ribbonMesh.rotation.set(0.28, 0.25, -0.15);
  scarfGroup.add(ribbonMesh);
  bodyPivot.add(scarfGroup);

  const tmpColor = new THREE.Color();
  let stridePhase = 0;

  const applyAppearance = (config: AppearanceConfig) => {
    suitMat.color.set(config.suitColor);
    tmpColor.set(config.suitColor).multiplyScalar(0.84);
    suitSecondaryMat.color.copy(tmpColor);

    helmetMat.color.set(config.helmetColor);
    if (config.helmetFinish === 'pearl') {
      helmetMat.roughness = 0.14;
      helmetMat.metalness = 0.34;
    } else if (config.helmetFinish === 'rose_gold') {
      helmetMat.roughness = 0.16;
      helmetMat.metalness = 0.82;
    } else {
      // satin
      helmetMat.roughness = 0.38;
      helmetMat.metalness = 0.18;
    }

    visorMat.color.set(config.visorTint);
    visorMat.emissive.set(config.visorTint);

    trimMat.color.set(config.trimAccent);
    (scarfNeck.material as THREE.MeshStandardMaterial).color.set(config.trimAccent);
    scarfUniforms.uColor.value.set(config.trimAccent);

    containerCoreMat.color.set(config.coreGlow);
    containerCoreMat.emissive.set(config.coreGlow);
    chestLightMat.emissive.set(config.coreGlow);

    moonPinGroup.visible = config.accessories.moonPin;
    flowerSprigGroup.visible = config.accessories.flowerSprig;
    scarfGroup.visible = config.accessories.scarf;
  };

  applyAppearance(initialConfig);

  const update = (delta: number, elapsed: number, moveSpeedNorm: number, collectedRatio: number) => {
    const s = Math.max(0, Math.min(1, moveSpeedNorm));
    if (s > 0.03) {
      stridePhase += delta * (7.2 + s * 2.8);
    } else {
      // Smoothly return legs/arms toward rest
      stridePhase = THREE.MathUtils.lerp(stridePhase, Math.round(stridePhase / Math.PI) * Math.PI, Math.min(1, delta * 8));
    }

    const legSwing = Math.sin(stridePhase) * 0.42 * s;
    const armSwing = Math.sin(stridePhase) * 0.34 * s;
    leftLeg.rotation.x = legSwing;
    rightLeg.rotation.x = -legSwing;
    leftArm.rotation.x = -armSwing;
    rightArm.rotation.x = armSwing;

    // Gentle idle breath & walk bob while keeping root grounded
    const idleBreath = Math.sin(elapsed * 2.1) * 0.016 * (1 - s * 0.6);
    const walkBob = Math.abs(Math.sin(stridePhase)) * 0.055 * s;
    bodyPivot.position.y = idleBreath + walkBob;
    headGroup.rotation.y = Math.sin(elapsed * 0.65) * 0.05 * (1 - s);

    // Subtle chest beacon pulse scaling with recovered fragments
    chestLightMat.emissiveIntensity = 0.72 + collectedRatio * 0.7 + Math.sin(elapsed * 2.8) * 0.16;

    // Scarf shader uniforms
    if (scarfGroup.visible) {
      scarfUniforms.uTime.value = elapsed;
      scarfUniforms.uSpeed.value = THREE.MathUtils.lerp(
        scarfUniforms.uSpeed.value,
        s,
        Math.min(1, delta * 6)
      );
    }
  };

  const dispose = () => {
    disposeObject3DTree(group);
  };

  return {
    group,
    containerCoreMat,
    applyAppearance,
    update,
    dispose,
  };
}
