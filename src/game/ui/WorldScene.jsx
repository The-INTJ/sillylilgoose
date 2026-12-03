'use client';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, useGLTF } from '@react-three/drei';
import { AnimationMixer, LoopOnce, Vector3 } from 'three';
import { createFrog, frogAsset } from '../frog-model.mjs';
import { touchOutline } from './frog-outline';
import {
  Flower2,
  Plus,
  Check,
  Circle,
  Hammer,
  Mail,
  DoorOpen,
  Sprout,
  Waves,
  Wheat,
  Moon,
  Flame,
  Footprints,
} from 'lucide-react';
import { FROG_SCALE, jumpDuration, sampleJump, supportHeight } from '../navigation.mjs';
import { PeachQuilt, HearthFire, ShelfBook } from './CottageDecor';
import RegionScene from './RegionScene';
import { regionFor, regions, regionOpen } from '../regions.mjs';
import Furnishings from './Furnishings';
import { roomForArea, roomLayout } from '../house.mjs';
import { advanceMoment, createMoment, visibleSeconds } from '../ambient.mjs';
import FrogHandle from './FrogHandle';
import { spots, labels, isRipe, near, displayed, outfit } from '../world.mjs';

import pondGates from '../pond-gates.json';

// Keep these signs over their props while the wider frog stops at a clear approach.
const propPins = {
  mail: [4, 1.22, 1.96],
  bench: [3.25, 1.52, -2.15],
  garden: [-2.4, 1.12, -2],
  reeds: [1.45, 1.35, 2.45],
  water: [2.3, 1.32, -0.56],
};
const icons = {
  upstairs: Footprints,
  garden: Sprout,
  bench: Hammer,
  mail: Mail,
  door: DoorOpen,
  reeds: Wheat,
  water: Waves,
  quilt: Moon,
  hearth: Flame,
};
function Orb({ p, scale, color }) {
  return (
    <mesh position={p} scale={scale}>
      <sphereGeometry args={[1, 14, 10]} />
      <meshStandardMaterial color={color} roughness={0.9} />
    </mesh>
  );
}
function Frog({ id, x, z, invited, reduced, onGreet, audio, signals, color = '#83c28d' }) {
  const body = useRef(null),
    age = useRef(0),
    claimed = useRef(false),
    retryAfter = useRef(0);
  const idle = useRef(createMoment()),
    eyes = useRef(null),
    throat = useRef(null);
  const [arriving] = useState(invited);
  const [speaking, setSpeaking] = useState(false);
  const [finished, setFinished] = useState(false);
  useFrame((_, dt) => {
    if (!arriving || finished) {
      const moment = advanceMoment(
        idle.current,
        'frog',
        'rest',
        visibleSeconds(dt),
        signals.current.frog,
      );
      if (moment.started)
        audio.current?.play(
          moment.variant === 0 ? 'croak' : 'bubble',
          0.64,
          id === 'lily' ? 1 : 1.16,
        );
      const wave = moment.age === null ? 0 : Math.sin(Math.PI * moment.progress) ** 2;
      const pulse = wave * (0.5 + 0.5 * Math.cos(moment.progress * Math.PI * 6));
      if (!reduced) {
        body.current.position.y = 0.32 + (moment.variant === 1 ? 0.17 * pulse : 0);
        throat.current.scale.setScalar(1 + (moment.variant === 0 ? 1.05 : 0.36) * pulse);
        eyes.current.scale.y = 1 - 0.68 * pulse;
      }
      return;
    }
    age.current += Math.min(dt, 0.12);
    const t = reduced ? 1 : Math.min(1, age.current / 0.68);
    body.current.position.set(
      x - 0.78 * (1 - t),
      0.32 + 0.65 * 4 * t * (1 - t),
      z + 0.53 * (1 - t),
    );
    const squash = reduced ? 0 : Math.max(0, 1 - Math.abs(age.current - 0.73) / 0.1);
    body.current.scale.set(1 + squash * 0.12, 1 - squash * 0.18, 1 + squash * 0.12);
    if (t === 1 && !claimed.current && invited && age.current >= retryAfter.current) {
      claimed.current = true;
      if (!speaking) audio.current?.play('croak', 0.8, id === 'lily' ? 1 : 1.16);
      setSpeaking(true);
      onGreet(id).then((ok) => {
        if (!ok) {
          claimed.current = false;
          retryAfter.current = age.current + 3;
        }
      });
    }
    if (age.current > 4.4 && !invited) {
      setSpeaking(false);
      setFinished(true);
    }
  });
  return (
    <group ref={body} position={[x, 0.32, z]}>
      {speaking && (
        <Html center position={[0, 0.85, 0]} zIndexRange={[5, 4]} style={{ pointerEvents: 'none' }}>
          <span className="frogHello" role="status">
            {id === 'lily' ? 'ribbit! you saved me a seat!' : 'room for one more ribbit?'}
          </span>
        </Html>
      )}
      <Orb p={[0, 0.13, 0]} scale={[0.3, 0.22, 0.24]} color={color} />
      <group ref={throat} position={[0, 0.115, 0.18]}>
        <Orb p={[0, 0, 0]} scale={[0.12, 0.086, 0.08]} color="#e5dbac" />
      </group>
      <group ref={eyes} position={[0, 0.23, 0]}>
        {[-1, 1].map((sign) => (
          <group key={sign}>
            <Orb p={[0.19 * sign, 0.04, 0.08]} scale={[0.113, 0.133, 0.1]} color={color} />
            <Orb p={[0.19 * sign, 0.07, 0.17]} scale={[0.044, 0.052, 0.026]} color="#503a48" />
          </group>
        ))}
      </group>
      {[-1, 1].map((sign) => (
        <Orb key={sign} p={[sign * 0.27, 0.035, 0.11]} scale={[0.15, 0.07, 0.14]} color={color} />
      ))}
    </group>
  );
}
function Flower({ x, z, color }) {
  return (
    <group position={[x, 0.23, z]}>
      {Array.from({ length: 5 }, (_, i) => (
        <Orb
          key={i}
          p={[0.12 * Math.cos(i * 1.257), 0, 0.12 * Math.sin(i * 1.257)]}
          scale={[0.12, 0.075, 0.12]}
          color={color}
        />
      ))}
      <Orb p={[0, 0.05, 0]} scale={[0.075, 0.06, 0.075]} color="#ffda83" />
    </group>
  );
}
function Scenery({ area, world, now, reduced, onGreet, audio, signals }) {
  const room = roomForArea(area);
  const { scene } = useGLTF('/game/' + area + (area === 'pond' ? '.glb?v=4' : '.glb?v=5'));
  useEffect(() => {
    scene.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
  }, [scene]);
  return (
    <>
      <primitive object={scene} />
      {room && (
        <Suspense fallback={null}>
          <Furnishings room={room} world={world} />
        </Suspense>
      )}
      {area === 'pond' && (
        <>
          {world.crop !== 'empty' &&
            [-2.95, -2.4, -1.85].map((x) => (
              <group key={x} position={[x, 0.31, -2]}>
                <Orb p={[-0.07, 0.12, 0]} scale={[0.16, 0.16, 0.08]} color="#589b74" />
                <Orb p={[0.08, 0.14, 0]} scale={[0.13, 0.2, 0.08]} color="#84cb91" />
                {isRipe(world, now) && (
                  <group position={[0, 0.27, 0]}>
                    <Flower x={0} z={0} color="#eab7ef" />
                  </group>
                )}
              </group>
            ))}
          {world.bedsPlaced > 0 && (
            <>
              <Orb p={[2.3, 0.24, -0.56]} scale={[0.55, 0.11, 0.43]} color="#b0ce7f" />
              <Frog
                id="lily"
                x={2.3}
                z={-0.56}
                invited={world.area === 'pond' && world.frogInvites?.includes('lily')}
                {...{ reduced, onGreet, audio, signals }}
              />
            </>
          )}
          {displayed(world, 'frog') && (
            <>
              <Orb p={[3.14, 0.23, -1.36]} scale={[0.47, 0.09, 0.38]} color="#98c087" />
              <Frog
                id="lavender"
                x={3.14}
                z={-1.36}
                color="#bd9fda"
                invited={world.area === 'pond' && world.frogInvites?.includes('lavender')}
                {...{ reduced, onGreet, audio, signals }}
              />
            </>
          )}
          {displayed(world, 'blossoms') &&
            [1.1, 1.5, 1.85].map((x) => <Flower key={x} x={x} z={-1.24} color="#ffad9b" />)}
        </>
      )}
      {area === 'cottage' && (
        <>
          <group position={[4, 0.59, 1.96]} rotation={[-0.16, 0, 0.04]}>
            <mesh>
              <boxGeometry args={[0.62, 0.4, 0.12]} />
              <meshStandardMaterial color="#fff1d4" />
            </mesh>
            <Orb p={[0, 0, 0.085]} scale={[0.077, 0.077, 0.025]} color="#be6a78" />
            <mesh position={[0, -0.3, -0.05]}>
              <boxGeometry args={[0.1, 0.61, 0.12]} />
              <meshStandardMaterial color="#b78068" />
            </mesh>
          </group>
          {displayed(world, 'quilt') && <PeachQuilt />}
          <ShelfBook scene={scene} {...{ reduced, audio, signals }} />
          {world.hearthLit !== false && <HearthFire {...{ reduced, audio, signals }} />}
        </>
      )}
    </>
  );
}

