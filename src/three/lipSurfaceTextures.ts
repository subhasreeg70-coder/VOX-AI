import * as THREE from 'three';

export interface LipSurfaceTextures {
  albedoMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  dispose: () => void;
}

function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Generates procedural 1024x512 anatomical lip surface textures (albedo, normal,
 * roughness, and metallic glitter emissive mask) in pure TypeScript.
 */
export function createLipSurfaceTextures(
  maxAnisotropy = 4
): LipSurfaceTextures {
  const width = 1024;
  const height = 512;

  const heightField = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    const furrowEnv = Math.sin(Math.min(1, Math.max(0, v)) * Math.PI);

    for (let x = 0; x < width; x++) {
      const u = (x / (width - 1)) * 2 - 1;
      const centerMask = Math.pow(Math.max(0, 1 - u * u * 0.85), 0.5);
      const curvePhase = u * 46.0 + Math.sin(v * Math.PI) * u * 5.2;
      const primaryCrease = Math.sin(curvePhase + Math.sin(u * 13.0) * 1.15);
      const secondaryCrease = Math.sin(curvePhase * 2.4 + v * 4.5) * 0.45;
      const fineGrain = (hash2D(x * 0.45, y * 0.45) - 0.5) * 0.22;
      const pillow = Math.sin(v * Math.PI) * 0.25;

      heightField[y * width + x] =
        (primaryCrease * 0.34 + secondaryCrease * 0.18 + fineGrain) *
          furrowEnv *
          centerMask +
        pillow;
    }
  }

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = width;
  albedoCanvas.height = height;
  const aCtx = albedoCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(width, height);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(width, height);

  const normCanvas = document.createElement('canvas');
  normCanvas.width = width;
  normCanvas.height = height;
  const nCtx = normCanvas.getContext('2d')!;
  const nImg = nCtx.createImageData(width, height);

  const emCanvas = document.createElement('canvas');
  emCanvas.width = width;
  emCanvas.height = height;
  const eCtx = emCanvas.getContext('2d')!;
  const eImg = eCtx.createImageData(width, height);

  const bumpStrength = 2.75;

  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const u = (x / (width - 1)) * 2 - 1;
      const hVal = heightField[y * width + x];

      const crest = Math.exp(-Math.pow((v - 0.44) / 0.28, 2));
      const innerShadow = Math.pow(Math.min(1, v * 3.2), 0.72);
      const outerFade =
        1 - Math.pow(Math.max(0, (v - 0.78) / 0.22), 1.6) * 0.55;
      const creaseDarken = THREE.MathUtils.clamp(
        0.82 + hVal * 0.24,
        0.55,
        1.14
      );

      const baseR = (42 + crest * 78) * innerShadow * outerFade * creaseDarken;
      const baseG = (48 + crest * 86) * innerShadow * outerFade * creaseDarken;
      const baseB = (74 + crest * 108) * innerShadow * outerFade * creaseDarken;

      aImg.data[idx] = Math.min(255, Math.max(0, baseR));
      aImg.data[idx + 1] = Math.min(255, Math.max(0, baseG));
      aImg.data[idx + 2] = Math.min(255, Math.max(0, baseB));
      aImg.data[idx + 3] = 255;

      const roughNorm =
        0.2 +
        (1 - crest) * 0.28 +
        Math.max(0, -hVal) * 0.18 +
        Math.abs(u) * 0.08;
      const roughByte = Math.min(255, Math.max(24, Math.round(roughNorm * 255)));
      rImg.data[idx] = roughByte;
      rImg.data[idx + 1] = roughByte;
      rImg.data[idx + 2] = roughByte;
      rImg.data[idx + 3] = 255;

      const xL = Math.max(0, x - 1);
      const xR = Math.min(width - 1, x + 1);
      const yU = Math.max(0, y - 1);
      const yD = Math.min(height - 1, y + 1);
      const dX =
        (heightField[y * width + xR] - heightField[y * width + xL]) *
        bumpStrength;
      const dY =
        (heightField[yD * width + x] - heightField[yU * width + x]) *
        bumpStrength;
      const invLen = 1 / Math.sqrt(dX * dX + dY * dY + 1);
      nImg.data[idx] = Math.round(((-dX * invLen) * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round(((-dY * invLen) * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;

      const rnd = hash2D(x * 1.19, y * 1.83);
      const glitterChance = crest * (1 - Math.abs(u) * 0.35);
      if (rnd > 0.99 - glitterChance * 0.014) {
        const spark = 165 + Math.floor(hash2D(y, x) * 90);
        const tintPick = hash2D(x * 0.71, y * 0.37);
        if (tintPick > 0.86) {
          eImg.data[idx] = Math.min(255, Math.round(spark * 0.96));
          eImg.data[idx + 1] = Math.min(255, Math.round(spark * 0.78));
          eImg.data[idx + 2] = Math.min(255, Math.round(spark * 0.98));
        } else if (tintPick > 0.44) {
          eImg.data[idx] = Math.min(255, Math.round(spark * 0.78));
          eImg.data[idx + 1] = Math.min(255, Math.round(spark * 0.9));
          eImg.data[idx + 2] = 255;
        } else {
          eImg.data[idx] = spark;
          eImg.data[idx + 1] = spark;
          eImg.data[idx + 2] = Math.min(255, Math.round(spark * 1.04));
        }
        eImg.data[idx + 3] = 255;
      } else {
        const subtle = Math.round(crest * 18 * innerShadow);
        eImg.data[idx] = subtle;
        eImg.data[idx + 1] = Math.round(subtle * 1.08);
        eImg.data[idx + 2] = Math.round(subtle * 1.45);
        eImg.data[idx + 3] = 255;
      }
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  nCtx.putImageData(nImg, 0, 0);
  eCtx.putImageData(eImg, 0, 0);

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = maxAnisotropy;

  const normalMap = new THREE.CanvasTexture(normCanvas);
  normalMap.colorSpace = THREE.NoColorSpace;
  normalMap.anisotropy = maxAnisotropy;

  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = maxAnisotropy;

  return {
    albedoMap,
    normalMap,
    roughnessMap,
    emissiveMap,
    dispose: () => {
      albedoMap.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
      emissiveMap.dispose();
    },
  };
}
