// @ai-module: depth-outline-shader
// @ai-desc: 基于 DepthTexture 的 Roberts-Cross 深度梯度硬边描边 + GLSL 三色套印错位 Shader
import * as THREE from 'three';

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  #include <packing>

  uniform sampler2D tDiffuse;
  uniform sampler2D tDepth;
  uniform vec2 uResolution;
  uniform float uCameraNear;
  uniform float uCameraFar;
  uniform float uPlateOffsetPx;
  uniform float uPlateOpacity;
  uniform float uSliceJitterPx;
  uniform vec3 uOutlineColor;
  uniform float uIsPopClash;

  varying vec2 vUv;

  float readViewZ(vec2 uv) {
    float fragCoordZ = texture2D(tDepth, clamp(uv, 0.0, 1.0)).x;
    return perspectiveDepthToViewZ(fragCoordZ, uCameraNear, uCameraFar);
  }

  // Roberts-Cross 深度梯度提取硬边描边（零模糊）
  float extractDepthEdge(vec2 uv, vec2 texel) {
    float z0 = readViewZ(uv + vec2(-texel.x, -texel.y));
    float z1 = readViewZ(uv + vec2( texel.x, -texel.y));
    float z2 = readViewZ(uv + vec2(-texel.x,  texel.y));
    float z3 = readViewZ(uv + vec2( texel.x,  texel.y));

    float d1 = abs(z0 - z3);
    float d2 = abs(z1 - z2);
    float grad = max(d1, d2);
    return step(0.14, grad);
  }

  void main() {
    vec2 texel = 1.0 / uResolution;

    // 失焦态轻微水平扫描错帧
    vec2 mainUv = vUv;
    if (uSliceJitterPx > 0.0) {
      float band = step(0.5, fract(vUv.y * 9.0));
      mainUv.x += (band * 2.0 - 1.0) * uSliceJitterPx * texel.x;
    }

    vec4 base = texture2D(tDiffuse, mainUv);
    float edge = extractDepthEdge(mainUv, texel);

    // GLSL 三色套印错位采样（洋红 #FF2A85 与荧光黄 #FFE600）
    vec2 magOffset = vec2(-uPlateOffsetPx, -uPlateOffsetPx * 0.35) * texel;
    vec2 yelOffset = vec2( uPlateOffsetPx,  uPlateOffsetPx * 0.28) * texel;

    float magMask = max(texture2D(tDiffuse, vUv - magOffset).a, extractDepthEdge(vUv - magOffset, texel));
    float yelMask = max(texture2D(tDiffuse, vUv - yelOffset).a, extractDepthEdge(vUv - yelOffset, texel));

    vec3 outCol = vec3(0.0);
    float outAlpha = 0.0;

    // 先铺洋红与荧光黄套印底版
    if (magMask > 0.5) {
      outCol = vec3(1.0, 0.165, 0.522); // #FF2A85
      outAlpha = max(outAlpha, uPlateOpacity);
    }
    if (yelMask > 0.5) {
      outCol = mix(outCol, vec3(1.0, 0.902, 0.0), 0.92); // #FFE600
      outAlpha = max(outAlpha, uPlateOpacity);
    }

    // 覆盖 3D 剪影本体（常态纯黑 #000000；POP_CLASH 切为纯平品红 #FF2E88 拼贴，零渐变零描边）
    if (base.a > 0.5) {
      outCol = uIsPopClash > 0.5 ? vec3(1.0, 0.180, 0.533) : vec3(0.0);
      outAlpha = 1.0;
    }

    // 仅在单色观测态叠加基于深度的 1px 硬边描边；荧光拼贴态严禁描边
    if (edge > 0.5 && uIsPopClash < 0.5) {
      outCol = uOutlineColor;
      outAlpha = 1.0;
    }

    if (outAlpha < 0.01) discard;
    gl_FragColor = vec4(outCol, outAlpha);
  }
`;

export function createDepthOutlineMaterial(width: number, height: number, near: number, far: number) {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    uniforms: {
      tDiffuse: { value: null },
      tDepth: { value: null },
      uResolution: { value: new THREE.Vector2(width, height) },
      uCameraNear: { value: near },
      uCameraFar: { value: far },
      uPlateOffsetPx: { value: 18.0 },
      uPlateOpacity: { value: 0.38 },
      uSliceJitterPx: { value: 0.0 },
      uOutlineColor: { value: new THREE.Color('#E6EEF5') },
      uIsPopClash: { value: 0.0 },
    },
  });
}
