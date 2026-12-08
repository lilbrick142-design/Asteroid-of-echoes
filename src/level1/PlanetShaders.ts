import * as THREE from 'three';
import { TextureGenerator } from '../components/TextureGenerator';
import { disposeObject3DTree } from '../experiences/utils/proceduralShapes';

export interface PlanetShadersHandle {
  earthGroup: THREE.Group;
  earthMesh: THREE.Mesh;
  earthBasePos: THREE.Vector3;
  moonGroup: THREE.Group;
  moonBasePos: THREE.Vector3;
  gasGiantGroup: THREE.Group;
  gasGiantBasePos: THREE.Vector3;
  aquaPlanet: THREE.Mesh;
  aquaBasePos: THREE.Vector3;
  auroraGroup: THREE.Group;
  setSunDirection: (dir: THREE.Vector3) => void;
  setCloudOctaves: (octaves: number) => void;
  setCompletionGlow: (ratio: number) => void;
  update: (delta: number, elapsed: number) => void;
  dispose: () => void;
}

/**
 * Hero Level 1 sky composition:
 * - Destination Moon straight ahead in the hero sightline (-Z) with earthshine + rose-gold rim.
 * - Earth with terminator, golden city-lights night side, procedural cloud swirl & lavender limb halo.
 * - Ringed Gas Giant with oval storm vortex, analytic ring shadow cast on planet, Cassini gap & 2 moonlets.
 * - Distant Aqua Planet with procedural continent/ocean shader & corona.
 * - Restrained Aurora curtain in lavender, rose-gold & rare signal teal.
 */
