import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { AnimationMixer, Box3, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createFrog } from '../src/game/frog-model.mjs';
import { frogPoses, catalog } from '../src/game/world.mjs';
import { frogRadius, FROG_SCALE } from '../src/game/navigation.mjs';

test('shipped frog skin, clothes and collision hulls follow the playable rig', async () => {
  const bytes = await readFile(new URL('../public/game/frog.glb', import.meta.url));
  const asset = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  );
  assert.deepEqual(asset.animations.map((a) => a.name).sort(), [...frogPoses].sort());
  const { model, colliders, clothes } = createFrog(asset.scene);
  const body = model.getObjectByName('Frog');
  const identity = model.getObjectByName('PondFrogRig').userData;
  assert.equal(identity.characterName, 'Eddy');
  assert.equal(identity.pronouns, 'he/him');
  assert.ok(model.getObjectByName('Sprig').isBone);
  const wardrobe = catalog
    .filter((item) => item.wearable)
    .map((item) => item.id)
    .sort();
  assert.deepEqual(clothes.map((o) => o.userData.wearable).sort(), wardrobe);
  assert.ok([...colliders, ...clothes].every((o) => !o.visible));
  const hulls = colliders.filter((o) => !o.userData.wearable);
  assert.ok(hulls.every((o) => o.parent.isBone));
  model.updateMatrixWorld(true);
  const skin = body.children;
  const bones = skin[0].skeleton.bones;
  const point = new Vector3();
  let radius = 0;
  const movingBones = new Set();
  for (const mesh of skin) {
    assert.ok(mesh.isSkinnedMesh);
    const { skinWeight, skinIndex } = mesh.geometry.attributes;
    for (let i = 0; i < skinWeight.count; i++) {
      mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
      radius = Math.max(radius, Math.hypot(point.x, point.z) * FROG_SCALE);
      assert.ok(
        Math.abs(
          skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i) - 1,
        ) < 0.001,
      );
      if (skinWeight.getY(i) > 0.001) {
        movingBones.add(bones[skinIndex.getX(i)].name);
        movingBones.add(bones[skinIndex.getY(i)].name);
      }
    }
  }
  assert.ok(frogRadius >= radius && frogRadius - radius < 0.015);
  for (const side of ['L', 'R']) {
    for (const limb of ['Front', 'Hind']) {
      for (const segment of ['Upper', 'Lower', 'Foot']) {
        const name = limb + segment + side; // Three strips Blender's dot in bone names.
        assert.ok(movingBones.has(name), name + ' lacks blended skin weights');
        assert.ok(
          hulls.some((o) => o.parent.name === name),
          name + ' lacks a posed collider',
        );
      }
    }
  }
  const mixer = new AnimationMixer(model);
  for (const clip of asset.animations) {
    const action = mixer.clipAction(clip).play();
    for (const fraction of [0, 0.25, 0.5, 0.75, 0.98]) {
      mixer.setTime(clip.duration * fraction);
      model.updateMatrixWorld(true);
      const bounds = new Box3().setFromObject(body, true);
      const proxy = new Box3();
      for (const hull of hulls) proxy.union(new Box3().setFromObject(hull, true));
      assert.ok(
        bounds.min.distanceTo(proxy.min) < 0.035 && bounds.max.distanceTo(proxy.max) < 0.035,
        clip.name + ' hull detached',
      );
      assert.ok(bounds.min.y > -0.015, clip.name + ' penetrates the floor');
      for (const garment of clothes) {
        const actual = new Box3().setFromObject(garment, true);
        const fitted = new Box3();
        for (const hull of colliders.filter(
          (o) => o.userData.wearable === garment.userData.wearable,
        )) {
          fitted.union(new Box3().setFromObject(hull, true));
        }
        assert.ok(
          actual.min.distanceTo(fitted.min) < 0.05 && actual.max.distanceTo(fitted.max) < 0.05,
          garment.name + ' hull detached',
        );
      }
    }
    action.stop();
  }
});
