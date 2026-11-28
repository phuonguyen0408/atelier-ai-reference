import {tryOnBindings} from './ar-placement.mjs';
import {attachGemstone} from './gem-shader.mjs';

export async function createARRenderer(canvas, onAssetError) {
  const [THREE, {GLTFLoader}, {RoomEnvironment}] = await Promise.all([
    import('three'),
    import('three/addons/loaders/GLTFLoader.js'),
    import('three/addons/environments/RoomEnvironment.js'),
  ]);

  const renderer = new THREE.WebGLRenderer({canvas, alpha: true, antialias: true, preserveDrawingBuffer: true});
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .01, 40);
  camera.position.z = 8;
  const room = new RoomEnvironment();
  const environment = new THREE.PMREMGenerator(renderer);
  const map = environment.fromScene(room, .04);
  scene.environment = map.texture;
  room.dispose();
  environment.dispose();

  const key = new THREE.DirectionalLight(0xffefdc, 2);
  key.position.set(2, 2, 4);
  scene.add(key);
  const occlusionMaterial = new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: true});
  const ringOccluder = new THREE.CylinderGeometry(.425, .425, 1.5, 20).rotateX(Math.PI / 2);
  const braceletOccluder = new THREE.CylinderGeometry(.40, .42, 1.35, 20).rotateX(Math.PI / 2);
  const loader = new GLTFLoader();
  const models = new Map();
  const opticalMaterials = new Set();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const basis = new THREE.Matrix4();
  const axes = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const worldRotation = new THREE.Quaternion();
  const targetDirection = new THREE.Vector3();
  const restDirection = new THREE.Vector3();
  const jointNames = ['leftUpperArm', 'leftForearm', 'rightUpperArm', 'rightForearm','leftThigh','leftShin','rightThigh','rightShin','bodice'];
  let disposed = false;
  let width = 0;
  let height = 0;
  let quality;
  let screenWidth = 0;
  let screenHeight = 0;

  function freeMeshes(group) {
    const geometries = new Set();
    const materials = new Set();
    group.traverse(node => {
      if (!node.isMesh) return;
      geometries.add(node.geometry);
      for (const item of Array.isArray(node.material) ? node.material : [node.material]) materials.add(item);
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
  }

  function instance(model, category, index) {
    const group = new THREE.Group();
    // A skinned product has one instance and retains its loaded bone hierarchy.
    const decoration = category === 'clothing' ? model : model.clone(true);
    if (category === 'ring') {
      decoration.traverse(node => {
        if (!node.isMesh || node.material?.name !== 'Atelier zirconia') return;
        const material = attachGemstone(THREE, node);
        if (material) opticalMaterials.add(material);
      });
    }
    if (category === 'earrings' && index === 1) decoration.scale.x = -1;
    if (category === 'clothing') {
      decoration.traverse(node => { if (node.isSkinnedMesh) node.frustumCulled = false; });
      group.userData.rig = Object.fromEntries(jointNames.map(name => [name, decoration.getObjectByName(name)]));
    }
    group.add(decoration);
    const proxy = category === 'ring' ? ringOccluder : category === 'bracelet' ? braceletOccluder : null;
    if (proxy) {
      const mask = new THREE.Mesh(proxy, occlusionMaterial);
      mask.renderOrder = -1;
      group.add(mask);
    }
    group.visible = false;
    scene.add(group);
    return group;
  }

  function getModel(product) {
    if (models.has(product.id)) return models.get(product.id);
    const record = {groups: []};
    models.set(product.id, record);
    loader.loadAsync(product.model).then(asset => {
      if (disposed) {
        freeMeshes(asset.scene);
        return;
      }
      record.model = asset.scene;
      record.groups.push(instance(record.model, product.category, 0));
      if (product.category === 'earrings') record.groups.push(instance(record.model, product.category, 1));
    }).catch(() => {
      if (!disposed) onAssetError(product.name);
    });
    return record;
  }

  function align(group, match, now) {
    if (!match || match.visible === false) {
      group.visible = false;
      return false;
    }
    position.fromArray(match.position);
    if (match.basis) {
      for (let index = 0; index < axes.length; index++) axes[index].fromArray(match.basis[index]);
      rotation.setFromRotationMatrix(basis.makeBasis(...axes));
    } else {
      rotation.setFromEuler(euler.set(0, match.yaw ?? 0, match.roll ?? 0));
    }
    const elapsed = now - (group.userData.lastFrame ?? now);
    const alpha = group.visible && elapsed < 250 ? 1 - Math.exp(-elapsed / 75) : 1;
    group.position.lerp(position, alpha);
    group.quaternion.slerp(rotation, alpha);
    group.scale.setScalar(group.scale.x * (1 - alpha) + match.size * alpha);
    if (group.userData.rig && match.limbs) {
      for (const [name, bone] of Object.entries(group.userData.rig)) {
        const direction = match.limbs[name];
        if (!bone?.parent || !direction) continue;
        bone.parent.getWorldQuaternion(worldRotation).invert();
        targetDirection.fromArray(direction).applyQuaternion(worldRotation).normalize();
        if (/Thigh|Shin/.test(name)) restDirection.set(0,-1,0);
        else if (name === 'bodice') restDirection.set(0,1,0);
        else restDirection.set(name.startsWith('left') ? -1 : 1, 0, 0);
        rotation.setFromUnitVectors(restDirection, targetDirection);
        bone.quaternion.slerp(rotation, alpha);
      }
    }
    group.userData.lastFrame = now;
    group.visible = true;
    return true;
  }

  return {
    render(products, tracking, videoWidth, videoHeight, now, settings = {}) {
      if (width !== videoWidth || height !== videoHeight || settings.quality !== quality) {
        quality = settings.quality;
        width = videoWidth;
        height = videoHeight;
        const resolution = Math.min(1, ({low:640,medium:960,high:1280,ultra:1920}[quality] ?? 1280) / Math.max(width, height));
        screenWidth = Math.round(width * resolution);
        screenHeight = Math.round(height * resolution);
        renderer.setSize(screenWidth, screenHeight, false);
        camera.left = -width / height;
        camera.right = width / height;
        camera.updateProjectionMatrix();
      }
      const shown = [];
      const selected = new Map(products.filter(product => product.model).map(product => [product.id, product]));
      for (const [id, record] of models) {
        if (selected.has(id)) continue;
        for (const group of record.groups) group.visible = false;
      }
      for (const product of selected.values()) {
        const matches = tryOnBindings(product.category, tracking, width / height, product.vtonCategory);
        for (const match of matches) match.size *= settings.scales?.[product.id] ?? 1;
        const groups = getModel(product).groups;
        const visible = groups.map((group, index) => align(group, matches[index], now));
        if (visible.some(Boolean)) shown.push(product.id);
      }
      renderer.render(scene, camera);
      return shown;
    },

    dispose() {
      disposed = true;
      for (const {model, groups} of models.values()) {
        if (model) freeMeshes(model);
        for (const group of groups) scene.remove(group);
      }
      models.clear();
      for (const material of opticalMaterials) material.dispose();
      ringOccluder.dispose();
      braceletOccluder.dispose();
      occlusionMaterial.dispose();
      map.dispose();
      renderer.dispose();
    },
  };
}
