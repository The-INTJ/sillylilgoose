'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import styles from './DragonScene.module.scss';
import PetMessageRotator from '../PetMessageRotator';

const ENTER_DURATION_MS = 1400;
const REACTION_DURATION_MS = 850;
const DRAGON_MODES = ['enter', 'idle', 'walk', 'sniff', 'sit', 'excited'];
const DRAGON_LANES = ['back', 'mid', 'front'];
const LANE_SETTINGS = {
  back: { offsetY: -16, scale: 0.9, depth: 1 },
  mid: { offsetY: 0, scale: 1, depth: 2 },
  front: { offsetY: 16, scale: 1.08, depth: 3 },
};
const MODE_CLASS = {
  enter: styles.modeEnter,
  idle: styles.modeIdle,
  walk: styles.modeWalk,
  sniff: styles.modeSniff,
  sit: styles.modeSit,
  excited: styles.modeExcited,
};
const FACING_CLASS = {
  left: styles.faceLeft,
  right: styles.faceRight,
};
const DragonViewport = dynamic(() => import('./DragonViewport'), {
  ssr: false,
  loading: () => <DragonArt />,
});
const INITIAL_DRAGON_STATE = {
  x: 18,
  lane: 'mid',
  facing: 'right',
  mode: 'enter',
  travelMs: ENTER_DURATION_MS,
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function randomBetween(min, max) {
  return Math.round(Math.random() * (max - min) + min);
}

function pickDestination(currentX) {
  let nextX = currentX;

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const delta = randomBetween(-28, 28);
    nextX = clamp(currentX + delta, 14, 86);

    if (Math.abs(nextX - currentX) >= 12) {
      return nextX;
    }
  }

  return currentX < 50
    ? clamp(currentX + 18, 14, 86)
    : clamp(currentX - 18, 14, 86);
}

function pickLane(currentLane) {
  const currentIndex = DRAGON_LANES.indexOf(currentLane);
  const nearbyLanes = DRAGON_LANES.filter((lane, index) => (
    Math.abs(index - currentIndex) <= 1
  ));

  return Math.random() < 0.7 ? pickRandom(nearbyLanes) : pickRandom(DRAGON_LANES);
}

function pickSettleMode() {
  const roll = Math.random();

  if (roll < 0.5) return 'idle';
  if (roll < 0.8) return 'sniff';
  return 'sit';
}

function getSettleDelay(mode) {
  if (mode === 'sniff') return randomBetween(1200, 2100);
  if (mode === 'sit') return randomBetween(1500, 2600);
  return randomBetween(900, 1800);
}

function getTravelDuration(fromX, toX) {
  const distance = Math.abs(toX - fromX);
  return clamp(900 + distance * 28 + randomBetween(80, 240), 950, 2200);
}

function cx(...classNames) {
  return classNames.filter(Boolean).join(' ');
}

function DragonArt() {
  return (
    <svg className={styles.dragonSvg} viewBox="0 0 240 160" aria-hidden="true">
      <g className={styles.tailGroup}>
        <path
          className={styles.tail}
          d="M73 90 C 38 89, 24 70, 28 49 C 43 57, 57 61, 69 71 C 57 77, 58 84, 73 90 Z"
        />
        <path
          className={styles.tailTip}
          d="M27 49 C 17 43, 12 35, 14 27 C 26 30, 33 36, 37 47 Z"
        />
      </g>

      <g className={styles.wingBackGroup}>
        <path
          className={styles.wingBack}
          d="M95 74 C 84 44, 94 25, 121 18 C 131 34, 128 52, 140 70 Z"
        />
      </g>

      <g className={styles.bodyGroup}>
        <ellipse className={styles.body} cx="109" cy="92" rx="52" ry="32" />
        <ellipse className={styles.belly} cx="113" cy="98" rx="30" ry="20" />
        <path
          className={styles.spikes}
          d="M84 64 L94 49 L103 66 L111 46 L121 67 L130 51 L139 70"
        />
      </g>

      <g className={styles.legBackA}>
        <rect className={styles.legFar} x="82" y="106" width="15" height="31" rx="7.5" />
        <ellipse className={styles.footFar} cx="89.5" cy="139" rx="12" ry="6" />
      </g>

      <g className={styles.legBackB}>
        <rect className={styles.legFar} x="108" y="106" width="15" height="31" rx="7.5" />
        <ellipse className={styles.footFar} cx="115.5" cy="139" rx="12" ry="6" />
      </g>

      <g className={styles.wingFrontGroup}>
        <path
          className={styles.wingFront}
          d="M124 77 C 117 49, 128 31, 154 29 C 157 47, 149 62, 160 79 Z"
        />
      </g>

      <g className={styles.legFrontA}>
        <rect className={styles.legFront} x="134" y="105" width="16" height="34" rx="8" />
        <ellipse className={styles.footFront} cx="142" cy="140" rx="13" ry="6.5" />
      </g>

      <g className={styles.legFrontB}>
        <rect className={styles.legFront} x="156" y="105" width="16" height="34" rx="8" />
        <ellipse className={styles.footFront} cx="164" cy="140" rx="13" ry="6.5" />
      </g>

      <g className={styles.headGroup}>
        <path className={styles.horn} d="M151 50 L145 31 L160 42 Z" />
        <path className={styles.horn} d="M168 48 L171 28 L183 43 Z" />
        <ellipse className={styles.head} cx="168" cy="77" rx="31" ry="27" />
        <ellipse className={styles.snout} cx="189" cy="90" rx="18" ry="13" />
        <circle className={styles.nostril} cx="198" cy="88" r="2.1" />
        <circle className={styles.nostril} cx="193" cy="95" r="1.9" />
        <ellipse className={styles.cheek} cx="181" cy="99" rx="7" ry="4" />
        <g className={styles.eyeGroup}>
          <circle className={styles.eye} cx="175" cy="73" r="4.2" />
          <circle className={styles.eyeShine} cx="176.7" cy="71.5" r="1.2" />
        </g>
        <path className={styles.smile} d="M181 101 C 188 107, 194 107, 199 101" />
      </g>
    </svg>
  );
}

