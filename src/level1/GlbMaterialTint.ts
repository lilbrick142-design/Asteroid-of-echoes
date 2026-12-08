import * as THREE from 'three';

export interface RegionTintUniforms {
  uTintColor: { value: THREE.Color };
  uTintStrength: { value: number };
  uBaseLum: { value: number };
  uSkinMaskOnly: { value: number };
}

/**
 * Installs a lightweight luminance-preserving colour tint hook on a cloned
 * MeshStandardMaterial referencing the Tripo GLB's embedded 2K PBR maps.
 *
 * - When `uTintStrength === 0`, the original Tripo albedo renders 100% untouched.
 * - When `uTintStrength > 0`, sculpted strand detail, fabric creases, shadows,
 *   normal maps, and ambient occlusion remain intact even when tinting dark hair
 *   or icy-blue trim to pale gold/lavender/rose.
 * - When `skinMaskOnly` is true (used on `mat_face`), only warm skin pixels are
 *   tinted so glossy eyes, white catchlights, brows, and lashes stay pristine.
 */
export function attachLuminanceTintShader(
  material: THREE.MeshStandardMaterial,
  baseLum: number,
  skinMaskOnly = false
): RegionTintUniforms {
  const uniforms: RegionTintUniforms = {
    uTintColor: { value: new THREE.Color('#ffffff') },
    uTintStrength: { value: 0.0 },
    uBaseLum: { value: Math.max(0.08, baseLum) },
    uSkinMaskOnly: { value: skinMaskOnly ? 1.0 : 0.0 },
  };

  material.userData.tintUniforms = uniforms;
  material.customProgramCacheKey = () =>
    skinMaskOnly ? 'aoe_tripo_tint_skin_v1' : 'aoe_tripo_tint_v1';

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTintColor = uniforms.uTintColor;
    shader.uniforms.uTintStrength = uniforms.uTintStrength;
    shader.uniforms.uBaseLum = uniforms.uBaseLum;
    shader.uniforms.uSkinMaskOnly = uniforms.uSkinMaskOnly;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
uniform vec3 uTintColor;
uniform float uTintStrength;
uniform float uBaseLum;
uniform float uSkinMaskOnly;`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
if (uTintStrength > 0.001) {
  float srcLum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  float detail = clamp(pow(max(srcLum, 0.004) / max(uBaseLum, 0.08), 0.78), 0.22, 1.55);
  vec3 recolored = clamp(uTintColor * detail, vec3(0.0), vec3(1.25));
  float mask = uTintStrength;
  if (uSkinMaskOnly > 0.5) {
    float warmth = smoothstep(0.04, 0.14, diffuseColor.r - diffuseColor.b);
    float notDarkEye = smoothstep(0.06, 0.16, srcLum);
    mask *= warmth * notDarkEye;
  }
  diffuseColor.rgb = mix(diffuseColor.rgb, recolored, clamp(mask, 0.0, 1.0));
}`
    );
  };

  material.needsUpdate = true;
  return uniforms;
}
