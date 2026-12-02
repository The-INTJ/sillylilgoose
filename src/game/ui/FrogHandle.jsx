'use client';
import { useEffect, useRef } from 'react';
import { startDrag, sampleDrag } from '../frog-touch.mjs';

export default function FrogHandle({ steer, jump, pathRef }) {
  const active = useRef(null);
  function end() {
    if (!active.current) return;
    cancelAnimationFrame(active.current.frame);
    active.current = null;
    steer(0, 0);
  }
  useEffect(() => {
    window.addEventListener('blur', end);
    return () => {
      window.removeEventListener('blur', end);
      end();
    };
    // steer always addresses the current movement driver.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  function move(x, y, time) {
    const a = active.current;
    const direction = sampleDrag(a.drag, x, y, time);
    a.x = x;
    a.y = y;
    steer(direction.x, direction.z);
    if (direction.jump) jump();
  }
  return (
    <svg className="frogHandle" aria-hidden="true">
      <path
        ref={pathRef}
        data-frog-handle=""
        fill="transparent"
        stroke="transparent"
        strokeWidth="5"
        onPointerDown={(e) => {
          if (active.current || e.button !== 0) return;
          e.preventDefault();
          const { clientX: x, clientY: y, pointerId: id } = e;
          e.currentTarget.setPointerCapture(id);
          const a = { id, x, y, drag: startDrag(x, y, performance.now()) };
          active.current = a;
          // Sample resting contact too, so a flick after a long hold has a valid speed.
          function sampleRest() {
            if (active.current !== a) return;
            move(a.x, a.y, performance.now());
            a.frame = requestAnimationFrame(sampleRest);
          }
          a.frame = requestAnimationFrame(sampleRest);
        }}
        onPointerMove={(e) => {
          if (e.pointerId === active.current?.id) move(e.clientX, e.clientY, performance.now());
        }}
        onPointerUp={(e) => {
          if (e.pointerId !== active.current?.id) return;
          move(e.clientX, e.clientY, performance.now());
          end();
        }}
        onPointerCancel={(e) => {
          if (active.current?.id === e.pointerId) end();
        }}
        onLostPointerCapture={(e) => {
          if (active.current?.id === e.pointerId) end();
        }}
      />
    </svg>
  );
}
