'use client';

import { Suspense, useEffect, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import { createFrog, frogAsset } from '../../../../game/frog-model.mjs';
import styles from './FrogScene.module.scss';

const clipFor = {
  enter: 'walk',
  walk: 'walk',
  excited: 'walk',
  sniff: 'nuzzle',
  sit: 'sleep',
  idle: 'idle',
};

function FrogModel({ activeMode, prefersReducedMotion }) {
  const asset = useGLTF(frogAsset);
  const { model } = useMemo(() => createFrog(asset.scene), [asset]);
  const { actions } = useAnimations(asset.animations, model);
  useEffect(() => {
    const action = actions[clipFor[activeMode] || 'idle'];
    action.reset().fadeIn(0.1).play();
    action.setEffectiveTimeScale(prefersReducedMotion ? 0 : 1);
    return () => {
      action.fadeOut(0.1);
    };
  }, [actions, activeMode, prefersReducedMotion]);
  return <primitive object={model} position={[0, -0.74, 0]} rotation={[0, 0.5, 0]} />;
}

export default function FrogViewport(props) {
  return (
    <span className={styles.frogViewport} aria-hidden="true">
      <Canvas
        className={styles.frogCanvas}
        camera={{ position: [0, 0.94, 4.25], fov: 29 }}
        dpr={[1, 1.5]}
        frameloop={props.prefersReducedMotion ? 'demand' : 'always'}
        gl={{ alpha: true, antialias: true }}
      >
        <ambientLight intensity={1.25} />
        <directionalLight position={[3, 5, 4]} intensity={1.85} />
        <Suspense fallback={null}>
          <FrogModel {...props} />
        </Suspense>
      </Canvas>
    </span>
  );
}

useGLTF.preload(frogAsset);
