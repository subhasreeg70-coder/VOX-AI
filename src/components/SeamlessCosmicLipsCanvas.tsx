import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createSeamlessCosmicLips } from '../three/createSeamlessCosmicLips';

interface SeamlessCosmicLipsCanvasProps {
  pointer: { x: number; y: number };
  pulseTrigger: { triggerAt: number; nx: number; ny: number };
}

// Pre-allocated math helpers outside render loop (Zero GC)
const _ndc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _cursorLocal = new THREE.Vector3(0, 0, 1.0);
const _cursorWorld = new THREE.Vector3(0, 0, 0.8);
const _pulseOrigin = new THREE.Vector3(0, 0, 0.5);
const _hitPoint = new THREE.Vector3();

function detectSoftwareWebGL(): { supported: boolean; isSoftwareGl: boolean } {
  try {
    const probe = document.createElement('canvas');
    const gl =
      probe.getContext('webgl2') ||
      (probe.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) return { supported: false, isSoftwareGl: true };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl =
      /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return { supported: true, isSoftwareGl };
  } catch {
    return { supported: false, isSoftwareGl: true };
  }
}

export const SeamlessCosmicLipsCanvas: React.FC<
  SeamlessCosmicLipsCanvasProps
> = ({ pointer, pulseTrigger }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef(pointer);
  const pulseTriggerRef = useRef(pulseTrigger);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  useEffect(() => {
    pointerRef.current = pointer;
  }, [pointer]);

  useEffect(() => {
    pulseTriggerRef.current = pulseTrigger;
  }, [pulseTrigger]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const { supported, isSoftwareGl } = detectSoftwareWebGL();
    if (!supported) {
      setWebglUnavailable(true);
      return;
    }

    const width = Math.max(mount.clientWidth, 320);
    const height = Math.max(mount.clientHeight, 320);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);
    scene.fog = new THREE.FogExp2(0x000000, 0.036);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 50);
    camera.position.set(0, 0.05, 6.7);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.setSize(width, height);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    mount.appendChild(renderer.domElement);

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglUnavailable(true);
    };
    const handleContextRestored = () => {
      setWebglUnavailable(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener(
      'webglcontextrestored',
      handleContextRestored
    );

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Soft cinematic lighting: silver highlights + blue rim + violet cosmic mist glow
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1a1230, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xf1f5ff, 2.3);
    keyLight.position.set(-2.6, 3.0, 4.0);
    scene.add(keyLight);

    const blueRimLight = new THREE.DirectionalLight(0x60a5fa, 2.2);
    blueRimLight.position.set(-4.2, 1.4, -2.5);
    scene.add(blueRimLight);

    const violetRimLight = new THREE.DirectionalLight(0xa78bfa, 1.85);
    violetRimLight.position.set(3.8, -1.4, -2.6);
    scene.add(violetRimLight);

    const mistGlowLight = new THREE.PointLight(0x818cf8, 3.8, 11, 1.6);
    mistGlowLight.position.set(0.8, 0.05, 1.9);
    scene.add(mistGlowLight);

    // Silver light pulse triggered on click or touch
    const pulseLight = new THREE.PointLight(0xeef4ff, 0, 14, 1.4);
    pulseLight.position.set(1.2, 0.1, 2.6);
    scene.add(pulseLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const handle = createSeamlessCosmicLips(maxAniso);
    handle.lipsPivot.rotation.y = -0.88;
    scene.add(handle.sceneRoot);

    const hitProxyGeo = new THREE.SphereGeometry(2.4, 12, 12);
    const hitProxyMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitProxy = new THREE.Mesh(hitProxyGeo, hitProxyMat);
    handle.lipsPivot.add(hitProxy);

    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    if (!isSoftwareGl) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.44,
        0.58,
        0.58
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
      renderer.compile(scene, camera);
    }

    const updateLayout = (w: number, h: number) => {
      camera.aspect = w / h;
      if (w < 640) {
        camera.fov = 48;
        camera.position.z = 7.6;
      } else if (w < 1024) {
        camera.fov = 44;
        camera.position.z = 7.1;
      } else {
        camera.fov = 40;
        camera.position.z = 6.65;
      }
      camera.updateProjectionMatrix();
    };
    updateLayout(width, height);

    const onResize = () => {
      if (!mount) return;
      const w = Math.max(mount.clientWidth, 320);
      const h = Math.max(mount.clientHeight, 320);
      updateLayout(w, h);
      renderer.setSize(w, h);
      if (composer) composer.setSize(w, h);
      if (bloomPass) bloomPass.resolution.set(w, h);
    };
    window.addEventListener('resize', onResize);

    let smoothedNx = 0;
    let smoothedNy = 0;
    let smoothedHover = 0;
    let lastPulseTrigger = -10;
    let lastRaycast = 0;
    let isNearLips = 0;
    let disposed = false;
    let frameId = 0;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.getElapsedTime();
      const motionScale = prefersReducedMotion ? 0.15 : 1.0;

      const rawNx = (pointerRef.current.x / 100) * 2 - 1;
      const rawNy = -((pointerRef.current.y / 100) * 2 - 1);

      smoothedNx = THREE.MathUtils.damp(smoothedNx, rawNx, 3.8, delta);
      smoothedNy = THREE.MathUtils.damp(smoothedNy, rawNy, 3.8, delta);

      _cursorWorld.set(smoothedNx * 4.5, smoothedNy * 2.6, 0.8);

      if (elapsed - lastRaycast > 0.04) {
        lastRaycast = elapsed;
        _ndc.set(rawNx, rawNy);
        _raycaster.setFromCamera(_ndc, camera);
        const hits = _raycaster.intersectObject(hitProxy, false);
        if (hits.length > 0) {
          isNearLips = 1;
          _hitPoint.copy(hits[0].point);
          handle.lipsPivot.worldToLocal(_hitPoint);
          _cursorLocal.lerp(_hitPoint, 0.45);
        } else {
          isNearLips = 0.25;
          _cursorLocal.set(rawNx * 2.0, rawNy * 1.4, 0.9);
        }
      }

      smoothedHover = THREE.MathUtils.damp(
        smoothedHover,
        isNearLips,
        4.0,
        delta
      );

      // Click / touch ripple trigger
      const trig = pulseTriggerRef.current;
      if (trig.triggerAt > lastPulseTrigger) {
        lastPulseTrigger = trig.triggerAt;
        _ndc.set(trig.nx, trig.ny);
        _raycaster.setFromCamera(_ndc, camera);
        const hits = _raycaster.intersectObject(hitProxy, false);
        if (hits.length > 0) {
          _pulseOrigin.copy(hits[0].point);
          handle.lipsPivot.worldToLocal(_pulseOrigin);
        } else {
          _pulseOrigin.set(0, 0, 0.6);
        }
      }

      const pulseAge = Math.max(
        0,
        performance.now() * 0.001 - lastPulseTrigger
      );
      const pulseStrength =
        pulseAge < 1.7
          ? Math.exp(-pulseAge * 2.1) *
            Math.sin(Math.min(1, pulseAge * 6) * Math.PI * 0.5)
          : 0;

      pulseLight.intensity = pulseStrength * 9.0;

      // Prominent right-side placement on desktop, gently floating
      const w = mount.clientWidth;
      const targetPosX =
        (w >= 1024 ? 1.65 : 0.0) +
        Math.sin(elapsed * 0.4) * 0.06 * motionScale +
        smoothedNx * 0.14;
      const targetPosY =
        (w >= 1024 ? 0.08 : -0.1) +
        Math.sin(elapsed * 0.65) * 0.085 * motionScale +
        smoothedNy * 0.09;

      handle.lipsPivot.position.x = THREE.MathUtils.damp(
        handle.lipsPivot.position.x,
        targetPosX,
        3.8,
        delta
      );
      handle.lipsPivot.position.y = THREE.MathUtils.damp(
        handle.lipsPivot.position.y,
        targetPosY,
        3.8,
        delta
      );

      // Subtle rotation following mouse movement around side-profile angle
      const targetRotY =
        (w >= 1024 ? -0.88 : -0.62) +
        Math.sin(elapsed * 0.34) * 0.1 * motionScale +
        smoothedNx * 0.28;
      const targetRotX =
        Math.cos(elapsed * 0.44) * 0.045 * motionScale - smoothedNy * 0.14;

      handle.lipsPivot.rotation.y = THREE.MathUtils.damp(
        handle.lipsPivot.rotation.y,
        targetRotY,
        3.8,
        delta
      );
      handle.lipsPivot.rotation.x = THREE.MathUtils.damp(
        handle.lipsPivot.rotation.x,
        targetRotX,
        3.8,
        delta
      );

      const breathWave = Math.sin(elapsed * 1.1) * 0.42 + 0.42;
      const speakAmount = (breathWave * 0.72 + pulseStrength * 0.6) * motionScale;

      mistGlowLight.position.x = handle.lipsPivot.position.x - 0.8;
      mistGlowLight.intensity = 3.8 + speakAmount * 1.2 + smoothedHover * 1.3;

      handle.update({
        elapsed,
        speakAmount,
        hoverAmount: smoothedHover,
        pulseAge,
        pulseStrength,
        pulseOrigin: _pulseOrigin,
        cursorLocal: _cursorLocal,
        cursorWorld: _cursorWorld,
      });

      if (composer && !isSoftwareGl) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        handleContextRestored
      );
      handle.dispose();
      hitProxyGeo.dispose();
      hitProxyMat.dispose();
      envTex.dispose();
      composer?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglUnavailable) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full overflow-hidden"
    >
      {/* Full-hero WebGL layer blended seamlessly via mix-blend-screen with soft bottom dissolve */}
      <div
        ref={mountRef}
        className="w-full h-full mix-blend-screen"
        style={{
          WebkitMaskImage:
            'linear-gradient(180deg, #000 0%, #000 84%, transparent 100%)',
          maskImage:
            'linear-gradient(180deg, #000 0%, #000 84%, transparent 100%)',
        }}
      />
    </div>
  );
};

export default SeamlessCosmicLipsCanvas;
