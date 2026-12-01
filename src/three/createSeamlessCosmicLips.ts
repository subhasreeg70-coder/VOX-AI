import * as THREE from 'three';
import { createLipSurfaceTextures } from './lipSurfaceTextures';

export interface SeamlessCosmicLipsHandle {
  sceneRoot: THREE.Group;
  lipsPivot: THREE.Group;
  update: (params: {
    elapsed: number;
    speakAmount: number;
    hoverAmount: number;
    pulseAge: number;
    pulseStrength: number;
    pulseOrigin: THREE.Vector3;
    cursorLocal: THREE.Vector3;
    cursorWorld: THREE.Vector3;
  }) => void;
  dispose: () => void;
}

const LIP_HALF_WIDTH = 2.02;

function evaluateLipPoint(
  isUpper: boolean,
  u: number,
  v: number,
  out: THREE.Vector3
): { moveWeight: number } {
  const absU = Math.abs(u);
  const taper = Math.pow(Math.max(0, 1 - u * u), 0.56);
  const softTaper = Math.pow(Math.max(0, 1 - u * u), 0.36);

  const faceZ = -0.84 * u * u;
  const lineY = 0.055 * u * u - 0.015 * Math.pow(u, 4);
  const apertureEnv = Math.pow(Math.max(0, 1 - Math.pow(u * 1.14, 2)), 1.4);
  const restGap = 0.108 * apertureEnv;
  const x = u * LIP_HALF_WIDTH;

  if (isUpper) {
    const cupidsBow =
      0.21 * Math.exp(-Math.pow((absU - 0.165) / 0.145, 2)) -
      0.085 * Math.exp(-Math.pow(u / 0.082, 2));
    const tubercle = -0.055 * Math.exp(-Math.pow(u / 0.14, 2));

    const innerY = lineY + restGap * 0.56 + tubercle * taper;
    const outerY = lineY + taper * (0.56 + cupidsBow) + restGap * 0.14;

    const theta = v * Math.PI;
    const yBlend = 0.5 - 0.5 * Math.cos(theta);
    const y = THREE.MathUtils.lerp(innerY, outerY, yBlend);

    const innerTuck = -0.26 * softTaper * Math.pow(Math.max(0, 1 - v * 2.4), 1.6);
    const crestBulge =
      Math.sin(Math.pow(v, 0.84) * Math.PI) *
      taper *
      (0.68 +
        0.15 * Math.exp(-Math.pow(u / 0.24, 2)) +
        0.06 * Math.exp(-Math.pow((absU - 0.165) / 0.14, 2)));
    const whiteRoll =
      0.038 * Math.exp(-Math.pow((v - 0.92) / 0.08, 2)) * taper;
    const microFurrow =
      Math.sin(u * 46 + Math.sin(u * 12) * 1.1) *
      0.006 *
      Math.sin(theta) *
      taper;

    const z = faceZ + innerTuck + crestBulge + whiteRoll + microFurrow + 0.08;
    out.set(x, y, z);

    const moveWeight = Math.pow(1 - v * 0.82, 1.35) * apertureEnv;
    return { moveWeight };
  } else {
    const bilobe = 0.115 * Math.exp(-Math.pow((absU - 0.18) / 0.175, 2));
    const centerCleft = -0.028 * Math.exp(-Math.pow(u / 0.07, 2));

    const innerY = lineY - restGap * 0.44;
    const outerY =
      lineY - taper * (0.65 + bilobe + centerCleft) - restGap * 0.14;

    const theta = v * Math.PI;
    const yBlend = 0.5 - 0.5 * Math.cos(theta);
    const y = THREE.MathUtils.lerp(innerY, outerY, yBlend);

    const innerTuck = -0.25 * softTaper * Math.pow(Math.max(0, 1 - v * 2.4), 1.6);
    const crestBulge =
      Math.sin(Math.pow(v, 0.82) * Math.PI) *
      taper *
      (0.59 + 0.14 * Math.exp(-Math.pow((absU - 0.16) / 0.22, 2)));
    const borderSoft =
      0.024 * Math.exp(-Math.pow((v - 0.9) / 0.1, 2)) * taper;
    const microFurrow =
      Math.sin(u * 42 + Math.sin(u * 10)) *
      0.0065 *
      Math.sin(theta) *
      taper;

    const z = faceZ + innerTuck + crestBulge + borderSoft + microFurrow + 0.01;
    out.set(x, y, z);

    const moveWeight = Math.pow(1 - v * 0.78, 1.25) * apertureEnv;
    return { moveWeight };
  }
}