export default function DragonScene({ petName, ownerName }) {
  const [dragon, setDragon] = useState(INITIAL_DRAGON_STATE);
  const [isExcited, setIsExcited] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const reactionTimeoutRef = useRef(null);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotionPreference = () => {
      setPrefersReducedMotion(mediaQuery.matches);
    };

    syncMotionPreference();

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', syncMotionPreference);
      return () => mediaQuery.removeEventListener('change', syncMotionPreference);
    }

    mediaQuery.addListener(syncMotionPreference);
    return () => mediaQuery.removeListener(syncMotionPreference);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion) return undefined;

    const frameId = window.requestAnimationFrame(() => {
      setDragon((current) => (
        current.mode === 'enter'
          ? { ...current, x: 50, travelMs: ENTER_DURATION_MS }
          : current
      ));
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [prefersReducedMotion]);

  useEffect(() => {
    if (prefersReducedMotion) return undefined;

    let timeoutId;

    if (dragon.mode === 'enter') {
      timeoutId = window.setTimeout(() => {
        setDragon((current) => (
          current.mode === 'enter'
            ? { ...current, mode: 'idle', travelMs: 0 }
            : current
        ));
      }, dragon.travelMs + 120);

      return () => window.clearTimeout(timeoutId);
    }

    if (dragon.mode === 'walk') {
      timeoutId = window.setTimeout(() => {
        setDragon((current) => (
          current.mode === 'walk'
            ? { ...current, mode: pickSettleMode(), travelMs: 0 }
            : current
        ));
      }, dragon.travelMs + 80);

      return () => window.clearTimeout(timeoutId);
    }

    timeoutId = window.setTimeout(() => {
      setDragon((current) => {
        const nextX = pickDestination(current.x);

        return {
          x: nextX,
          lane: pickLane(current.lane),
          facing: nextX >= current.x ? 'right' : 'left',
          mode: 'walk',
          travelMs: getTravelDuration(current.x, nextX),
        };
      });
    }, getSettleDelay(dragon.mode));

    return () => window.clearTimeout(timeoutId);
  }, [dragon, prefersReducedMotion]);

  useEffect(() => (
    () => {
      if (reactionTimeoutRef.current) {
        window.clearTimeout(reactionTimeoutRef.current);
      }
    }
  ), []);

  const handleDelight = () => {
    if (reactionTimeoutRef.current) {
      window.clearTimeout(reactionTimeoutRef.current);
    }

    setIsExcited(true);
    reactionTimeoutRef.current = window.setTimeout(() => {
      setIsExcited(false);
      reactionTimeoutRef.current = null;
    }, REACTION_DURATION_MS);
  };

  const renderedDragon = prefersReducedMotion
    ? {
        ...dragon,
        x: 50,
        lane: 'mid',
        facing: 'right',
        mode: 'idle',
        travelMs: 0,
      }
    : dragon;
  const activeMode = isExcited ? 'excited' : renderedDragon.mode;
  const lane = LANE_SETTINGS[renderedDragon.lane];
  const trackStyle = {
    left: `${renderedDragon.x}%`,
    '--dragon-y': `${lane.offsetY}px`,
    '--dragon-scale': lane.scale,
    '--travel-ms': `${renderedDragon.travelMs}ms`,
    '--dragon-depth': lane.depth,
  };

  return (
    <div className={styles.scene}>
      <div className={styles.nameTag}>{petName ?? 'little dragon'}</div>

      <div className={styles.stage}>
        <div className={styles.stageGlow} aria-hidden="true" />
        <div className={styles.ground} aria-hidden="true" />

        <div className={styles.dragonTrack} style={trackStyle}>
          {isExcited && (
            <div className={styles.reactionBubble}>wheeee!</div>
          )}

          <button
            type="button"
            className={cx(
              styles.dragonButton,
              FACING_CLASS[renderedDragon.facing],
            )}
            onClick={handleDelight}
            aria-label={`Play with ${petName ?? 'your dragon'}`}
          >
            <span className={cx(styles.pose, MODE_CLASS[activeMode])}>
              <span className={styles.shadow} aria-hidden="true" />
              <DragonViewport
                activeMode={activeMode}
                prefersReducedMotion={prefersReducedMotion}
              />
            </span>
          </button>
        </div>
      </div>

      <PetMessageRotator
        scene="mainScreenIdle"
        useTimePassed
        ownerName={ownerName}
        className={styles.idleBubble}
        bubble
      />
    </div>
  );
}
