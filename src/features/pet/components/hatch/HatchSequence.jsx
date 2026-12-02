'use client';

import { useState } from 'react';
import { PLAYER_NAME } from '@/game/experience.mjs';
import styles from './HatchSequence.module.scss';

const STEPS = {
  CRACKING: 'cracking',
  ASK_PLAYER_NAME: 'askPlayerName',
  CELEBRATION: 'celebration',
};

export default function HatchSequence({ onHatch }) {
  const [step, setStep] = useState(STEPS.CRACKING);
  const [playerName, setPlayerName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleCrackDone = () => setStep(STEPS.ASK_PLAYER_NAME);

  const handlePlayerNameSubmit = (e) => {
    e.preventDefault();
    if (playerName.trim() && !submitting) {
      setSubmitting(true);
      setStep(STEPS.CELEBRATION);

      // Let the celebration play before transitioning to FrogScene
      setTimeout(async () => {
        try {
          await onHatch(PLAYER_NAME, playerName.trim());
        } finally {
          setSubmitting(false);
        }
      }, 4000);
    }
  };

  return (
    <div className={styles.sequence}>
      {step === STEPS.CRACKING && (
        <div className={styles.cracking} onAnimationEnd={handleCrackDone}>
          <div className={styles.crackingEgg}>{'\u{1F95A}'}</div>
          <p className={styles.crackText}>...something is happening...</p>
        </div>
      )}

      {step === STEPS.ASK_PLAYER_NAME && (
        <div className={styles.step}>
          <div className={styles.hatchingEgg}>{'\u{1F438}'}</div>
          <p className={styles.prompt}>hi, i’m {PLAYER_NAME}!</p>
          <p className={styles.prompt}>what&apos;s your name...?</p>
          <form onSubmit={handlePlayerNameSubmit} className={styles.inputForm}>
            <input
              type="text"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              className={styles.nameInput}
              placeholder="your name..."
              autoFocus
              maxLength={30}
            />
            <button type="submit" className={styles.submitButton} disabled={!playerName.trim()}>
              tell me!
            </button>
          </form>
        </div>
      )}

      {step === STEPS.CELEBRATION && (
        <div className={styles.celebration}>
          <div className={styles.rollingFrog}>{'\u{1F438}'}</div>
          <p className={styles.celebrationText}>
            yay!! you&apos;re my favorite person, {playerName}! {'\u{1F495}'}
          </p>
          <div className={styles.sparkles}>{'\u2728\u{1F389}\u2728'}</div>
        </div>
      )}
    </div>
  );
}
