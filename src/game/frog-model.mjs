import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';

export const frogAsset = '/game/frog.glb';

// GLTFLoader groups material primitives underneath the node carrying the Blender extras.
export function createFrog(source) {
  const model = clone(source);
  const colliders = [],
    clothes = [];
  model.traverse((node) => {
    if (node.userData.frogCollider) {
      node.visible = false;
      colliders.push(node);
    } else if (node.userData.wearable) {
      node.visible = false;
      clothes.push(node);
    }
    if (node.isMesh) node.castShadow = true;
  });
  return { model, colliders, clothes };
}
