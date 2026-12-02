'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { DoubleSide, SphereGeometry, PlaneGeometry, SRGBColorSpace } from 'three';
import surfaces from '../scene-surfaces.json';
import { advanceMoment, createMoment, visibleSeconds, bookPose } from '../ambient.mjs';

export function PeachQuilt() {
  const source = useTexture('/game/peach-quilt.webp');
  const texture = useMemo(() => {
    const map = source.clone();
    map.colorSpace = SRGBColorSpace;
    map.needsUpdate = true;
    return map;
  }, [source]);
  useEffect(() => () => texture.dispose(), [texture]);
  const cloth = useMemo(() => {
    const geo = new PlaneGeometry(1, 1, 32, 24);
    const positions = geo.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const u = geo.attributes.uv.getX(i) * 2 - 1;
      const v = 1 - geo.attributes.uv.getY(i) * 2;
      const edge = Math.max(0, (Math.abs(u) - 0.83) / 0.17, (v - 0.84) / 0.16);
      const fold = Math.cos(v * 14 + u * 3) * 0.012;
      positions.setXYZ(i, u * 1.06, 0.014 + fold - edge * edge * 0.2, v * 0.82);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);
  useEffect(() => () => cloth.dispose(), [cloth]);
  return (
    <mesh
      position={[-3.35, surfaces.topSurfaces.upgradeQuilt, -0.14]}
      geometry={cloth}
      receiveShadow
    >
      <meshStandardMaterial map={texture} roughness={1} side={DoubleSide} />
    </mesh>
  );
}

export function ShelfBook({ scene, reduced, audio, signals }) {
  const timer = useRef(createMoment());
  const book = useMemo(() => {
    const mesh = scene.getObjectByName('ShelfStorybook');
    return mesh && { mesh, position: mesh.position.clone(), rotation: mesh.rotation.clone() };
  }, [scene]);
  useEffect(
    () => () => {
      if (book) {
        book.mesh.position.copy(book.position);
        book.mesh.rotation.copy(book.rotation);
      }
    },
    [book],
  );
  useFrame((_, dt) => {
    if (!book) return;
    const moment = advanceMoment(
      timer.current,
      'book',
      'shelf',
      visibleSeconds(dt),
      signals.current.book,
    );
    if (moment.started) audio.current?.play('book', 0.72);
    if (moment.ended) audio.current?.play('shelve', 0.67);
    if (moment.age === null && !moment.ended) return;
    const { up, forward, turn } = bookPose(moment.progress);
    book.mesh.position.copy(book.position);
    book.mesh.rotation.copy(book.rotation);
    if (!reduced && !moment.ended) {
      book.mesh.position.set(book.position.x, book.position.y + up, book.position.z + forward);
      book.mesh.rotateY(turn);
    }
  });
  return null;
}

export function HearthFire({ reduced, audio, signals }) {
  const flame = useRef(null),
    embers = useRef(null),
    timer = useRef(createMoment());
  const tongue = useMemo(() => {
    const geometry = new SphereGeometry(1, 14, 12);
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const y = positions.getY(i),
        tip = (1 + y) / 2;
      const width = 1.4 - tip * 1.18;
      positions.setXYZ(
        i,
        positions.getX(i) * width + tip ** 3 * 0.36,
        y + tip ** 3 * 0.35,
        positions.getZ(i) * width,
      );
    }
    geometry.computeVertexNormals();
    return geometry;
  }, []);
  useEffect(() => () => tongue.dispose(), [tongue]);
  useFrame(({ clock }, dt) => {
    const moment = advanceMoment(
      timer.current,
      'fire',
      'lit',
      visibleSeconds(dt),
      signals.current.fire,
    );
    if (moment.started) audio.current?.play('ember', 0.7, 0.91 + Math.random() * 0.16);
    const p = moment.progress;
    embers.current.visible = moment.age !== null && !reduced;
    if (embers.current.visible)
      embers.current.children.forEach((spark, i) => {
        const drift = p * (0.12 + i * 0.025);
        spark.position.set(
          (i - 1) * 0.12 + drift * Math.sin(p * 7 + i),
          0.44 + p * (0.42 + i * 0.12),
          0.02 + p * 0.06,
        );
        spark.scale.setScalar(0.026 * Math.sin(Math.PI * p));
      });

    if (flame.current && !reduced) {
      const t = clock.elapsedTime;
      flame.current.scale.y = 1 + Math.sin(t * 6.8) * 0.075 + Math.sin(t * 11) * 0.035;
      flame.current.rotation.z = Math.sin(t * 4.3) * 0.045;
    }
  });
  return (
    <group position={[0, 0.21, -2.43]}>
      <pointLight color="#ffae57" intensity={2} distance={2.7} decay={2} />
      <group ref={embers} visible={false}>
        {[0, 1, 2].map((i) => (
          <mesh key={i}>
            <octahedronGeometry args={[1]} />
            <meshBasicMaterial color="#ffd87d" />
          </mesh>
        ))}
      </group>
      <group ref={flame}>
        {[-1, 0, 1].map((i) => (
          <group key={i} position={[i * 0.19, 0.018, 0.01]} rotation={[0, 0, -i * 0.15]}>
            <mesh
              geometry={tongue}
              position={[0, 0.18, 0]}
              scale={[0.145, 0.24 + (1 - Math.abs(i)) * 0.09, 0.08]}
            >
              <meshBasicMaterial color="#ff9c49" />
            </mesh>
            <mesh geometry={tongue} position={[0, 0.13, 0.055]} scale={[0.08, 0.16, 0.055]}>
              <meshBasicMaterial color="#ffdf83" />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
