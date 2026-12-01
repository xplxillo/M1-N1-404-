// @ai-module: window-404-silhouette
// @ai-desc: 实拍大楼 404 源窗锚点 + 1px 长焦牵引线 + 0.4s 远景定位硬切入场 + Three.js Depth Shader 放大视窗
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ACT1_TENSION_CONFIG as T } from '../../constants/act1Tension.constants';
import { useAct1LockStore } from '../../store/useAct1LockStore';
import { build404Scene } from '../../three/build404Scene';
import { createDepthOutlineMaterial } from '../../three/depthOutlineShader';
import './Window404Silhouette.css';

export function Window404Silhouette() {
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const pose = useAct1LockStore((state) => state.posePreview ?? state.silhouettePose);
  const isPreviewing = useAct1LockStore((state) => state.posePreview !== null);
  const visualMode = useAct1LockStore((state) => state.visualMode);
  const phase = useAct1LockStore((state) => state.phase);
  const isHoldingBreath = useAct1LockStore((state) => state.isHoldingBreath);
  const pop = pose === 'POP_FROZEN' || (!isPreviewing && (visualMode === 'POP_CLASH' || phase === 'HITSTOP_CLASH' || phase === 'FLASH_CARDS'));

  // @ai-slot: intro-telephoto-callout (0ms 远景楼锚定 -> 380ms 拉线硬切弹出长焦放大视窗)
  const [insetOpen, setInsetOpen] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setInsetOpen(true);
      return;
    }
    if (phase !== 'WAIT_SHARD') {
      setInsetOpen(true);
      return;
    }
    setInsetOpen(false);
    const timer = window.setTimeout(() => setInsetOpen(true), 380);
    return () => window.clearTimeout(timer);
  }, [phase]);

  // @ai-slot: threejs-depth-render-loop
  useEffect(() => {
    const frameEl = frameRef.current;
    const canvas = canvasRef.current;
    if (!frameEl || !canvas) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = frameEl.clientWidth || 240;
    let height = frameEl.clientHeight || 330;
    let rtW = Math.round(width * dpr);
    let rtH = Math.round(height * dpr);

    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    renderer.setClearColor(0x000000, 0);

    let depthTexture = new THREE.DepthTexture(rtW, rtH, THREE.UnsignedShortType);
    let renderTarget = new THREE.WebGLRenderTarget(rtW, rtH, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
      depthTexture,
    });

    const rig = build404Scene(width / height);
    const postScene = new THREE.Scene();
    const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const postMat = createDepthOutlineMaterial(rtW, rtH, rig.camera.near, rig.camera.far);
    postMat.uniforms.tDiffuse.value = renderTarget.texture;
    postMat.uniforms.tDepth.value = depthTexture;

    const quadGeo = new THREE.PlaneGeometry(2, 2);
    const quad = new THREE.Mesh(quadGeo, postMat);
    postScene.add(quad);

    const resizeObserver = new ResizeObserver(() => {
      const nextW = frameEl.clientWidth;
      const nextH = frameEl.clientHeight;
      if (!nextW || !nextH || (nextW === width && nextH === height)) return;
      width = nextW;
      height = nextH;
      rtW = Math.round(width * dpr);
      rtH = Math.round(height * dpr);
      renderer.setSize(width, height, false);
      rig.camera.aspect = width / height;
      rig.camera.updateProjectionMatrix();

      renderTarget.dispose();
      depthTexture.dispose();
      depthTexture = new THREE.DepthTexture(rtW, rtH, THREE.UnsignedShortType);
      renderTarget = new THREE.WebGLRenderTarget(rtW, rtH, {
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        depthBuffer: true,
        depthTexture,
      });
      postMat.uniforms.tDiffuse.value = renderTarget.texture;
      postMat.uniforms.tDepth.value = depthTexture;
      postMat.uniforms.uResolution.value.set(rtW, rtH);
    });
    resizeObserver.observe(frameEl);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let popTimerMs = 0;
    let wasPop = false;
    let prevTime = performance.now();
    let rafId = 0;

    const renderFrame = (now: number) => {
      const dtMs = Math.min(50, now - prevTime);
      prevTime = now;

      const s = useAct1LockStore.getState();
      const activePose = s.posePreview ?? s.silhouettePose;
      const isPopNow =
        activePose === 'POP_FROZEN' ||
        (s.posePreview === null &&
          (s.visualMode === 'POP_CLASH' || s.phase === 'HITSTOP_CLASH' || s.phase === 'FLASH_CARDS'));

      if (isPopNow && !wasPop) popTimerMs = 0;
      if (isPopNow) popTimerMs += dtMs;
      wasPop = isPopNow;

      const holdRatio = s.phase === 'LOCK_HOLD' ? Math.min(1, s.holdMs / s.holdRequiredMs) : 0;
      const criticalGaze =
        activePose === 'SENSING_GAZE' && s.holdMs >= Math.min(T.LOCK_CRITICAL_MS, s.holdRequiredMs * 0.75);

      const steppedT = reducedMotion.matches ? 0 : Math.floor(now / 83.33) * 0.08333;

      let figX = 0.06;
      let figRotY = 0;
      let headRotY = 0;
      let headRotZ = 0;
      let armRotZ = 0;

      if (activePose === 'BLUR_IDLE') {
        figX = 0.06 + Math.sin(steppedT * 2.2) * 0.14;
      } else if (activePose === 'CLEAR_SWAY') {
        figRotY = Math.sin(steppedT * 1.8) * 0.06;
        armRotZ = Math.sin(steppedT * 1.8) * 0.04;
      } else if (activePose === 'SENSING_GAZE') {
        headRotY = criticalGaze ? -0.14 : -0.06;
        headRotZ = criticalGaze ? THREE.MathUtils.degToRad(T.SILHOUETTE_GAZE_DEG) : 0.05;
      } else if (activePose === 'TURN_AWAY') {
        figX = 0.34;
        figRotY = 0.85;
        headRotY = 0.45;
      } else if (isPopNow) {
        headRotY = -0.16;
        headRotZ = THREE.MathUtils.degToRad(T.SILHOUETTE_GAZE_DEG);
      }

      rig.figureGroup.position.x = figX;
      rig.figureGroup.rotation.y = figRotY;
      rig.headGroup.rotation.y = headRotY;
      rig.headGroup.rotation.z = headRotZ;
      rig.armGlassGroup.rotation.z = armRotZ;

      rig.camera.position.x = ((s.distanceM - 48.2) / 15) * 0.16;
      rig.camera.position.y = 0.15 + ((s.pitchDeg - 6.4) / 12) * 0.14;
      rig.camera.lookAt(0, 0.1, 0);

      let plateOffset = (1 - s.coherence) * s.plateOffsetMaxPx;
      let plateOpacity = s.alcoholEmf === 0.08 ? 0.72 : 0.0;

      if (s.phase === 'LOCK_HOLD') {
        plateOffset = (1 - holdRatio * holdRatio * holdRatio) * Math.max(4, (1 - s.coherence) * s.plateOffsetMaxPx);
        plateOpacity = holdRatio > 0.65 ? 0.85 : 0.0;
      } else if (isPopNow) {
        plateOffset = popTimerMs >= 33 ? T.PRINT_POP_OFFSET_PX : 0;
        plateOpacity = 0.92;
      } else if (s.alcoholEmf === 0.08 && !reducedMotion.matches) {
        plateOffset += Math.sin(steppedT * 14) * 4;
      }

      const isCriticalCut = s.phase === 'LOCK_HOLD' && holdRatio >= 0.7;
      postMat.uniforms.uPlateOffsetPx.value = plateOffset * dpr;
      postMat.uniforms.uPlateOpacity.value = plateOpacity;
      postMat.uniforms.uSliceJitterPx.value =
        activePose === 'BLUR_IDLE' && !reducedMotion.matches ? (Math.sin(steppedT * 24) > 0 ? 2.5 * dpr : 0) : 0;
      postMat.uniforms.uIsPopClash.value = isPopNow || isCriticalCut ? 1.0 : 0.0;

      renderer.setRenderTarget(renderTarget);
      renderer.clear();
      renderer.render(rig.scene, rig.camera);

      renderer.setRenderTarget(null);
      renderer.clear();
      renderer.render(postScene, postCamera);

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      resizeObserver.disconnect();
      cancelAnimationFrame(rafId);
      quadGeo.dispose();
      postMat.dispose();
      renderTarget.dispose();
      depthTexture.dispose();
      rig.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div className={`telephoto-rig${insetOpen ? ' inset-open' : ''}${isHoldingBreath ? ' rig-breath' : ''}`} aria-hidden="true">
      {/* @ai-layer: building-source-anchor (实拍大楼上真实的 404 亮灯窗定位框) */}
      <div className="building-source-anchor">
        <span className="source-anchor-tag">SRC // BLDG-03 · RM 404</span>
      </div>

      {/* @ai-layer: telephoto-leader-lines (1px 几何牵引线，交代中央放大视窗来自实拍大楼源窗) */}
      <svg className="telephoto-leaders-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
        <line className="leader-line" x1="29.5" y1="44.5" x2="42" y2="28" vectorEffect="non-scaling-stroke" />
        <line className="leader-line" x1="29.5" y1="52.5" x2="42" y2="72" vectorEffect="non-scaling-stroke" />
      </svg>

      {/* @ai-layer: telephoto-magnifier-inset (中央长焦光学放大视窗) */}
      <div
        ref={frameRef}
        className={`window-404-frame${pop ? ' pop-clash' : ''}`}
      >
        <div className="inset-top-strip">
          <span>TELEPHOTO 12.0×</span>
          <span>WIN_404</span>
        </div>
        <div className="window-404-backdrop" />
        <div className="window-halftone-screen" />
        <canvas ref={canvasRef} className="window-three-canvas" />
      </div>
    </div>
  );
}