function buildLipMeshGeometry(
  isUpper: boolean,
  uSegments = 144,
  vSegments = 52
): THREE.BufferGeometry {
  const vertCount = (uSegments + 1) * (vSegments + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const lipSideAttr = new Float32Array(vertCount);
  const moveWeightAttr = new Float32Array(vertCount);
  const edgeFadeAttr = new Float32Array(vertCount);
  const indices: number[] = [];

  const tmp = new THREE.Vector3();
  const sideVal = isUpper ? 1.0 : -1.0;

  let ptr = 0;
  let uvPtr = 0;
  let attrIdx = 0;

  for (let iv = 0; iv <= vSegments; iv++) {
    const v = iv / vSegments;
    for (let iu = 0; iu <= uSegments; iu++) {
      const u = (iu / uSegments) * 2 - 1;
      const { moveWeight } = evaluateLipPoint(isUpper, u, v, tmp);

      positions[ptr++] = tmp.x;
      positions[ptr++] = tmp.y;
      positions[ptr++] = tmp.z;

      uvs[uvPtr++] = iu / uSegments;
      uvs[uvPtr++] = v;

      lipSideAttr[attrIdx] = sideVal;
      moveWeightAttr[attrIdx] = moveWeight;
      // Dissolve outer vermilion edge and far corners organically into cosmic dust
      const vFade = 1.0 - Math.pow(Math.max(0, (v - 0.72) / 0.28), 1.8);
      const uFade = 1.0 - Math.pow(Math.max(0, (Math.abs(u) - 0.8) / 0.2), 1.6);
      edgeFadeAttr[attrIdx] = THREE.MathUtils.clamp(vFade * uFade, 0.0, 1.0);
      attrIdx++;
    }
  }

  const rowStride = uSegments + 1;
  for (let iv = 0; iv < vSegments; iv++) {
    for (let iu = 0; iu < uSegments; iu++) {
      const a = iv * rowStride + iu;
      const b = a + 1;
      const c = a + rowStride;
      const d = c + 1;
      if (isUpper) indices.push(a, b, c, b, d, c);
      else indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute('aLipSide', new THREE.BufferAttribute(lipSideAttr, 1));
  geometry.setAttribute(
    'aMoveWeight',
    new THREE.BufferAttribute(moveWeightAttr, 1)
  );
  geometry.setAttribute('aEdgeFade', new THREE.BufferAttribute(edgeFadeAttr, 1));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeTangents();
  return geometry;
}

function buildOralCavityGeometry(): THREE.BufferGeometry {
  const uSegs = 64;
  const vSegs = 16;
  const positions = new Float32Array((uSegs + 1) * (vSegs + 1) * 3);
  const indices: number[] = [];

  let ptr = 0;
  for (let iv = 0; iv <= vSegs; iv++) {
    const t = iv / vSegs;
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = (iu / uSegs) * 2 - 1;
      const taper = Math.pow(Math.max(0, 1 - u * u), 0.7);
      const x = u * (LIP_HALF_WIDTH * 0.92);
      const yCenter = 0.055 * u * u;
      const y = yCenter + (t - 0.5) * 0.34 * taper;
      const z = -0.84 * u * u - 0.22 - 0.26 * Math.sin(t * Math.PI) * taper;
      positions[ptr++] = x;
      positions[ptr++] = y;
      positions[ptr++] = z;
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createSeamlessCosmicLips(
  maxAnisotropy: number
): SeamlessCosmicLipsHandle {
  const sceneRoot = new THREE.Group();
  const lipsPivot = new THREE.Group();
  sceneRoot.add(lipsPivot);

  const textures = createLipSurfaceTextures(maxAnisotropy);

  const sharedUniforms = {
    uTime: { value: 0 },
    uSpeak: { value: 0 },
    uHover: { value: 0 },
    uPulseAge: { value: 99 },
    uPulseStrength: { value: 0 },
    uPulseOrigin: { value: new THREE.Vector3(0, 0, 0.5) },
    uCursorLocal: { value: new THREE.Vector3(0, 0, 1.2) },
    uCursorWorld: { value: new THREE.Vector3(0, 0, 0.8) },
  };

  // Sculpted PBR Lips Material with soft edge dissolution into space
  const lipMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#c7d4ec'),
    map: textures.albedoMap,
    normalMap: textures.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: textures.roughnessMap,
    roughness: 0.76,
    metalness: 0.72,
    clearcoat: 0.86,
    clearcoatRoughness: 0.18,
    iridescence: 0.48,
    iridescenceIOR: 1.4,
    emissive: new THREE.Color('#9ab2e6'),
    emissiveMap: textures.emissiveMap,
    emissiveIntensity: 0.95,
    envMapIntensity: 1.35,
    transparent: true,
    depthWrite: true,
  });

  lipMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uSpeak = sharedUniforms.uSpeak;
    shader.vertexShader =
      `
      uniform float uSpeak;
      attribute float aLipSide;
      attribute float aMoveWeight;
      attribute float aEdgeFade;
      varying float vEdgeFade;
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vEdgeFade = aEdgeFade;
      float speakDelta = uSpeak * aMoveWeight;
      transformed.y += aLipSide * speakDelta * 0.085;
      transformed.z += speakDelta * 0.025;
      `
    );

    shader.fragmentShader =
      `varying float vEdgeFade;\n` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
      gl_FragColor.a *= vEdgeFade;
      #include <dithering_fragment>
      `
    );
  };

  // 1. Midground: Upper & Lower Lips + Inner Shadow Cavity
  const upperGeo = buildLipMeshGeometry(true);
  lipsPivot.add(new THREE.Mesh(upperGeo, lipMaterial));

  const lowerGeo = buildLipMeshGeometry(false);
  lipsPivot.add(new THREE.Mesh(lowerGeo, lipMaterial));

  const cavityGeo = buildOralCavityGeometry();
  const cavityMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#020205'),
    roughness: 0.96,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  lipsPivot.add(new THREE.Mesh(cavityGeo, cavityMat));

  // 2. Perioral Stardust Contour (Dissolving Philtrum, Mentolabial & Chin Mist — Zero Hard Edges)
  const contourCount = 4200;
  const cPos = new Float32Array(contourCount * 3);
  const cMeta = new Float32Array(contourCount * 3); // [fade, phase, size]
  const tmpBorder = new THREE.Vector3();

  for (let i = 0; i < contourCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const ring = Math.pow(Math.random(), 0.72); // denser near lip border, fading outward
    const u = THREE.MathUtils.clamp(Math.cos(angle), -1, 1);
    const isUpper = Math.sin(angle) >= 0;
    evaluateLipPoint(isUpper, u, 0.95, tmpBorder);

    const expandX = 1.0 + ring * 0.7;
    const expandY = 1.0 + ring * 1.25;
    const x = tmpBorder.x * expandX + (Math.random() - 0.5) * 0.08;
    const y =
      tmpBorder.y * expandY +
      (isUpper ? ring * 0.45 : -ring * 0.48) +
      (Math.random() - 0.5) * 0.08;

    const philtrumDimple =
      isUpper && ring > 0.04
        ? -0.14 * Math.exp(-Math.pow(x / 0.24, 2)) * Math.sin(Math.min(1, ring) * Math.PI)
        : 0;
    const subnasaleSweep =
      isUpper && ring > 0.35
        ? 0.18 * Math.pow((ring - 0.35) / 0.65, 1.5) * Math.exp(-Math.pow(x / 0.85, 2))
        : 0;
    const mentolabialFold =
      !isUpper && ring > 0.05 && ring < 0.55
        ? -0.17 * Math.sin(((ring - 0.05) / 0.5) * Math.PI) * Math.exp(-Math.pow(x / 0.65, 2))
        : 0;
    const chinProminence =
      !isUpper && ring >= 0.35
        ? 0.22 * Math.sin(((ring - 0.35) / 0.65) * Math.PI) * Math.exp(-Math.pow(x / 0.72, 2))
        : 0;

    const z =
      tmpBorder.z -
      ring * 0.55 -
      0.12 * (x * x) * ring +
      philtrumDimple +
      subnasaleSweep +
      mentolabialFold +
      chinProminence +
      (Math.random() - 0.5) * 0.08;

    cPos[i * 3] = x;
    cPos[i * 3 + 1] = y;
    cPos[i * 3 + 2] = z;

    cMeta[i * 3] = Math.pow(1 - ring, 1.45);
    cMeta[i * 3 + 1] = Math.random() * Math.PI * 2;
    cMeta[i * 3 + 2] = 0.8 + Math.random() * 1.9;
  }

  const contourGeo = new THREE.BufferGeometry();
  contourGeo.setAttribute('position', new THREE.BufferAttribute(cPos, 3));
  contourGeo.setAttribute('aMeta', new THREE.BufferAttribute(cMeta, 3));

  const contourMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uHover: sharedUniforms.uHover,
      uPulseAge: sharedUniforms.uPulseAge,
      uPulseStrength: sharedUniforms.uPulseStrength,
      uPulseOrigin: sharedUniforms.uPulseOrigin,
      uCursorLocal: sharedUniforms.uCursorLocal,
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uHover;
      uniform float uPulseAge;
      uniform float uPulseStrength;
      uniform vec3 uPulseOrigin;
      uniform vec3 uCursorLocal;
      uniform float uPixelRatio;

      attribute vec3 aMeta;
      varying float vAlpha;
      varying float vPulseGlow;

      void main() {
        vec3 pos = position;
        float distCursor = distance(pos, uCursorLocal);
        float hoverProx = smoothstep(2.0, 0.2, distCursor) * uHover;
        pos += normalize(pos - uCursorLocal + vec3(0.0, 0.0, 0.3)) * hoverProx * 0.14;

        float distPulse = distance(pos, uPulseOrigin);
        float waveFront = uPulseAge * 3.5;
        float rippleRing = exp(-pow((distPulse - waveFront) * 2.2, 2.0)) * uPulseStrength;
        pos += normalize(pos + vec3(0.0, 0.0, 0.4)) * rippleRing * 0.16;

        pos.z += sin(uTime * 0.9 + aMeta.y) * 0.015;
        vPulseGlow = rippleRing;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float twinkle = 0.5 + 0.5 * sin(uTime * 1.6 + aMeta.y);
        vAlpha = aMeta.x * (0.28 + twinkle * 0.48) * (1.0 + hoverProx * 0.8 + rippleRing * 0.9);
        gl_PointSize = aMeta.z * (1.0 + hoverProx * 0.25) * uPixelRatio * (18.0 / max(1.0, -mvPosition.z));
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      varying float vPulseGlow;
      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        if (d > 0.5) discard;
        float soft = exp(-d * d * 12.0);
        vec3 col = mix(vec3(0.62, 0.72, 0.96), vec3(0.92, 0.95, 1.0), clamp(vPulseGlow * 0.7 + 0.25, 0.0, 1.0));
        gl_FragColor = vec4(col, soft * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  lipsPivot.add(new THREE.Points(contourGeo, contourMat));

  // 3. Lip Surface Glitter & Sparkle Shell (~10,000 GPU particles)
  const surfaceCount = 10000;
  const sPos = new Float32Array(surfaceCount * 3);
  const sSide = new Float32Array(surfaceCount);
  const sWeight = new Float32Array(surfaceCount);
  const sPhase = new Float32Array(surfaceCount);
  const sSize = new Float32Array(surfaceCount);
  const sBand = new Float32Array(surfaceCount);

  const tmpPos = new THREE.Vector3();
  for (let i = 0; i < surfaceCount; i++) {
    const isUpper = i % 2 === 0;
    const rawU = Math.random() * 2 - 1;
    const u = Math.sign(rawU) * Math.pow(Math.abs(rawU), 0.85);
    const v =
      Math.random() < 0.78
        ? THREE.MathUtils.clamp(0.1 + Math.random() * 0.84, 0.02, 0.98)
        : Math.random();

    const { moveWeight } = evaluateLipPoint(isUpper, u, v, tmpPos);
    const lift = 0.008 + Math.random() * 0.028;

    sPos[i * 3] = tmpPos.x + (Math.random() - 0.5) * 0.014;
    sPos[i * 3 + 1] = tmpPos.y + (Math.random() - 0.5) * 0.014;
    sPos[i * 3 + 2] = tmpPos.z + lift;

    sSide[i] = isUpper ? 1.0 : -1.0;
    sWeight[i] = moveWeight;
    sPhase[i] = Math.random() * Math.PI * 2;
    sBand[i] = Math.random();

    const starRoll = Math.random();
    if (starRoll > 0.945) sSize[i] = 2.7 + Math.random() * 2.1;
    else if (starRoll > 0.6) sSize[i] = 1.2 + Math.random() * 1.4;
    else sSize[i] = 0.7 + Math.random() * 1.1;
  }

  const lipParticleGeo = new THREE.BufferGeometry();
  lipParticleGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  lipParticleGeo.setAttribute('aLipSide', new THREE.BufferAttribute(sSide, 1));
  lipParticleGeo.setAttribute(
    'aMoveWeight',
    new THREE.BufferAttribute(sWeight, 1)
  );
  lipParticleGeo.setAttribute('aPhase', new THREE.BufferAttribute(sPhase, 1));
  lipParticleGeo.setAttribute('aSize', new THREE.BufferAttribute(sSize, 1));
  lipParticleGeo.setAttribute('aBand', new THREE.BufferAttribute(sBand, 1));

  const lipParticleMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uSpeak: sharedUniforms.uSpeak,
      uHover: sharedUniforms.uHover,
      uPulseAge: sharedUniforms.uPulseAge,
      uPulseStrength: sharedUniforms.uPulseStrength,
      uPulseOrigin: sharedUniforms.uPulseOrigin,
      uCursorLocal: sharedUniforms.uCursorLocal,
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uSpeak;
      uniform float uHover;
      uniform float uPulseAge;
      uniform float uPulseStrength;
      uniform vec3 uPulseOrigin;
      uniform vec3 uCursorLocal;
      uniform float uPixelRatio;

      attribute float aLipSide;
      attribute float aMoveWeight;
      attribute float aPhase;
      attribute float aSize;
      attribute float aBand;

      varying float vAlpha;
      varying float vBand;
      varying float vTwinkle;
      varying float vPulseGlow;

      void main() {
        vec3 pos = position;
        float speakDelta = uSpeak * aMoveWeight;
        pos.y += aLipSide * speakDelta * 0.085;
        pos.z += speakDelta * 0.025;

        // Hover shimmer and gentle outward spread near cursor
        float distCursor = distance(pos, uCursorLocal);
        float hoverProx = smoothstep(1.9, 0.15, distCursor) * uHover;
        pos += normalize(pos - uCursorLocal + vec3(0.0, 0.0, 0.4)) * hoverProx * 0.13;

        // Click/touch silver ripple
        float distPulse = distance(pos, uPulseOrigin);
        float waveFront = uPulseAge * 3.4;
        float rippleRing = exp(-pow((distPulse - waveFront) * 2.5, 2.0)) * uPulseStrength;
        pos += normalize(pos + vec3(0.0, 0.0, 0.5)) * rippleRing * 0.15;
        vPulseGlow = rippleRing;

        pos.z += sin(uTime * 1.4 + aPhase) * 0.008;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float twinkle = 0.46 + 0.54 * sin(uTime * (1.8 + aBand) + aPhase);
        vTwinkle = twinkle;
        vBand = aBand;
        vAlpha = (0.42 + twinkle * 0.58) * (1.0 + hoverProx * 0.72 + rippleRing * 0.95);

        float sizeBoost = 1.0 + hoverProx * 0.35 + rippleRing * 0.45;
        gl_PointSize = aSize * sizeBoost * uPixelRatio * (18.0 / max(1.0, -mvPosition.z));
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      varying float vBand;
      varying float vTwinkle;
      varying float vPulseGlow;

      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        if (d > 0.5) discard;

        float core = exp(-d * d * 17.0);
        float starFlare = 0.0;
        if (vBand > 0.92) {
          float ax = exp(-abs(uv.y) * 20.0) * exp(-abs(uv.x) * 6.0);
          float ay = exp(-abs(uv.x) * 20.0) * exp(-abs(uv.y) * 6.0);
          starFlare = (ax + ay) * 0.78;
        }

        vec3 silver = vec3(0.9, 0.93, 0.98);
        vec3 iceBlue = vec3(0.62, 0.83, 0.99);
        vec3 violet = vec3(0.73, 0.64, 0.99);
        vec3 subtlePink = vec3(0.93, 0.72, 0.92);

        vec3 col = mix(silver, iceBlue, smoothstep(0.35, 0.68, vBand));
        col = mix(col, violet, smoothstep(0.68, 0.88, vBand));
        col = mix(col, subtlePink, smoothstep(0.88, 0.97, vBand) * 0.6);
        col = mix(col, vec3(1.0), clamp(vPulseGlow * 0.75, 0.0, 0.8));

        gl_FragColor = vec4(col * (1.0 + vTwinkle * 0.36), clamp((core + starFlare) * vAlpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  lipsPivot.add(new THREE.Points(lipParticleGeo, lipParticleMat));

  // 4. Flowing Cosmic Mist & Outward Breath Stream emerging from the lips (~4,600 particles)
  const mistCount = 4600;
  const mPos = new Float32Array(mistCount * 3);
  const mSeed = new Float32Array(mistCount * 4);

  for (let i = 0; i < mistCount; i++) {
    const u = (Math.random() * 2 - 1) * 0.82;
    const isUpper = Math.random() > 0.5;
    evaluateLipPoint(isUpper, u, 0.06 + Math.random() * 0.34, tmpPos);
    mPos[i * 3] = tmpPos.x;
    mPos[i * 3 + 1] = tmpPos.y * 0.65;
    mPos[i * 3 + 2] = tmpPos.z + 0.04;

    mSeed[i * 4] = Math.random();
    mSeed[i * 4 + 1] = 0.09 + Math.random() * 0.14;
    mSeed[i * 4 + 2] = (Math.random() - 0.5) * Math.PI * 2;
    mSeed[i * 4 + 3] =
      Math.random() > 0.82
        ? 5.0 + Math.random() * 6.5 // soft smoky nebula mist
        : 1.0 + Math.random() * 2.2;
  }

  const mistGeo = new THREE.BufferGeometry();
  mistGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
  mistGeo.setAttribute('aSeed', new THREE.BufferAttribute(mSeed, 4));

  const mistMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uHover: sharedUniforms.uHover,
      uPulseAge: sharedUniforms.uPulseAge,
      uPulseStrength: sharedUniforms.uPulseStrength,
      uPulseOrigin: sharedUniforms.uPulseOrigin,
      uCursorLocal: sharedUniforms.uCursorLocal,
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uHover;
      uniform float uPulseAge;
      uniform float uPulseStrength;
      uniform vec3 uPulseOrigin;
      uniform vec3 uCursorLocal;
      uniform float uPixelRatio;

      attribute vec4 aSeed;

      varying float vLife;
      varying float vTone;
      varying float vIsMist;
      varying float vBoost;

      void main() {
        float life = fract(aSeed.x + uTime * aSeed.y);
        vLife = life;
        vTone = fract(aSeed.z * 3.17);
        vIsMist = smoothstep(3.2, 6.2, aSeed.w);

        vec3 pos = position;
        float outward = life * 4.4;
        float swirl = aSeed.z + life * 3.1 + uTime * 0.28;
        float radiusSpread = pow(life, 1.25) * (0.45 + abs(sin(aSeed.z)) * 2.2);

        pos.z += outward;
        pos.x += cos(swirl) * radiusSpread + sin(uTime * 0.6 + aSeed.x * 6.28) * 0.35 * life;
        pos.y += sin(swirl) * radiusSpread * 0.72 + life * 0.28;

        float distCursor = distance(pos, uCursorLocal);
        float hoverProx = smoothstep(2.6, 0.2, distCursor) * uHover;
        pos += normalize(pos - uCursorLocal + vec3(0.0, 0.0, 0.3)) * hoverProx * 0.3;

        float distPulse = distance(pos, uPulseOrigin);
        float waveFront = uPulseAge * 3.9;
        float rippleRing = exp(-pow((distPulse - waveFront) * 1.7, 2.0)) * uPulseStrength;
        pos += normalize(pos - uPulseOrigin + vec3(0.0, 0.0, 0.5)) * rippleRing * 0.34;

        vBoost = hoverProx + rippleRing;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float fadeScale = sin(life * 3.14159);
        gl_PointSize = aSeed.w * (0.7 + fadeScale * 0.9) * (1.0 + vBoost * 0.35) * uPixelRatio * (18.0 / max(1.0, -mvPosition.z));
      }
    `,
    fragmentShader: `
      varying float vLife;
      varying float vTone;
      varying float vIsMist;
      varying float vBoost;

      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        if (d > 0.5) discard;

        float falloff = mix(12.5, 4.0, vIsMist);
        float soft = exp(-d * d * falloff);
        // Smooth gradual fade out to zero into the homepage background
        float lifeFade = smoothstep(0.0, 0.16, vLife) * (1.0 - smoothstep(0.45, 1.0, vLife));

        vec3 iceBlue = vec3(0.52, 0.78, 0.99);
        vec3 violet = vec3(0.65, 0.54, 0.98);
        vec3 subtlePink = vec3(0.92, 0.68, 0.9);
        vec3 silver = vec3(0.88, 0.92, 0.98);

        vec3 col = mix(iceBlue, violet, vTone);
        col = mix(col, subtlePink, smoothstep(0.76, 0.96, vTone) * 0.52);
        col = mix(col, silver, clamp(vBoost * 0.68, 0.0, 0.78));

        float baseOpacity = mix(0.66, 0.16, vIsMist);
        gl_FragColor = vec4(col, soft * lifeFade * (baseOpacity + vBoost * 0.36));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  lipsPivot.add(new THREE.Points(mistGeo, mistMat));

  // 5. Unbounded Background Cosmic Mist + Foreground Floating Particles across the ENTIRE Hero Scene
  // Layered depth: background stars & nebula (-6..-1.5) + foreground bokeh dust (+1.5..+4.2)
  const fieldCount = 4800;
  const fPos = new Float32Array(fieldCount * 3);
  const fMeta = new Float32Array(fieldCount * 4); // [orbitSpeed, phase, size, layerMix]

  for (let i = 0; i < fieldCount; i++) {
    const roll = Math.random();
    let x: number;
    let y: number;
    let z: number;
    let size: number;

    if (roll < 0.22) {
      // Foreground floating particles drifting across the hero in front of the lips
      x = (Math.random() - 0.42) * 14.0;
      y = (Math.random() - 0.5) * 7.5;
      z = 1.4 + Math.random() * 2.8;
      size = 2.8 + Math.random() * 3.8;
    } else if (roll < 0.38) {
      // Soft smoky background cosmic mist clouds around & behind the lips
      x = 1.4 + (Math.random() - 0.55) * 11.5;
      y = (Math.random() - 0.5) * 6.5;
      z = -4.2 + Math.random() * 2.8;
      size = 10.0 + Math.random() * 14.0;
    } else {
      // Background galaxy stars & silver dust flowing smoothly beyond the lips
      x = (Math.random() - 0.44) * 16.5;
      y = (Math.random() - 0.5) * 8.5;
      z = -6.0 + Math.random() * 4.5;
      size = Math.random() > 0.92 ? 2.6 + Math.random() * 2.2 : 0.75 + Math.random() * 1.7;
    }

    fPos[i * 3] = x;
    fPos[i * 3 + 1] = y;
    fPos[i * 3 + 2] = z;

    fMeta[i * 4] = 0.02 + Math.random() * 0.05;
    fMeta[i * 4 + 1] = Math.random() * Math.PI * 2;
    fMeta[i * 4 + 2] = size;
    fMeta[i * 4 + 3] = Math.random();
  }

  const fieldGeo = new THREE.BufferGeometry();
  fieldGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
  fieldGeo.setAttribute('aMeta', new THREE.BufferAttribute(fMeta, 4));

  const fieldMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uHover: sharedUniforms.uHover,
      uPulseAge: sharedUniforms.uPulseAge,
      uPulseStrength: sharedUniforms.uPulseStrength,
      uCursorWorld: sharedUniforms.uCursorWorld,
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uHover;
      uniform float uPulseAge;
      uniform float uPulseStrength;
      uniform vec3 uCursorWorld;
      uniform float uPixelRatio;

      attribute vec4 aMeta;

      varying float vAlpha;
      varying float vColorMix;
      varying float vIsSmoky;
      varying float vIsBokeh;
      varying float vTwinkle;
      varying float vBoost;

      void main() {
        vec3 pos = position;

        // Organic fluid drift across the entire hero universe
        pos.x += sin(uTime * aMeta.x * 4.0 + aMeta.y) * 0.25;
        pos.y += cos(uTime * aMeta.x * 3.2 + aMeta.y * 1.3) * 0.18;

        // Gentle cursor parallax & hover spread
        float depthNorm = clamp((pos.z + 6.0) / 10.2, 0.15, 1.0);
        pos.xy += uCursorWorld.xy * (0.12 * depthNorm);

        float distCursor = distance(pos.xy, uCursorWorld.xy);
        float hoverProx = smoothstep(2.8, 0.2, distCursor) * uHover;
        pos.xy += normalize(pos.xy - uCursorWorld.xy + vec2(0.01)) * hoverProx * 0.22;

        // Subtle ripple across nearby universe particles on click/touch
        float waveDist = distance(pos.xy, vec2(1.4, 0.0));
        float waveFront = uPulseAge * 4.5;
        float ripple = exp(-pow((waveDist - waveFront) * 1.4, 2.0)) * uPulseStrength;
        pos.xy += normalize(pos.xy - vec2(1.4, 0.0) + vec2(0.01)) * ripple * 0.24;

        vBoost = hoverProx + ripple;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        vIsSmoky = step(7.5, aMeta.z);
        vIsBokeh = step(2.6, aMeta.z) * (1.0 - vIsSmoky);
        vColorMix = aMeta.w;

        float twinkle = 0.45 + 0.55 * sin(uTime * 1.8 + aMeta.y);
        vTwinkle = twinkle;

        // Soft fade near outer viewport bounds so nothing ever hits a hard border
        float radialBoundFade = smoothstep(10.5, 3.2, length(pos.xy * vec2(0.75, 1.2)));
        float baseAlpha = mix(0.32 + twinkle * 0.6, 0.055, vIsSmoky);
        baseAlpha = mix(baseAlpha, 0.34, vIsBokeh);
        vAlpha = baseAlpha * radialBoundFade * (1.0 + vBoost * 0.65);

        gl_PointSize = aMeta.z * (1.0 + vBoost * 0.25) * uPixelRatio * (18.0 / max(1.4, -mvPosition.z));
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      varying float vColorMix;
      varying float vIsSmoky;
      varying float vIsBokeh;
      varying float vTwinkle;
      varying float vBoost;

      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        if (d > 0.5) discard;

        float sharpness = mix(15.0, 5.0, max(vIsBokeh, vIsSmoky));
        float glow = exp(-d * d * sharpness);

        float star = 0.0;
        if (vColorMix > 0.9 && vIsSmoky < 0.5 && vIsBokeh < 0.5) {
          float ax = exp(-abs(uv.y) * 22.0) * exp(-abs(uv.x) * 6.0);
          float ay = exp(-abs(uv.x) * 22.0) * exp(-abs(uv.y) * 6.0);
          star = (ax + ay) * 0.85 * vTwinkle;
        }

        vec3 silver = vec3(0.88, 0.92, 0.98);
        vec3 iceBlue = vec3(0.58, 0.8, 0.99);
        vec3 violet = vec3(0.71, 0.62, 0.99);
        vec3 subtlePink = vec3(0.92, 0.7, 0.9);

        vec3 col = mix(silver, iceBlue, smoothstep(0.25, 0.55, vColorMix));
        col = mix(col, violet, smoothstep(0.55, 0.85, vColorMix));
        col = mix(col, subtlePink, smoothstep(0.85, 0.97, vColorMix) * 0.55);
        col = mix(col, vec3(1.0), clamp(vBoost * 0.5, 0.0, 0.65));

        gl_FragColor = vec4(col, clamp((glow + star) * vAlpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  sceneRoot.add(new THREE.Points(fieldGeo, fieldMat));

  return {
    sceneRoot,
    lipsPivot,
    update: ({
      elapsed,
      speakAmount,
      hoverAmount,
      pulseAge,
      pulseStrength,
      pulseOrigin,
      cursorLocal,
      cursorWorld,
    }) => {
      sharedUniforms.uTime.value = elapsed;
      sharedUniforms.uSpeak.value = speakAmount;
      sharedUniforms.uHover.value = hoverAmount;
      sharedUniforms.uPulseAge.value = pulseAge;
      sharedUniforms.uPulseStrength.value = pulseStrength;
      sharedUniforms.uPulseOrigin.value.copy(pulseOrigin);
      sharedUniforms.uCursorLocal.value.copy(cursorLocal);
      sharedUniforms.uCursorWorld.value.copy(cursorWorld);

      lipMaterial.emissiveIntensity =
        0.95 + hoverAmount * 0.45 + pulseStrength * 0.5;
    },
    dispose: () => {
      upperGeo.dispose();
      lowerGeo.dispose();
      cavityGeo.dispose();
      contourGeo.dispose();
      lipParticleGeo.dispose();
      mistGeo.dispose();
      fieldGeo.dispose();

      lipMaterial.dispose();
      cavityMat.dispose();
      contourMat.dispose();
      lipParticleMat.dispose();
      mistMat.dispose();
      fieldMat.dispose();
      textures.dispose();
    },
  };
}