export function createLevel1Planets(
  scene: THREE.Scene,
  sunDirection: THREE.Vector3,
  initialCloudOctaves = 4
): PlanetShadersHandle {
  const normSun = sunDirection.clone().normalize();
  const sharedSunUniform = { value: normSun };
  const cloudOctavesUniform = { value: initialCloudOctaves };
  const timeUniform = { value: 0 };
  const completionUniform = { value: 0 };

  // ── 1. EARTH (terminator + city lights + procedural clouds + lavender atmosphere) ──
  const earthGroup = new THREE.Group();
  earthGroup.name = 'l1_hero_earth';
  const earthBasePos = new THREE.Vector3(-42, 22, -62);
  earthGroup.position.copy(earthBasePos);

  const earthDayTex = TextureGenerator.createEarthTexture();
  const earthNightTex = TextureGenerator.createEarthNightLightsTexture();

  const earthMat = new THREE.ShaderMaterial({
    uniforms: {
      uDayMap: { value: earthDayTex },
      uNightMap: { value: earthNightTex },
      uSunDir: sharedSunUniform,
      uTime: timeUniform,
      uOctaves: cloudOctavesUniform,
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uDayMap;
      uniform sampler2D uNightMap;
      uniform vec3 uSunDir;
      uniform float uTime;
      uniform float uOctaves;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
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
        float a = 0.5;
        for (int i = 0; i < 5; i++) {
          if (float(i) >= uOctaves) break;
          v += a * noise(p);
          p = p * 2.05 + vec2(1.7, -1.2);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndl = dot(N, normalize(uSunDir));
        float dayMask = smoothstep(-0.18, 0.24, ndl);
        float nightMask = smoothstep(0.08, -0.25, ndl);

        vec3 dayCol = texture2D(uDayMap, vUv).rgb;
        vec2 cUv = vec2(vUv.x * 6.0 + uTime * 0.008, vUv.y * 3.0);
        float cloud = smoothstep(0.46, 0.78, fbm(cUv));
        dayCol = mix(dayCol, vec3(0.95, 0.94, 0.99), cloud * 0.58);

        // Soft warm terminator band
        float twilight = exp(-ndl * ndl * 28.0);
        vec3 litDay = dayCol * (0.14 + 0.95 * max(0.0, ndl)) + vec3(0.89, 0.68, 0.58) * twilight * 0.16;

        // Golden city lights on night side
        vec3 cities = texture2D(uNightMap, vUv).rgb * vec3(1.0, 0.85, 0.62) * (1.0 - cloud * 0.65);
        vec3 nightCol = dayCol * 0.06 + vec3(0.07, 0.05, 0.16) + cities * nightMask * 0.92;

        // Lavender-azure atmospheric limb scatter
        float fresnel = pow(1.0 - max(0.0, dot(N, V)), 3.1);
        vec3 limb = mix(vec3(0.56, 0.62, 0.94), vec3(0.73, 0.65, 0.92), 0.55) * fresnel * (0.35 + dayMask * 0.75);

        gl_FragColor = vec4(mix(nightCol, litDay, dayMask) + limb, 1.0);
      }
    `,
  });

  const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(10.5, 42, 32), earthMat);
  earthGroup.add(earthMesh);

  const earthAtmo = new THREE.Mesh(
    new THREE.SphereGeometry(11.35, 32, 24),
    new THREE.ShaderMaterial({
      uniforms: { uSunDir: sharedSunUniform },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        void main() {
          vec3 V = normalize(cameraPosition - vWorldPos);
          float rim = pow(clamp(dot(-vNormal, V), 0.0, 1.0), 2.4);
          float sunSide = 0.45 + 0.55 * smoothstep(-0.3, 0.4, dot(vNormal, normalize(uSunDir)));
          vec3 col = mix(vec3(0.68, 0.62, 0.95), vec3(0.5, 0.84, 0.88), 0.35);
          gl_FragColor = vec4(col, rim * 0.42 * sunSide);
        }
      `,
    })
  );
  earthGroup.add(earthAtmo);
  scene.add(earthGroup);

  // ── 2. DESTINATION MOON (hero sightline, craters, earthshine & completion rose-gold rim) ──
  const moonGroup = new THREE.Group();
  moonGroup.name = 'l1_hero_moon';
  const moonBasePos = new THREE.Vector3(4, 28, -94);
  moonGroup.position.copy(moonBasePos);

  const moonMat = new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: sharedSunUniform,
      uCompletion: completionUniform,
    },
    vertexShader: `
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vLocalPos = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform float uCompletion;
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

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
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 p = vLocalPos;

        // Maria (darker lunar plains) + subtle crater rings
        float maria = smoothstep(0.38, 0.72, noise(p * 3.1 + vec3(1.2, 0.4, -0.8)));
        float detail = noise(p * 11.5) * 0.5 + noise(p * 24.0) * 0.25;
        float c1 = smoothstep(0.28, 0.14, length(p - normalize(vec3(0.32, 0.25, 0.9))));
        float c2 = smoothstep(0.22, 0.10, length(p - normalize(vec3(-0.38, -0.18, 0.88))));
        float c3 = smoothstep(0.18, 0.08, length(p - normalize(vec3(0.12, -0.42, 0.9))));

        vec3 baseHighland = vec3(0.89, 0.87, 0.93);
        vec3 baseMaria = vec3(0.56, 0.52, 0.65);
        vec3 albedo = mix(baseHighland, baseMaria, maria * 0.62);
        albedo *= 0.86 + detail * 0.22 - (c1 + c2 + c3) * 0.14;

        // Soft front-top bias blended with sun for iconic crescent/gibbous legibility
        vec3 moonLightDir = normalize(mix(normalize(uSunDir), vec3(0.45, 0.52, 0.72), 0.52));
        float ndl = dot(N, moonLightDir);
        float lit = smoothstep(-0.18, 0.55, ndl);

        // Cool lavender earthshine on shadowed limb
        vec3 earthshine = vec3(0.22, 0.19, 0.38) * (1.0 - lit) * 0.62;
        vec3 tintWarm = mix(vec3(0.95, 0.93, 0.98), vec3(0.96, 0.87, 0.74), uCompletion * 0.55);

        float fresnel = pow(1.0 - max(0.0, dot(N, V)), 2.8);
        vec3 rimCol = mix(vec3(0.73, 0.66, 0.92), vec3(0.93, 0.74, 0.63), uCompletion);
        vec3 rim = rimCol * fresnel * (0.28 + uCompletion * 0.62);

        vec3 col = albedo * tintWarm * (0.18 + 0.92 * lit) + earthshine + rim;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(8.8, 36, 28), moonMat);
  moonGroup.add(moonMesh);

  const moonHalo = new THREE.Mesh(
    new THREE.SphereGeometry(10.1, 24, 18),
    new THREE.ShaderMaterial({
      uniforms: { uCompletion: completionUniform },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uCompletion;
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        void main() {
          vec3 V = normalize(cameraPosition - vWorldPos);
          float rim = pow(clamp(dot(-vNormal, V), 0.0, 1.0), 2.6);
          vec3 col = mix(vec3(0.84, 0.80, 0.97), vec3(0.95, 0.82, 0.69), uCompletion);
          gl_FragColor = vec4(col, rim * (0.26 + uCompletion * 0.34));
        }
      `,
    })
  );
  moonGroup.add(moonHalo);
  scene.add(moonGroup);

  // ── 3. RINGED GAS GIANT (storm vortex, analytic ring shadow, Cassini gap, 2 moonlets) ──
  const gasGiantGroup = new THREE.Group();
  gasGiantGroup.name = 'l1_gas_giant';
  const gasGiantBasePos = new THREE.Vector3(48, 25, -56);
  gasGiantGroup.position.copy(gasGiantBasePos);
  gasGiantGroup.rotation.set(0.18, -0.22, -0.26);

  const planetRadius = 7.4;
  const ringInner = 10.1;
  const ringOuter = 17.8;

  const gasMat = new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: sharedSunUniform,
      uTime: timeUniform,
      uRingNormal: { value: new THREE.Vector3(0, 1, 0) },
    },
    vertexShader: `
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vLocalPos = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform float uTime;
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vec3 p = normalize(vLocalPos);
        float lat = p.y;
        float lon = atan(p.z, p.x);

        float swirl = sin(lon * 3.0 + lat * 10.0 + uTime * 0.04) * 0.035;
        float b1 = sin((lat + swirl) * 18.0) * 0.5 + 0.5;
        float b2 = cos((lat - swirl * 0.6) * 32.0) * 0.5 + 0.5;

        vec3 cCream = vec3(0.95, 0.87, 0.72);
        vec3 cRose = vec3(0.84, 0.58, 0.56);
        vec3 cPlum = vec3(0.45, 0.30, 0.58);
        vec3 col = mix(cPlum, cRose, b1);
        col = mix(col, cCream, b2 * 0.52);

        // Storm vortex oval
        vec2 stormDelta = vec2((lon - 0.55) * 1.15, (lat + 0.24) * 2.8);
        float stormDist = length(stormDelta);
        float storm = smoothstep(0.32, 0.06, stormDist);
        float eye = smoothstep(0.14, 0.02, stormDist);
        col = mix(col, vec3(0.93, 0.62, 0.52), storm * 0.75);
        col = mix(col, vec3(0.98, 0.88, 0.76), eye * 0.45);

        // Analytic ring shadow projection along approximate tilted sun in local plane
        float ringShadow = 1.0;
        vec3 sunLocal = normalize(vec3(0.45, 0.62, 0.64));
        if (abs(sunLocal.y) > 0.05) {
          float t = -vLocalPos.y / sunLocal.y;
          if (t > 0.0) {
            vec3 hit = vLocalPos + sunLocal * t;
            float r = length(hit.xz);
            if (r > ${ringInner.toFixed(1)} && r < ${ringOuter.toFixed(1)}) {
              float cassini = smoothstep(13.6, 13.9, r) * (1.0 - smoothstep(14.35, 14.65, r));
              float band = 0.55 + 0.25 * sin(r * 4.5);
              ringShadow = mix(1.0 - band * 0.52, 0.92, cassini);
            }
          }
        }

        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndl = max(0.0, dot(N, normalize(uSunDir)));
        float lit = 0.16 + 0.88 * smoothstep(-0.1, 0.75, ndl) * ringShadow;
        float rim = pow(1.0 - max(0.0, dot(N, V)), 3.0);

        gl_FragColor = vec4(col * lit + vec3(0.89, 0.70, 0.61) * rim * 0.36, 1.0);
      }
    `,
  });

  const gasMesh = new THREE.Mesh(new THREE.SphereGeometry(planetRadius, 36, 28), gasMat);
  gasGiantGroup.add(gasMesh);

  const ringMat = new THREE.ShaderMaterial({
    uniforms: { uTime: timeUniform },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vLocalPos;
      void main() {
        float r = length(vLocalPos.xy);
        float normR = clamp((r - ${ringInner.toFixed(1)}) / ${(ringOuter - ringInner).toFixed(1)}, 0.0, 1.0);
        float angle = atan(vLocalPos.y, vLocalPos.x);

        float edgeFade = smoothstep(0.0, 0.08, normR) * (1.0 - smoothstep(0.88, 1.0, normR));
        // Cassini division gap
        float cassini = smoothstep(0.45, 0.48, normR) * (1.0 - smoothstep(0.55, 0.58, normR));
        float rings = 0.55 + 0.3 * sin(normR * 58.0) + 0.15 * cos(normR * 124.0);
        float sparkle = pow(max(0.0, sin(angle * 28.0 + normR * 90.0 + uTime * 0.45)), 12.0) * 0.25;

        // Soft planet shadow across back edge of ring
        float planetShadow = smoothstep(-0.2, 0.55, vLocalPos.x / r + vLocalPos.y / r * 0.4);
        float shadowMix = mix(0.28, 1.0, planetShadow);

        vec3 innerCol = vec3(0.95, 0.87, 0.72);
        vec3 outerCol = vec3(0.75, 0.65, 0.90);
        vec3 col = mix(innerCol, outerCol, normR) * shadowMix + vec3(1.0, 0.95, 0.88) * sparkle * shadowMix;

        float alpha = edgeFade * (1.0 - cassini * 0.82) * rings * 0.64;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const ringMesh = new THREE.Mesh(new THREE.RingGeometry(ringInner, ringOuter, 72, 2), ringMat);
  ringMesh.rotation.x = Math.PI / 2;
  gasGiantGroup.add(ringMesh);

  // Two orbiting moonlets
  const moonlet1 = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 12, 10),
    new THREE.MeshStandardMaterial({ color: '#f1dfb4', roughness: 0.65, metalness: 0.1 })
  );
  const moonlet2 = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 12, 10),
    new THREE.MeshStandardMaterial({ color: '#b9a7e6', roughness: 0.7, metalness: 0.1 })
  );
  gasGiantGroup.add(moonlet1, moonlet2);
  scene.add(gasGiantGroup);

  // ── 4. DISTANT AQUA PLANET (continents + cloud swirl + soft corona) ─────────
  const aquaBasePos = new THREE.Vector3(-42, -16, 48);
  const aquaMat = new THREE.ShaderMaterial({
    uniforms: { uSunDir: sharedSunUniform, uTime: timeUniform },
    vertexShader: `
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vLocalPos = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform float uTime;
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec3 p = vLocalPos;
        float continent = sin(p.x * 4.5 + p.z * 3.1) * cos(p.y * 4.2 - p.x * 2.0);
        float clouds = smoothstep(0.32, 0.78, sin(p.x * 9.0 + uTime * 0.08 + p.y * 5.0) * 0.5 + 0.5);
        vec3 ocean = vec3(0.16, 0.45, 0.58);
        vec3 land = vec3(0.36, 0.62, 0.66);
        vec3 col = mix(ocean, land, smoothstep(0.15, 0.42, continent));
        col = mix(col, vec3(0.88, 0.94, 0.98), clouds * 0.34);

        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndl = 0.22 + 0.78 * max(0.0, dot(N, normalize(uSunDir)));
        float rim = pow(1.0 - max(0.0, dot(N, V)), 2.8);
        gl_FragColor = vec4(col * ndl + vec3(0.5, 0.84, 0.86) * rim * 0.48, 1.0);
      }
    `,
  });
  const aquaPlanet = new THREE.Mesh(new THREE.SphereGeometry(4.4, 24, 18), aquaMat);
  aquaPlanet.position.copy(aquaBasePos);
  scene.add(aquaPlanet);

  // ── 5. RESTRAINED COSMIC AURORA CURTAIN ─────────────────────────────────────
  const auroraGroup = new THREE.Group();
  auroraGroup.name = 'l1_aurora_curtain';
  auroraGroup.position.set(-2, 26, -78);

  const auroraMat = new THREE.ShaderMaterial({
    uniforms: { uTime: timeUniform },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.y += sin(uv.x * 9.0 + uTime * 0.24) * 2.2;
        p.z += cos(uv.x * 6.0 - uTime * 0.18) * 3.6;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float hFade = smoothstep(0.0, 0.22, vUv.x) * (1.0 - smoothstep(0.78, 1.0, vUv.x));
        float vFade = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.58, 1.0, vUv.y));
        float fold1 = sin(vUv.x * 22.0 + uTime * 0.32 + sin(vUv.y * 5.0)) * 0.5 + 0.5;
        float fold2 = cos(vUv.x * 38.0 - uTime * 0.22) * 0.5 + 0.5;
        float curtain = pow(fold1 * 0.7 + fold2 * 0.3, 2.0);

        vec3 cLavender = vec3(0.73, 0.65, 0.90);
        vec3 cRose = vec3(0.89, 0.70, 0.61);
        vec3 cTeal = vec3(0.50, 0.84, 0.86);
        vec3 col = mix(cLavender, cRose, smoothstep(0.2, 0.75, vUv.x));
        col = mix(col, cTeal, (1.0 - vUv.y) * 0.35);

        float alpha = hFade * vFade * curtain * 0.26;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const ribbonCurve = new THREE.PlaneGeometry(118, 14, 48, 8);
  const auroraMesh = new THREE.Mesh(ribbonCurve, auroraMat);
  auroraMesh.rotation.y = 0.08;
  auroraGroup.add(auroraMesh);
  scene.add(auroraGroup);

  const setSunDirection = (dir: THREE.Vector3) => {
    sharedSunUniform.value.copy(dir).normalize();
  };

  const setCloudOctaves = (octaves: number) => {
    cloudOctavesUniform.value = Math.max(1, Math.min(5, octaves));
  };

  const setCompletionGlow = (ratio: number) => {
    completionUniform.value = Math.max(0, Math.min(1, ratio));
  };

  const update = (delta: number, elapsed: number) => {
    timeUniform.value = elapsed;
    earthMesh.rotation.y += delta * 0.018;
    gasMesh.rotation.y += delta * 0.025;
    aquaPlanet.rotation.y -= delta * 0.022;

    const m1Angle = elapsed * 0.14;
    moonlet1.position.set(Math.cos(m1Angle) * 19.8, Math.sin(m1Angle * 2) * 0.6, Math.sin(m1Angle) * 19.8);
    const m2Angle = -elapsed * 0.19 + 2.1;
    moonlet2.position.set(Math.cos(m2Angle) * 22.4, Math.cos(m2Angle) * 1.1, Math.sin(m2Angle) * 22.4);
  };

  const dispose = () => {
    disposeObject3DTree(earthGroup);
    disposeObject3DTree(moonGroup);
    disposeObject3DTree(gasGiantGroup);
    disposeObject3DTree(auroraGroup);
    aquaPlanet.geometry.dispose();
    aquaMat.dispose();
    earthDayTex.dispose();
    earthNightTex.dispose();
    scene.remove(earthGroup, moonGroup, gasGiantGroup, aquaPlanet, auroraGroup);
  };

  return {
    earthGroup,
    earthMesh,
    earthBasePos,
    moonGroup,
    moonBasePos,
    gasGiantGroup,
    gasGiantBasePos,
    aquaPlanet,
    aquaBasePos,
    auroraGroup,
    setSunDirection,
    setCloudOctaves,
    setCompletionGlow,
    update,
    dispose,
  };
}
