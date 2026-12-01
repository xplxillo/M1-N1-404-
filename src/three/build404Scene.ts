// @ai-module: three-404-scene
// @ai-desc: Three.js 404 窗框、刀刻侧脸轮廓、风衣翻领与六棱高脚杯 3D 建模
import * as THREE from 'three';

export interface Scene404Rig {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  figureGroup: THREE.Group;
  headGroup: THREE.Group;
  armGlassGroup: THREE.Group;
  mullionGroup: THREE.Group;
  dispose: () => void;
}

export function build404Scene(aspect: number): Scene404Rig {
  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(34, aspect, 0.5, 20);
  camera.position.set(0, 0.15, 4.2);
  camera.lookAt(0, 0.1, 0);

  const silhouetteMat = new THREE.MeshBasicMaterial({ color: 0x06070b });
  const mullionMat = new THREE.MeshBasicMaterial({ color: 0x090b0f });

  const disposables: Array<{ dispose: () => void }> = [silhouetteMat, mullionMat];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // @ai-slot: 3d-figure-model
  const figureGroup = new THREE.Group();
  figureGroup.position.set(0.06, -0.95, 0);

  // 1. 风衣下摆与躯干（硬切七边形棱柱）
  const coatGeo = track(new THREE.CylinderGeometry(0.24, 0.44, 1.35, 7, 1));
  const coatMesh = new THREE.Mesh(coatGeo, silhouetteMat);
  coatMesh.position.set(0, 0.68, 0);
  coatMesh.scale.set(1.06, 1, 0.56);
  figureGroup.add(coatMesh);

  // 2. 刀刻宽肩与硬挺翻领
  const shoulderGeo = track(new THREE.BoxGeometry(0.68, 0.24, 0.26));
  const shoulderMesh = new THREE.Mesh(shoulderGeo, silhouetteMat);
  shoulderMesh.position.set(0, 1.28, 0);
  figureGroup.add(shoulderMesh);

  const collarShape = new THREE.Shape();
  collarShape.moveTo(-0.22, 0);
  collarShape.lineTo(-0.31, 0.24);
  collarShape.lineTo(-0.08, 0.16);
  collarShape.lineTo(0, 0.04);
  collarShape.lineTo(0.08, 0.16);
  collarShape.lineTo(0.31, 0.24);
  collarShape.lineTo(0.22, 0);
  collarShape.closePath();

  const collarGeo = track(
    new THREE.ExtrudeGeometry(collarShape, { depth: 0.14, bevelEnabled: false })
  );
  collarGeo.center();
  const collarMesh = new THREE.Mesh(collarGeo, silhouetteMat);
  collarMesh.position.set(0, 1.44, 0.02);
  figureGroup.add(collarMesh);

  // 3. 颈部 + 刀削侧脸轮廓（ExtrudeGeometry 硬边剪影，辨识度远高于球体）
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.5, 0.02);

  const neckGeo = track(new THREE.CylinderGeometry(0.065, 0.08, 0.14, 6));
  const neckMesh = new THREE.Mesh(neckGeo, silhouetteMat);
  neckMesh.position.set(0.01, 0.04, 0);
  headGroup.add(neckMesh);

  const profileShape = new THREE.Shape();
  profileShape.moveTo(-0.11, -0.02); // 下颌线
  profileShape.lineTo(-0.16, 0.06); // 下巴尖
  profileShape.lineTo(-0.14, 0.11); // 唇部
  profileShape.lineTo(-0.19, 0.15); // 鼻尖
  profileShape.lineTo(-0.13, 0.21); // 眉骨
  profileShape.lineTo(-0.14, 0.28); // 额头
  profileShape.lineTo(-0.03, 0.34); // 头顶
  profileShape.lineTo(0.11, 0.31);  // 后脑
  profileShape.lineTo(0.18, 0.21);  // 锋利发梢
  profileShape.lineTo(0.12, 0.12);
  profileShape.lineTo(0.08, 0.0);
  profileShape.closePath();

  const headGeo = track(
    new THREE.ExtrudeGeometry(profileShape, { depth: 0.18, bevelEnabled: false })
  );
  headGeo.center();
  const headMesh = new THREE.Mesh(headGeo, silhouetteMat);
  headMesh.position.set(-0.01, 0.21, 0);
  headGroup.add(headMesh);

  figureGroup.add(headGroup);

  // 4. 举杯手臂与六棱高脚杯组（置于更靠前 Z 层以在 Depth Shader 产生清晰层间描边）
  const armGlassGroup = new THREE.Group();
  armGlassGroup.position.set(-0.24, 1.24, 0.2);

  const upperArmGeo = track(new THREE.BoxGeometry(0.12, 0.34, 0.12));
  const upperArm = new THREE.Mesh(upperArmGeo, silhouetteMat);
  upperArm.position.set(-0.1, -0.1, 0.05);
  upperArm.rotation.z = -0.62;
  armGlassGroup.add(upperArm);

  const foreArmGeo = track(new THREE.BoxGeometry(0.095, 0.32, 0.095));
  const foreArm = new THREE.Mesh(foreArmGeo, silhouetteMat);
  foreArm.position.set(-0.24, 0.03, 0.14);
  foreArm.rotation.z = 0.52;
  armGlassGroup.add(foreArm);

  // 六棱车削高脚杯（LatheGeometry 6 边硬切轮廓）
  const glassPoints = [
    new THREE.Vector2(0.085, 0.0),
    new THREE.Vector2(0.085, 0.018),
    new THREE.Vector2(0.014, 0.028),
    new THREE.Vector2(0.014, 0.16),
    new THREE.Vector2(0.115, 0.26),
    new THREE.Vector2(0.105, 0.34),
    new THREE.Vector2(0.085, 0.34),
  ];
  const glassGeo = track(new THREE.LatheGeometry(glassPoints, 6));
  const glassMesh = new THREE.Mesh(glassGeo, silhouetteMat);
  glassMesh.position.set(-0.34, 0.15, 0.18);
  armGlassGroup.add(glassMesh);

  figureGroup.add(armGlassGroup);
  scene.add(figureGroup);

  // @ai-slot: 3d-window-mullions
  const mullionGroup = new THREE.Group();
  mullionGroup.position.set(0, 0, 0.64);

  const vBarGeo = track(new THREE.BoxGeometry(0.042, 2.6, 0.06));
  const vBar = new THREE.Mesh(vBarGeo, mullionMat);
  mullionGroup.add(vBar);

  const hBarGeo = track(new THREE.BoxGeometry(2.0, 0.042, 0.06));
  const hBar = new THREE.Mesh(hBarGeo, mullionMat);
  hBar.position.set(0, -0.48, 0);
  mullionGroup.add(hBar);

  scene.add(mullionGroup);

  return {
    scene,
    camera,
    figureGroup,
    headGroup,
    armGlassGroup,
    mullionGroup,
    dispose: () => {
      for (const item of disposables) item.dispose();
    },
  };
}
