'use client';

import { Suspense, useEffect, useRef } from 'react';
import { Canvas, useGraph } from '@react-three/fiber';
import { Bounds, useAnimations, useGLTF } from '@react-three/drei';
import styles from './DragonScene.module.scss';

const MODEL_PATH = '/models/dragon-pet.glb';
const DRACO_PATH = '/draco/gltf/';
const ANIMATED_MODES = new Set(['enter', 'walk', 'excited']);

function DragonModel({ activeMode, prefersReducedMotion }) {
  const group = useRef(null);
  const { scene, animations } = useGLTF(MODEL_PATH, DRACO_PATH);
  const { nodes, materials } = useGraph(scene);
  const { actions } = useAnimations(animations, group);

  useEffect(() => {
    scene.traverse((object) => {
      if (object.isMesh || object.isSkinnedMesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
  }, [scene]);

  useEffect(() => {
    const primaryClip = animations[0]?.name;
    if (!primaryClip) return undefined;

    const action = actions[primaryClip];
    if (!action) return undefined;

    const shouldAnimate = !prefersReducedMotion && ANIMATED_MODES.has(activeMode);
    const playbackRate = shouldAnimate
      ? activeMode === 'excited'
        ? 1.35
        : activeMode === 'enter'
          ? 1.1
          : 1
      : 0;

    action.reset();
    action.play();
    action.setEffectiveTimeScale(playbackRate);

    return () => action.stop();
  }, [actions, activeMode, animations, prefersReducedMotion]);

  return (
    <group ref={group} position={[0, -0.9, 0]} rotation={[0.18, -0.55, 0]}>
      <group name="Scene">
        <group name="Armature" rotation={[Math.PI / 2, 0, 0]} scale={0.01}>
          <primitive object={nodes.Hips} />
        </group>
        <skinnedMesh
          castShadow
          receiveShadow
          geometry={nodes.char1.geometry}
          material={materials.Material_1}
          rotation={[Math.PI / 2, 0, 0]}
          scale={0.01}
          skeleton={nodes.char1.skeleton}
        />
      </group>
    </group>
  );
}

export default function DragonViewport({ activeMode, prefersReducedMotion }) {
  const shouldAnimate = !prefersReducedMotion && ANIMATED_MODES.has(activeMode);

  return (
    <span className={styles.dragonViewport} aria-hidden="true">
      <Canvas
        className={styles.dragonCanvas}
        camera={{ position: [0, 0.4, 5.4], fov: 28 }}
        dpr={[1, 1.5]}
        frameloop={shouldAnimate ? 'always' : 'demand'}
        gl={{ alpha: true, antialias: true }}
      >
        <ambientLight intensity={1.7} />
        <directionalLight position={[4, 6, 4]} intensity={2.1} />
        <directionalLight position={[-4, 2, -1]} intensity={0.65} />

        <Suspense fallback={null}>
          <Bounds fit clip observe margin={1.35}>
            <DragonModel
              activeMode={activeMode}
              prefersReducedMotion={prefersReducedMotion}
            />
          </Bounds>
        </Suspense>
      </Canvas>
    </span>
  );
}

useGLTF.preload(MODEL_PATH, DRACO_PATH);
