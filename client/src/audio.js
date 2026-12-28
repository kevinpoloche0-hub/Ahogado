import { getStored, setStored } from './storage.js';

const files = {
  click: '/audio/click.wav', correct: '/audio/correct.wav', splash: '/audio/splash.wav',
  megawave: '/audio/megawave.wav', victory: '/audio/victory.wav', defeat: '/audio/defeat.wav',
};

// Los sonidos se solicitan al reproducirse, no durante el arranque del menú.
const clips = Object.fromEntries(Object.entries(files).map(([name, src]) => {
  if (typeof Audio === 'undefined') return [name, null];
  try {
    const audio = new Audio(src);
    audio.preload = 'none';
    audio.volume = name === 'victory' ? 0.82 : 0.62;
    return [name, audio];
  } catch { return [name, null]; }
}));

let enabled = getStored('ahogado_sound') !== 'off';

export function soundEnabled() { return enabled; }
export function setSoundEnabled(value) {
  enabled = Boolean(value);
  setStored('ahogado_sound', enabled ? 'on' : 'off');
  return enabled;
}

export function playSfx(name) {
  const audio = clips[name];
  if (!enabled || !audio) return;
  try {
    audio.pause();
    audio.currentTime = 0;
    const playback = audio.play();
    playback?.catch(() => {});
  } catch { /* Algunos WebView bloquean audio hasta el primer toque. */ }
}
