'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { PLAYER_NAME } from '@/game/experience.mjs';
import styles from './FrogScene.module.scss';
import PetMessageRotator from '../PetMessageRotator';

const ENTER_DURATION_MS = 1400;
const REACTION_DURATION_MS = 850;
const FROG_MODES = ['enter', 'idle', 'walk', 'sniff', 'sit', 'excited'];
const FROG_LANES = ['back', 'mid', 'front'];
const LANE_SETTINGS = {
  back: { offsetY: -16, scale: 0.9, depth: 1 },
  mid: { offsetY: 0, scale: 1, depth: 2 },
  front: { offsetY: 16, scale: 1.08, depth: 3 },
};
const MODE_CLASS = {
  enter: styles.modeEnter,
  idle: styles.modeIdle,
  walk: styles.modeWalk,
  sit: styles.modeSit,
  excited: styles.modeExcited,
};
const FACING_CLASS = {
  left: styles.faceLeft,
  right: styles.faceRight,
};
const FrogViewport = dynamic(() => import('./FrogViewport'), {
  ssr: false,
  loading: () => <FrogArt />,
});
const INITIAL_FROG_STATE = {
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
  const currentIndex = FROG_LANES.indexOf(currentLane);
  const nearbyLanes = FROG_LANES.filter((lane, index) => (
    Math.abs(index - currentIndex) <= 1
  ));

  return Math.random() < 0.7 ? pickRandom(nearbyLanes) : pickRandom(FROG_LANES);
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

function FrogArt() {
  return (
    <Image src="/game/frog-portrait.webp" alt="" width={160} height={160} className={styles.frogPortrait} />
  );
}

export default function FrogScene({ ownerName }) {
  const [frog, setFrog] = useState(INITIAL_FROG_STATE);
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
      setFrog((current) => (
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

    if (frog.mode === 'enter') {
      timeoutId = window.setTimeout(() => {
        setFrog((current) => (
          current.mode === 'enter'
            ? { ...current, mode: 'idle', travelMs: 0 }
            : current
        ));
      }, frog.travelMs + 120);

      return () => window.clearTimeout(timeoutId);
    }

    if (frog.mode === 'walk') {
      timeoutId = window.setTimeout(() => {
        setFrog((current) => (
          current.mode === 'walk'
            ? { ...current, mode: pickSettleMode(), travelMs: 0 }
            : current
        ));
      }, frog.travelMs + 80);

      return () => window.clearTimeout(timeoutId);
    }

    timeoutId = window.setTimeout(() => {
      setFrog((current) => {
        const nextX = pickDestination(current.x);

        return {
          x: nextX,
          lane: pickLane(current.lane),
          facing: nextX >= current.x ? 'right' : 'left',
          mode: 'walk',
          travelMs: getTravelDuration(current.x, nextX),
        };
      });
    }, getSettleDelay(frog.mode));

    return () => window.clearTimeout(timeoutId);
  }, [frog, prefersReducedMotion]);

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

  const renderedFrog = prefersReducedMotion
    ? {
        ...frog,
        x: 50,
        lane: 'mid',
        facing: 'right',
        mode: 'idle',
        travelMs: 0,
      }
    : frog;
  const activeMode = isExcited ? 'excited' : renderedFrog.mode;
  const lane = LANE_SETTINGS[renderedFrog.lane];
  const trackStyle = {
    left: `${renderedFrog.x}%`,
    '--frog-y': `${lane.offsetY}px`,
    '--frog-scale': lane.scale,
    '--travel-ms': `${renderedFrog.travelMs}ms`,
    '--frog-depth': lane.depth,
  };

  return (
    <div className={styles.scene}>
      <div className={styles.nameTag}>{PLAYER_NAME}</div>

      <div className={styles.stage}>
        <div className={styles.stageGlow} aria-hidden="true" />
        <div className={styles.ground} aria-hidden="true" />

        <div className={styles.frogTrack} style={trackStyle}>
          {isExcited && (
            <div className={styles.reactionBubble}>wheeee!</div>
          )}

          <button
            type="button"
            className={cx(
              styles.frogButton,
              FACING_CLASS[renderedFrog.facing],
            )}
            onClick={handleDelight}
            aria-label={`Play with ${PLAYER_NAME}`}
          >
            <span className={cx(styles.pose, MODE_CLASS[activeMode])}>
              <span className={styles.shadow} aria-hidden="true" />
              <FrogViewport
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
