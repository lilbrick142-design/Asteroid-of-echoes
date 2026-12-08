import * as THREE from 'three';
import { SceneBaselineState } from '../experiences/types';

export interface LightingArcSample {
  fogColor: THREE.Color;
  fogDensity: number;
  ambientColor: THREE.Color;
  ambientIntensity: number;
  hemiSkyColor: THREE.Color;
  hemiGroundColor: THREE.Color;
  hemiIntensity: number;
  sunColor: THREE.Color;
  sunIntensity: number;
  fillCoolColor: THREE.Color;
  fillCoolIntensity: number;
  fillWarmColor: THREE.Color;
  fillWarmIntensity: number;
  islandEmissive: THREE.Color;
  islandEmissiveIntensity: number;
  pathColor: THREE.Color;
  pathEmissive: THREE.Color;
  exposure: number;
}

const COOL_START = {
  fogColor: new THREE.Color('#0c0b24'),
  fogDensity: 0.0052,
  ambientColor: new THREE.Color('#5a5496'),
  ambientIntensity: 0.62,
  hemiSkyColor: new THREE.Color('#9ea2e8'),
  hemiGroundColor: new THREE.Color('#1f1636'),
  hemiIntensity: 0.72,
  sunColor: new THREE.Color('#d8dcff'),
  sunIntensity: 1.52,
  fillCoolColor: new THREE.Color('#8e92e6'),
  fillCoolIntensity: 9.0,
  fillWarmColor: new THREE.Color('#c88ca4'),
  fillWarmIntensity: 7.5,
  islandEmissive: new THREE.Color('#1b1334'),
  islandEmissiveIntensity: 0.24,
  pathColor: new THREE.Color('#b9a7e6'),
  pathEmissive: new THREE.Color('#7a63b8'),
  exposure: 0.96,
};

const WARM_END = {
  fogColor: new THREE.Color('#18102c'),
  fogDensity: 0.0044,
  ambientColor: new THREE.Color('#7d5e8c'),
  ambientIntensity: 0.78,
  hemiSkyColor: new THREE.Color('#f0cdb8'),
  hemiGroundColor: new THREE.Color('#2c193a'),
  hemiIntensity: 0.88,
  sunColor: new THREE.Color('#ffe1c4'),
  sunIntensity: 1.88,
  fillCoolColor: new THREE.Color('#b9a7e6'),
  fillCoolIntensity: 10.5,
  fillWarmColor: new THREE.Color('#e8a991'),
  fillWarmIntensity: 14.5,
  islandEmissive: new THREE.Color('#301a35'),
  islandEmissiveIntensity: 0.34,
  pathColor: new THREE.Color('#f1dfb4'),
  pathEmissive: new THREE.Color('#e3b29c'),
  exposure: 1.05,
};

/**
 * Computes the interpolated moonlight-to-rose-gold atmosphere across 0..total albums recovered.
 */
export function sampleLightingArc(collectedCount: number, totalCount = 7): LightingArcSample {
  const t = Math.max(0, Math.min(1, totalCount > 0 ? collectedCount / totalCount : 0));
  // Smooth ease so the 7th album feels like an authentic golden dawn arrival
  const s = t * t * (3 - 2 * t);

  return {
    fogColor: COOL_START.fogColor.clone().lerp(WARM_END.fogColor, s),
    fogDensity: THREE.MathUtils.lerp(COOL_START.fogDensity, WARM_END.fogDensity, s),
    ambientColor: COOL_START.ambientColor.clone().lerp(WARM_END.ambientColor, s),
    ambientIntensity: THREE.MathUtils.lerp(COOL_START.ambientIntensity, WARM_END.ambientIntensity, s),
    hemiSkyColor: COOL_START.hemiSkyColor.clone().lerp(WARM_END.hemiSkyColor, s),
    hemiGroundColor: COOL_START.hemiGroundColor.clone().lerp(WARM_END.hemiGroundColor, s),
    hemiIntensity: THREE.MathUtils.lerp(COOL_START.hemiIntensity, WARM_END.hemiIntensity, s),
    sunColor: COOL_START.sunColor.clone().lerp(WARM_END.sunColor, s),
    sunIntensity: THREE.MathUtils.lerp(COOL_START.sunIntensity, WARM_END.sunIntensity, s),
    fillCoolColor: COOL_START.fillCoolColor.clone().lerp(WARM_END.fillCoolColor, s),
    fillCoolIntensity: THREE.MathUtils.lerp(COOL_START.fillCoolIntensity, WARM_END.fillCoolIntensity, s),
    fillWarmColor: COOL_START.fillWarmColor.clone().lerp(WARM_END.fillWarmColor, s),
    fillWarmIntensity: THREE.MathUtils.lerp(COOL_START.fillWarmIntensity, WARM_END.fillWarmIntensity, s),
    islandEmissive: COOL_START.islandEmissive.clone().lerp(WARM_END.islandEmissive, s),
    islandEmissiveIntensity: THREE.MathUtils.lerp(
      COOL_START.islandEmissiveIntensity,
      WARM_END.islandEmissiveIntensity,
      s
    ),
    pathColor: COOL_START.pathColor.clone().lerp(WARM_END.pathColor, s),
    pathEmissive: COOL_START.pathEmissive.clone().lerp(WARM_END.pathEmissive, s),
    exposure: THREE.MathUtils.lerp(COOL_START.exposure, WARM_END.exposure, s),
  };
}

/**
 * Writes the current lighting-arc sample directly into ExperienceSceneHandles.baseline
 * so every song world smoothly blends out of and back into the current Level 1 recovery warmth.
 */
export function applyLightingArcToBaseline(
  baseline: SceneBaselineState,
  collectedCount: number,
  totalCount = 7
): LightingArcSample {
  const sample = sampleLightingArc(collectedCount, totalCount);
  baseline.fogColor.copy(sample.fogColor);
  baseline.fogDensity = sample.fogDensity;
  baseline.ambientColor.copy(sample.ambientColor);
  baseline.ambientIntensity = sample.ambientIntensity;
  baseline.hemiSkyColor.copy(sample.hemiSkyColor);
  baseline.hemiGroundColor.copy(sample.hemiGroundColor);
  baseline.hemiIntensity = sample.hemiIntensity;
  baseline.sunColor.copy(sample.sunColor);
  baseline.sunIntensity = sample.sunIntensity;
  baseline.cyanLightColor.copy(sample.fillCoolColor);
  baseline.cyanLightIntensity = sample.fillCoolIntensity;
  baseline.pinkLightColor.copy(sample.fillWarmColor);
  baseline.pinkLightIntensity = sample.fillWarmIntensity;
  baseline.islandEmissive.copy(sample.islandEmissive);
  baseline.islandEmissiveIntensity = sample.islandEmissiveIntensity;
  baseline.pathColor.copy(sample.pathColor);
  baseline.pathEmissive.copy(sample.pathEmissive);
  baseline.exposure = sample.exposure;
  return sample;
}
