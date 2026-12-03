'use client';
import { useEffect, useRef, useState } from 'react';
import { defaults, GameAudio } from './game-audio';

const storageKey = 'goose-sound-v1';
function readPrefs() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    const percent = (key) =>
      Number.isFinite(saved?.[key]) ? Math.max(0, Math.min(100, saved[key])) : defaults[key];
    return { muted: saved?.muted === true, music: percent('music'), effects: percent('effects') };
  } catch {
    return defaults;
  }
}
export function useGameAudio(area) {
  const audio = useRef(null);
  const [prefs, setPrefs] = useState(readPrefs);
  useEffect(() => {
    const engine = new GameAudio();
    audio.current = engine;
    engine.configure(readPrefs());
    const unlock = () => engine.unlock();
    const visibility = () => engine.visibility(document.hidden);
    for (const e of ['pointerup', 'keydown', 'click']) window.addEventListener(e, unlock, true);
    document.addEventListener('visibilitychange', visibility);
    visibility();
    return () => {
      for (const e of ['pointerup', 'keydown', 'click'])
        window.removeEventListener(e, unlock, true);
      document.removeEventListener('visibilitychange', visibility);
      engine.dispose();
      audio.current = null;
    };
  }, []);
  useEffect(() => {
    audio.current?.location(area && area !== 'cottage' ? 'pond' : area || null);
  }, [area]);
  function adjust(key, value) {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    audio.current?.configure(next);
    audio.current?.unlock();
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {}
  }
  return { audio, prefs, adjust };
}
