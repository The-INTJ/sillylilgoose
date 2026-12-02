'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  sampleJump,
  supportHeight,
  WALK_SPEED,
  moveAlong,
  pathTo,
  recordStep,
} from '../navigation.mjs';

import { furnitureObstacles } from '../house.mjs';

const directions = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  w: [0, -1],
  s: [0, 1],
  a: [-1, 0],
  d: [1, 0],
};
function initial() {
  return {
    active: false,
    pos: [0, 0],
    area: 'cottage',
    face: 0.25,
    pose: 'idle',
    height: 0,
    jumpAge: null,
    keys: new Set(),
    stick: [0, 0],
    route: [],
    points: [],
    pending: null,
    source: '',
    lastSave: 0,
  };
}
export function useTravel({ world, current, act, allowMotion, panel }) {
  const driver = useRef(null),
    latest = useRef(null);
  if (!driver.current) driver.current = initial();
  const obstacles = useMemo(() => furnitureObstacles(world), [world]);
  latest.current = { act, allowMotion, panel, obstacles };
  const [nearPos, setNearPos] = useState(null);
  const reset = useCallback(() => {
    driver.current = initial();
    setNearPos(null);
  }, []);
  const stop = useCallback(() => {
    const d = driver.current;
    d.keys.clear();
    d.stick = [0, 0];
    d.route = [];
  }, []);
  const flush = useCallback(async () => {
    const d = driver.current;
    while (d.pending) await d.pending;
    if (driver.current !== d || d.points.length < 2) return;
    const points = d.points.splice(0, 96);
    if (d.points.length) d.points.unshift(points.at(-1));
    d.lastSave = performance.now();
    const task = latest.current.act({ type: 'move', source: d.source, area: d.area, points });
    d.pending = task;
    const saved = await task;
    d.pending = null;
    if (!saved && driver.current === d) reset();
  }, [reset]);
  const start = useCallback(() => {
    const w = current.current;
    if (!w || !latest.current.allowMotion()) return null;
    const d = driver.current;
    if (!d.active || w.area !== d.area) {
      d.active = true;
      d.pos = [...w.pos];
      d.area = w.area;
      d.pose = 'idle';
      d.wake = w.pose === 'sleep' ? 0.25 : 0;
      d.face = 0.25;
      d.source ||= crypto.randomUUID();
      setNearPos(d.pos);
    }
    return d;
  }, [current]);
  const travelTo = useCallback(
    (dest) => {
      const d = start();
      if (!d) return;
      const route = pathTo(
        d.area,
        d.pos,
        dest,
        current.current.collisions,
        latest.current.obstacles,
      );
      if (route) {
        d.keys.clear();
        d.stick = [0, 0];
        d.route = route;
      }
    },
    [current, start],
  );
  const jump = useCallback(() => {
    if (latest.current.panel) return;
    const d = start();
    if (!d || d.jumpAge !== null) return;
    d.jumpAge = 0;
    d.launchFloor = supportHeight(d.area, d.pos);
    d.pose = 'takeoff';
    if (!d.points.length)
      recordStep(
        d.points,
        d.pos,
        d.pos,
        d.area,
        current.current.collisions,
        latest.current.obstacles,
      );
  }, [current, start]);
  const steer = useCallback(
    (x, z) => {
      if (!x && !z) {
        driver.current.stick = [0, 0];
        return;
      }
      if (latest.current.panel) return;
      const d = start();
      if (d) {
        d.route = [];
        d.stick = [x, z];
      }
    },
    [start],
  );
  useEffect(() => {
    if (!world) {
      reset();
      return;
    }
    const d = driver.current;
    if (!d.active) return;
    const e = world.events.at(-1);
    if (
      world.area !== d.area ||
      !world.events.length ||
      (e?.seq === world.revision && e.source !== d.source)
    ) {
      reset();
    }
    // The current save supersedes local prediction only for an external movement or action.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world?.revision, world?.area, reset]);
  useEffect(() => {
    if (panel) {
      stop();
      void flush();
    }
  }, [panel, stop, flush]);
  useEffect(() => {
    function down(e) {
      if (
        latest.current.panel ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)
      )
        return;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (key === ' ') {
        if (e.target.closest?.('button')) return;
        e.preventDefault();
        if (!e.repeat) jump();
        return;
      }
      if (!directions[key]) return;
      e.preventDefault();
      if (e.repeat) return;
      const d = start();
      if (d) {
        d.route = [];
        d.keys.add(key);
      }
    }
    function up(e) {
      driver.current.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    }
    function blur() {
      stop();
      void flush();
    }
    function visibility() {
      if (document.hidden) blur();
    }
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [start, jump, stop, flush]);
  useEffect(() => {
    let frame,
      last = performance.now(),
      lastUi = 0;
    function tick(time) {
      const dt = Math.min(0.05, Math.max(0, (time - last) / 1000));
      last = time;
      const d = driver.current,
        w = current.current;
      if (d.active && w) {
        let [dx, dz] = d.stick;
        for (const k of d.keys) {
          dx += directions[k][0];
          dz += directions[k][1];
        }
        let next = d.pos;
        if (dx || dz)
          next = moveAlong(d.area, d.pos, [dx, dz], dt, w.collisions, latest.current.obstacles);
        else if (d.route.length) {
          const dest = d.route[0],
            x = dest[0] - d.pos[0],
            z = dest[1] - d.pos[1],
            distance = Math.hypot(x, z);
          if (distance <= dt * WALK_SPEED) {
            next = dest;
            d.route.shift();
          } else
            next = [
              d.pos[0] + (x / distance) * dt * WALK_SPEED,
              d.pos[1] + (z / distance) * dt * WALK_SPEED,
            ];
        }
        const x = next[0] - d.pos[0],
          z = next[1] - d.pos[1],
          moving = Math.hypot(x, z) > 0.00001;
        if (moving) {
          recordStep(d.points, d.pos, next, d.area, w.collisions, latest.current.obstacles);
          d.face = Math.atan2(x, z);
          d.pos = next;
        }
        d.pose = moving ? 'walk' : 'idle';
        if (d.wake > 0) {
          d.pose = 'wake';
          d.wake = Math.max(0, d.wake - dt);
        }
        if (d.jumpAge !== null) {
          d.jumpAge += dt;
          const jump = sampleJump(d.jumpAge, d.launchFloor, supportHeight(d.area, d.pos));
          d.height = jump.height;
          if (jump.pose) d.pose = jump.pose;
          else d.jumpAge = null;
        }
        d.speed = dt > 0 ? Math.hypot(x, z) / dt : 0;
        if ((time - lastUi > 70 || !moving) && d.uiPos !== d.pos) {
          lastUi = time;
          d.uiPos = d.pos;
          setNearPos(d.pos);
        }
        if (
          d.points.length >= 2 &&
          !d.pending &&
          (!moving || time - d.lastSave > 800 || d.points.length >= 64)
        )
          void flush();
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [current, flush]);
  return { driver, nearPos, travelTo, jump, steer, stop, flush, reset };
}