function PlacementPins({ area, world, studio, select }) {
  const room = roomForArea(area);
  if (!room) return null;
  const layout = roomLayout(world, room);
  return room.spots
    .filter((s) => s.kind === studio.section)
    .map((s) => {
      const [x, y, z] = s.position;
      const occupied = Boolean(layout.pieces[s.id]);
      const chosen = studio.spot === s.id;
      const Icon = chosen ? Check : occupied ? Circle : Plus;
      return (
        <Html
          key={s.id}
          position={[x, y + (occupied ? 0.52 : 0.12), z + 0.03]}
          center
          zIndexRange={[4, 3]}
        >
          <button
            className="housePin"
            aria-label={'select ' + s.name}
            title={s.name}
            aria-pressed={chosen}
            onClick={() => select(s.id)}
          >
            <Icon size={14} />
          </button>
        </Html>
      );
    });
}

function GameStage({
  audio,
  world,
  driver,
  onWalk,
  onSpot,
  studio,
  onStudioSpot,
  selected,
  now,
  reduced,
  steer,
  jump,
  onGreet,
}) {
  const asset = useGLTF(frogAsset);
  const { model, colliders, clothes, mixer, actions } = useMemo(() => {
    const frog = createFrog(asset.scene);
    const mixer = new AnimationMixer(frog.model);
    const actions = Object.fromEntries(asset.animations.map((a) => [a.name, mixer.clipAction(a)]));
    return { ...frog, mixer, actions };
  }, [asset]);
  const signals = useRef({ player: 0, frog: 0, fire: 0, book: 0 });
  const playerIdle = useRef(createMoment());
  const padContact = useRef(0);
  const throat = useMemo(() => model.getObjectByName('Throat'), [model]);
  const throatPulse = useRef(1);
  const pathRef = useRef(null);
  const { camera, size, gl } = useThree();
  const studioActive = Boolean(studio);
  const handle = useRef(null),
    actor = useRef(null),
    motion = useRef(null),
    currentClip = useRef(''),
    lastSeq = useRef(world.revision);
  const [area, setArea] = useState(world.area);
  const [replayScenery, setReplayScenery] = useState(null);
  const equipped = outfit(replayScenery || world);
  const emberSkin = regionOpen(world, 'hollow') && world.regionStyles?.skin === 'ember';
  useEffect(() => {
    if (!emberSkin) return;
    const colors = { Spearmint: '#e49967', Watercress: '#c5795e', Rose: '#efb38b' };
    const replacements = new Map();
    const meshes = [];
    model.traverse((node) => {
      const source = node.material;
      if (!source || !Object.hasOwn(colors, source.name)) return;
      if (!replacements.has(source)) {
        const material = source.clone();
        material.color.set(colors[source.name]);
        replacements.set(source, material);
      }
      meshes.push([node, source]);
      node.material = replacements.get(source);
    });
    return () => {
      for (const [node, original] of meshes) node.material = original;
      for (const material of replacements.values()) material.dispose();
    };
  }, [model, emberSkin]);
  const worn = useMemo(() => [equipped.head, equipped.neck], [equipped.head, equipped.neck]);
  useEffect(() => {
    for (const garment of clothes) garment.visible = worn.includes(garment.userData.wearable);
  }, [clothes, worn]);
  const motionState = () => ({
    x: world.pos[0],
    z: world.pos[1],
    area: world.area,
    pose: world.pose,
    queue: [],
    trail: [],
    pause: 0,
    face: 0.25,
  });
  if (!motion.current) motion.current = motionState();
  useEffect(() => {
    const m = motion.current;
    const incoming = world.events.filter(
      (e) => e.seq > lastSeq.current && (!e.source || e.source !== driver.current.source),
    );
    if (incoming.length) {
      if (incoming[0].seq > lastSeq.current + 1) {
        const first = incoming[0];
        m.queue = [];
        m.trail = [];
        m.x = first.from?.[0] ?? first.pos[0];
        m.z = first.from?.[1] ?? first.pos[1];
      }
      m.queue.push(...incoming);
    } else if (
      world.revision !== lastSeq.current &&
      (!world.events.length || (!m.queue.length && !m.trail.length))
    ) {
      Object.assign(m, motionState());
      setReplayScenery(null);
    }
    lastSeq.current = world.revision;
    // The save revision identifies a new batch of authoritative events.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world.revision]);
  useEffect(
    () => () => {
      mixer.stopAllAction();
      currentClip.current = '';
    },
    [mixer],
  );
  useEffect(() => {
    camera.zoom = studioActive
      ? Math.min(size.width / 12.3, size.height / 8.9)
      : Math.min(size.width / (size.width < 650 ? 8 : 14.5), size.height / 10.8);
    camera.updateProjectionMatrix();
  }, [camera, size, studioActive]);
  const targetCam = useMemo(() => new Vector3(), []);
  const cameraReady = useRef(false);
  useFrame((_, elapsed) => {
    const dt = Math.min(elapsed, 0.09),
      m = motion.current;
    m.pause = Math.max(0, m.pause - dt);
    if (!m.trail.length && !m.pause && m.queue.length) {
      const ev = m.queue.shift();
      setReplayScenery(m.queue.length ? ev.scenery : null);
      if (m.area !== ev.area) {
        m.area = ev.area;
        m.x = ev.pos[0];
        m.z = ev.pos[1];
      }
      if (ev.sound) audio.current?.play(ev.sound);
      if (ev.levelUp) audio.current?.play('level', 0.72);
      if (ev.type === 'ambience') {
        signals.current[ev.target === 'dragon' ? 'player' : ev.target]++;
        m.pause = 0.12;
      } else if (ev.type === 'jump') {
        m.jumpAge = 0;
        m.pause = jumpDuration;
      } else if (ev.type === 'walk' || ev.type === 'move') {
        if (m.pose === 'sleep' && ev.path?.length) {
          m.pose = 'wake';
          m.pause = reduced ? 0 : 0.32;
        }
        m.trail = [...(ev.path || [])];
        if (!m.trail.length) {
          m.x = ev.pos[0];
          m.z = ev.pos[1];
          m.pose = 'idle';
        }
      } else {
        m.x = ev.pos[0];
        m.z = ev.pos[1];
        m.pose = ev.pose;
        m.pause = reduced ? 0 : 0.24;
      }
    }
    if (m.trail.length && !m.pause) {
      const [tx, tz] = m.trail[0],
        dx = tx - m.x,
        dz = tz - m.z,
        dist = Math.hypot(dx, dz),
        step = dt * (m.queue.length > 4 ? 8 : 4.8);
      m.pose = 'walk';
      if (dist > 0.01) m.face = Math.atan2(dx, dz);
      if (dist <= step) {
        m.x = tx;
        m.z = tz;
        m.trail.shift();
        if (!m.trail.length) m.pose = 'idle';
      } else {
        m.x += (dx * step) / dist;
        m.z += (dz * step) / dist;
      }
    }
    if (!m.queue.length && !m.trail.length && !m.pause) m.pose = world.pose;
    let height = 0;
    if (m.jumpAge != null) {
      m.jumpAge += dt;
      const jump = sampleJump(m.jumpAge);
      height = jump.height;
      m.pose = jump.pose ?? world.pose;
      if (!m.pause) m.jumpAge = null;
    }
    const local = driver.current;
    if (local.active && local.area === world.area) {
      m.x = local.pos[0];
      m.z = local.pos[1];
      m.face = local.face;
      m.pose = local.pose;
      m.area = local.area;
      height = local.height;
      m.trail = [];
      m.queue = [];
    }
    if (m.area !== area) {
      setArea(m.area);
      cameraReady.current = false;
    }
    const still = ['idle', 'nuzzle', 'sleep'].includes(m.pose);
    const idle = advanceMoment(
      playerIdle.current,
      'player',
      still ? m.area + (m.pose === 'sleep' ? ':sleep' : ':rest') : null,
      visibleSeconds(elapsed),
      signals.current.player,
    );
    if (idle.started)
      audio.current?.play(
        m.pose === 'sleep' ? 'sleepyRibbit' : idle.variant === 0 ? 'peep' : 'trill',
        0.75,
      );
    const flourish = !reduced && idle.age !== null ? Math.sin(Math.PI * idle.progress) ** 2 : 0;
    if (actor.current) {
      const floor = supportHeight(m.area, [m.x, m.z]);
      const asleep = m.pose === 'sleep';
      m.yaw ??= m.face;
      const turn = Math.atan2(Math.sin(m.face - m.yaw), Math.cos(m.face - m.yaw));
      m.yaw += turn * (reduced ? 1 : 1 - Math.exp(-dt * 18));
      m.ground =
        height > 0
          ? floor
          : (m.ground ?? floor) + (floor - (m.ground ?? floor)) * Math.min(1, dt * 14);
      actor.current.position.set(m.x, height + m.ground, m.z);
      handle.current?.position.set(m.x, height + m.ground + (asleep ? 0.52 : 0.66), m.z);
      actor.current.rotation.y = m.yaw;
    }
    const clip = m.pose;
    if (clip === 'walk' && actions.walk)
      actions.walk.setEffectiveTimeScale((local.active ? local.speed || 3.35 : 4.8) / 2.65);
    if (clip !== currentClip.current) {
      if (clip === 'takeoff' || (clip === 'airborne' && currentClip.current !== 'takeoff'))
        audio.current?.play('jump', 0.82);
      if (
        clip === 'land' ||
        (['takeoff', 'airborne'].includes(currentClip.current) &&
          !['takeoff', 'airborne'].includes(clip))
      )
        audio.current?.play('land', 0.76);
      if (clip === 'wake') audio.current?.play('wake', 0.66);
      const prev = actions[currentClip.current];
      prev?.fadeOut(0.1);
      const next = actions[clip];
      if (next) {
        if (['wake', 'nuzzle', 'takeoff', 'land'].includes(clip)) {
          next.setLoop(LoopOnce, 1);
          next.clampWhenFinished = true;
        }
        next.reset().fadeIn(clip === 'takeoff' ? 0.035 : 0.09).play();
      }
      currentClip.current = clip;
      gl.domElement.dataset.pose = clip;
    }
    throat.scale.divideScalar(throatPulse.current);
    throatPulse.current = 1;
    if (clip === 'idle' || clip === 'sleep') actions[clip].setEffectiveTimeScale(reduced ? 0 : 1);
    const strideTime = actions.walk.time;
    mixer.update(dt);
    if (clip === 'walk' && actions.walk.time < strideTime && !document.hidden) {
      audio.current?.play(
        (m.area === 'cottage' ? 'wood' : 'grass') + (padContact.current++ % 3),
        0.58,
        0.94 + Math.random() * 0.12,
      );
    }
    if (flourish) {
      const pulse = flourish * (1 + Math.cos(idle.progress * Math.PI * 8)) / 2;
      throatPulse.current = 1 + pulse * 0.19;
      throat.scale.multiplyScalar(throatPulse.current);
    }
    const narrow = size.width < 650;
    const cx = studio ? 0 : m.x * (narrow ? 0.81 : 0.26),
      cz = studio ? 0 : m.z * (narrow ? 0.55 : 0.28);
    targetCam.set(cx + 0.45, 10 + cz * 0.04, cz + 9.8);
    camera.position.lerp(targetCam, cameraReady.current && !reduced ? 1 - Math.exp(-dt * 6) : 1);
    camera.lookAt(
      camera.position.x - 0.45,
      studio ? 0.9 : narrow ? 0.45 : 1.25,
      camera.position.z - 9.8,
    );
    cameraReady.current = true;
    if (pathRef.current && window.matchMedia('(pointer: coarse)').matches) {
      camera.updateMatrixWorld();
      actor.current.updateWorldMatrix(true, true);
      pathRef.current.setAttribute('d', touchOutline(colliders, camera, size, handle.current, worn));
    }
  });
  return (
    <>
      <hemisphereLight args={['#fff3d8', '#d0abad', 1.55]} />
      <directionalLight
        position={[-4, 8, 4]}
        intensity={2.0}
        color="#ffefd8"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={0.5}
        shadow-camera-far={28}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-normalBias={0.025}
        shadow-bias={-0.0004}
      />
      {regionFor(area) ? (regionOpen(world, area) && <RegionScene area={area} reduced={reduced} />) : <Scenery
        area={area}
        world={replayScenery ? { ...world, ...replayScenery } : world}
        now={now}
        reduced={reduced}
        onGreet={onGreet}
        audio={audio}
        signals={signals}
      />}
      <group ref={handle}>
        <Html center zIndexRange={[4, 4]}>
          {!studio && <FrogHandle pathRef={pathRef} steer={steer} jump={jump} />}
        </Html>
      </group>
      <group ref={actor} scale={FROG_SCALE}>
        <primitive object={model} />
      </group>
      {world.showGrid && (
        <gridHelper args={[10, 20, '#7c5470', '#987589']} position={[0, 0.36, 0]} />
      )}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.02, 0]}
        onClick={(e) => {
          e.stopPropagation();
          if (!studio && e.delta <= 8) onWalk([e.point.x, e.point.z]);
        }}
      >
        <planeGeometry args={[11, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {studio && <PlacementPins area={area} world={world} studio={studio} select={onStudioSpot} />}
      {!studio &&
        Object.entries(spots[area]).map(([id, [x, z]]) => {
          const gate = area === 'pond' && pondGates[id];
          const destination = gate && regions.find((r) => r.gate === id);
          const pin = gate
            ? [gate.anchor[0], 1.24, gate.anchor[1]]
            : propPins[id] || [x, near(world.pos, [x, z]) ? (id === 'quilt' ? 2.35 : 2.05) : 0.85, z];
          const Icon = icons[id] || Flower2;
          return (
            <Html key={area + id} position={pin} center zIndexRange={[3, 2]}>
              <button
                className={
                  (gate ? 'gateSign ' : 'placePin ') +
                  (selected === id ? 'chosen ' : '') +
                  (id === 'mail' && world.latestAward?.id !== world.seenAward && world.latestAward
                    ? 'hasLetter'
                    : '')
                }
                title={labels[id]}
                aria-label={'walk to ' + labels[id]}
                onClick={() => onSpot(id)}
              >
                {gate ? (regionOpen(world, destination?.id) ? destination.name : 'coming soon') : <Icon size={15} />}
              </button>
            </Html>
          );
        })}
    </>
  );
}
export default function WorldScene(props) {
  return (
    <Canvas
      shadows
      orthographic
      camera={{ position: [0, 10, 10], near: 1, far: 32, zoom: 75 }}
      dpr={[1, 1.6]}
      gl={{ alpha: true, antialias: true }}
      fallback={<p>use the places menu to explore</p>}
    >
      <Suspense fallback={null}>
        <GameStage {...props} />
      </Suspense>
    </Canvas>
  );
}
