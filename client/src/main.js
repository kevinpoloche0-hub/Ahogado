import './style.css';
import { CHARACTERS, facePath } from '../../shared/characters.js';
import { socket, send, OFFLINE } from './net.js';
import { createStage } from './scene.js';
import { QUESTIONS } from './fun.js';
import { playSfx, soundEnabled, setSoundEnabled } from './audio.js';
import { getStored, setStored, removeStored } from './storage.js';

const $ = selector => document.querySelector(selector);
const esc = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
let chosen = 'dream', state = null, stage = null, panelKey = '';
let loadingSince = 0, loadingTimer = null, startupTimer = null, startupTicker = null;

const show = id => document.querySelectorAll('main > section').forEach(section => {
  const active = section.id === id;
  section.hidden = !active;
  section.classList.toggle('screen-active', active);
});

function toast(text) {
  const element = $('#toast');
  if (!element) return;
  element.textContent = text;
  element.classList.add('on');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => element.classList.remove('on'), 2800);
}

function finishStartup(markSeen = false) {
  const cover = $('#startup');
  if (!cover || cover.hidden) return;
  clearTimeout(startupTimer);
  clearInterval(startupTicker);
  $('#intro-video')?.pause();
  if (markSeen) setStored('ahogado_intro_seen', '1');
  cover.classList.add('is-leaving');
  setTimeout(() => { cover.hidden = true; cover.classList.remove('is-leaving'); }, 320);
}

function startStartup() {
  const cover = $('#startup');
  const video = $('#intro-video');
  const skip = $('#skip-intro');
  const introSound = $('#intro-sound-toggle');
  const fill = $('#startup-progress-fill');
  const label = $('#startup-label');
  const firstRun = getStored('ahogado_intro_seen') !== '1';
  const duration = firstRun ? 29_000 : 9_000;
  let started = false;
  let fallbackStarted = false;
  let finished = false;

  cover.hidden = false;
  cover.classList.toggle('first-run', firstRun);
  cover.classList.remove('fallback-mode');
  label.textContent = firstRun ? 'DESPIERTA BAJO EL AGUA' : 'AHOGADO';
  if (skip) skip.hidden = false;
  if (introSound) introSound.hidden = false;

  const stopProgress = () => {
    clearTimeout(startupTimer);
    clearInterval(startupTicker);
  };

  const showFallback = () => {
    if (started || fallbackStarted || finished) return;
    fallbackStarted = true;
    stopProgress();
    if (video) {
      video.pause();
      video.hidden = true;
    }
    if (introSound) introSound.hidden = true;
    cover.classList.add('fallback-mode');
    label.textContent = 'PREPARANDO AHOGADO';
    fill.style.width = '100%';
    // Si el vídeo falla, se vuelve a intentar en el siguiente arranque.
    startupTimer = setTimeout(() => finishStartup(false), 3000);
  };

  skip?.addEventListener('click', () => {
    if (finished) return;
    finished = true;
    finishStartup(true);
  }, { once: true });

  if (!video) { showFallback(); return; }

  video.pause();
  video.hidden = false;
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.loop = false;

  if (introSound) {
    introSound.textContent = 'ACTIVAR SONIDO';
    introSound.onclick = () => {
      video.muted = !video.muted;
      introSound.textContent = video.muted ? 'ACTIVAR SONIDO' : 'SILENCIAR';
    };
  }

  video.addEventListener('error', showFallback, { once: true });
  video.addEventListener('playing', () => {
    if (started || finished) return;
    started = true;
    clearTimeout(startupTimer);
    const began = performance.now();
    startupTicker = setInterval(() => {
      const progress = Math.min(1, (performance.now() - began) / duration);
      fill.style.width = `${progress * 100}%`;
      label.textContent = firstRun
        ? (progress < 0.55 ? 'DESPIERTA BAJO EL AGUA' : 'AHOGADO')
        : 'AHOGADO';
    }, 80);
    startupTimer = setTimeout(() => {
      if (finished) return;
      finished = true;
      finishStartup(true);
    }, duration);
  }, { once: true });
  video.addEventListener('ended', () => {
    if (finished) return;
    finished = true;
    finishStartup(true);
  }, { once: true });

  // Evita que una carga lenta o rota bloquee la entrada al menú.
  startupTimer = setTimeout(() => { if (!started) showFallback(); }, 7000);
  video.src = firstRun ? '/videos/video1.mp4' : '/videos/carga.mp4';
  video.load();
  video.play().catch(showFallback);
}
function openLoading() {
  const loader = $('#loading-screen');
  clearTimeout(loadingTimer);
  loader.hidden = false;
  loader.classList.remove('is-leaving');
  loadingSince = performance.now();
  $('#loading-progress-fill').style.width = '0%';
  $('#loading-percent').textContent = '0%';
  $('#loading-label').textContent = 'CARGANDO PERSONAJES Y ESCENARIO';
}

function updateLoading(progress) {
  const percent = Math.max(0, Math.min(100, Math.round(progress * 100)));
  $('#loading-progress-fill').style.width = `${percent}%`;
  $('#loading-percent').textContent = `${percent}%`;
}

function closeLoading() {
  const loader = $('#loading-screen');
  const delay = Math.max(0, 720 - (performance.now() - loadingSince));
  clearTimeout(loadingTimer);
  loadingTimer = setTimeout(() => {
    loader.classList.add('is-leaving');
    loadingTimer = setTimeout(() => {
      loader.hidden = true;
      loader.classList.remove('is-leaving');
    }, 320);
  }, delay);
}

async function request(event, data, button = null) {
  if (button?.disabled) return;
  if (button) button.disabled = true;
  const reply = await send(event, data);
  if (reply?.error) {
    toast(reply.error);
    if (button?.isConnected) button.disabled = false;
    return;
  }
  if (reply?.token) setStored('ahogado', JSON.stringify({ code: reply.code, token: reply.token }));
  if (button?.isConnected) button.disabled = false;
}

function goHome() {
  removeStored('ahogado');
  state = null;
  panelKey = '';
  stage?.destroy();
  stage = null;
  clearTimeout(loadingTimer);
  $('#loading-screen').hidden = true;
  show('home');
}

const mark = () => document.querySelectorAll('[data-char]').forEach(button => button.classList.toggle('sel', button.dataset.char === chosen));

function resultPanel({ game, seat, players, rematch }) {
  const won = game.winner === seat;
  const rival = esc(players[1 - seat].name);
  return `<div class="result-card ${won ? 'winner' : 'loser'}">
      <div class="result-art"><img src="/fx/${won ? 'crown' : 'bubble'}.png" alt=""></div>
      <span class="eyebrow">FINAL DE LA PARTIDA</span>
      <h2>${won ? '¡Sobreviviste!' : 'Te llegó el agua'}</h2>
      <p>${won ? `Has ganado esta ronda contra ${rival}.` : `${rival} ha resistido más que tú. ¡Pide revancha!`}</p>
    </div>
    <button class="go primary-action" data-act="rematch" ${rematch[seat] ? 'disabled' : ''}>${rematch[seat] ? `Esperando a ${rival}` : rematch[1 - seat] ? 'Aceptar revancha' : 'Pedir revancha'}</button>`;
}

function panel({ game, seat, players, rematch }) {
  const mine = game.asker === seat;
  const rival = esc(players[1 - seat].name);
  const write = (label, placeholder) => `<textarea id="text" maxlength="200" placeholder="${placeholder}" aria-label="Tu texto" autocomplete="off"></textarea><button class="go primary-action" data-act="send">${label}</button>`;

  if (game.phase === 'over') return resultPanel({ game, seat, players, rematch });
  if (game.phase === 'ask') {
    const last = game.last ? `<div class="last-result ${game.last.correct ? 'good' : 'bad'}"><span class="result-dot"></span><p>${game.last.correct ? 'Respuesta aceptada' : 'Respuesta incorrecta'}: «${esc(game.last.answer)}»</p></div>` : '';
    return last + (mine
      ? `<span class="eyebrow">TU TURNO · RONDA ${game.round}</span><h2>Haz una pregunta</h2>${write('Lanzar pregunta', 'Escribe una pregunta para tu rival…')}<button class="idea-button" data-act="dice">Sugerir una pregunta</button>`
      : `<span class="eyebrow">TURNO DEL RIVAL</span><h2>${rival} está preparando una pregunta…</h2><p class="helper-copy">Mantén la calma. El nivel del agua no perdona.</p>`);
  }

  const question = `<div class="question-card"><span class="eyebrow">PREGUNTA</span><p class="q">${esc(game.question)}</p></div>`;
  if (game.phase === 'answer') return question + (mine
    ? `<span class="eyebrow">ESPERANDO RESPUESTA</span><h2>${rival} está pensando…</h2><p class="helper-copy">Cuando responda, podrás decidir si su respuesta es válida.</p>`
    : `<span class="eyebrow">TU TURNO</span><h2>Escribe tu respuesta</h2>${write('Enviar respuesta', 'Escribe tu respuesta…')}`);

  return question + (mine
    ? `<div class="answer-card"><span class="eyebrow">RESPUESTA DEL RIVAL</span><p class="a">${esc(game.answer)}</p></div><h2>¿La respuesta es correcta?</h2><p class="helper-copy judge-hint">Un “No” hace subir el agua del jugador que respondió.</p><div class="row judge-row"><button class="ok" data-act="yes">Sí, correcta</button><button class="bad" data-act="no">No, incorrecta</button></div>`
    : `<span class="eyebrow">ESPERANDO EL VEREDICTO</span><h2>${rival} está juzgando tu respuesta…</h2><p class="helper-copy">El agua subirá si considera que tu respuesta es incorrecta.</p>`);
}

function render(next) {
  if (!next || !Array.isArray(next.players)) return;
  state = next;
  if (!next.game) {
    show('lobby');
    $('#room').textContent = next.code;
    return;
  }

  show('game');
  if (!stage) {
    openLoading();
    stage = createStage($('#stage'), next, {
      onProgress: updateLoading,
      onReady: closeLoading,
    });
  }
  stage.update(next);
  const other = next.players[1 - next.seat];
  $('#status').textContent = other.online ? `RONDA ${next.game.round}` : `ESPERANDO A ${other.name.toUpperCase()}…`;
  const key = JSON.stringify({
    code: next.code,
    phase: next.game.phase,
    round: next.game.round,
    question: next.game.question,
    answer: next.game.answer,
    last: next.game.last,
    rematch: next.rematch,
    winner: next.game.winner,
  });
  if (key !== panelKey) {
    panelKey = key;
    $('#panel').innerHTML = panel(next);
  }
}

$('#picker').innerHTML = Object.entries(CHARACTERS).map(([id, character]) =>
  `<button type="button" data-char="${id}" aria-pressed="${id === chosen}"><img src="/${facePath(id, character.faces[0])}" alt=""><b>${character.name}</b></button>`).join('');
mark();

function updateSoundButton() {
  const button = $('#sound-toggle');
  button.textContent = soundEnabled() ? 'SONIDO ACTIVADO' : 'SONIDO SILENCIADO';
  button.classList.toggle('muted', !soundEnabled());
}
updateSoundButton();

// La pantalla de presentación se resuelve sin bloquear la conexión del multijugador.
startStartup();

async function shareInvite() {
  if (!state?.code) return;
  const invite = `¡Ven a jugar AHOGADO! Código de sala: ${state.code}`;
  if (navigator.share) {
    try { await navigator.share({ text: invite }); }
    catch (error) { if (error?.name !== 'AbortError') toast('No se pudo abrir el menú para compartir.'); }
    return;
  }
  try {
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard no disponible');
    await navigator.clipboard.writeText(invite);
    toast('Invitación copiada');
  } catch { toast(`Copia este código para invitar: ${state.code}`); }
}

document.body.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || button.id === 'skip-intro' || button.id === 'intro-sound-toggle') return;
  const { char, act, taunt } = button.dataset;
  if (act === 'sound') {
    setSoundEnabled(!soundEnabled());
    updateSoundButton();
    if (soundEnabled()) playSfx('correct');
    return;
  }

  playSfx('click');
  const profile = { name: $('#name').value.trim(), character: chosen };
  if (char) {
    chosen = char;
    mark();
    document.querySelectorAll('[data-char]').forEach(item => item.setAttribute('aria-pressed', String(item.dataset.char === chosen)));
  } else if (taunt) request('taunt', { type: taunt }, button);
  else if (act === 'create') {
    if (!profile.name) { toast('Escribe tu nombre antes de crear la sala.'); return; }
    request('create', profile, button);
  } else if (act === 'join') {
    const code = $('#code').value.trim().toUpperCase();
    if (!profile.name) { toast('Escribe tu nombre antes de entrar.'); return; }
    if (code.length !== 5) { toast('El código de sala debe tener 5 caracteres.'); return; }
    request('join', { ...profile, code }, button);
  } else if (act === 'leave') {
    send('leave').catch(() => {});
    goHome();
  } else if (act === 'dice') {
    const input = $('#text');
    if (input) { input.value = QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)]; input.focus(); }
  } else if (act === 'send') {
    const input = $('#text');
    if (!state?.game || !input) { toast('La partida todavía no está lista.'); return; }
    if (!input.value.trim()) { toast(state.game.phase === 'ask' ? 'Escribe una pregunta primero.' : 'Escribe tu respuesta primero.'); return; }
    request('act', { type: state.game.phase, value: input.value }, button);
  } else if (act === 'yes' || act === 'no') {
    if (state?.game?.phase !== 'judge') { toast('Ya no puedes juzgar esta respuesta.'); return; }
    request('act', { type: 'judge', value: act === 'yes' }, button);
  } else if (act === 'rematch') request('rematch', {}, button);
  else if (act === 'share') shareInvite();
});

socket.on('state', render);
socket.on('taunt', ({ type, seat }) => stage?.taunt(type, seat));
socket.on('closed', () => { goHome(); toast('Tu rival salió de la sala.'); });
socket.on('disconnect', () => toast('Conexión perdida. Intentando reconectar…'));
socket.on('connect', async () => {
  let saved;
  try { saved = JSON.parse(getStored('ahogado') || 'null'); }
  catch { removeStored('ahogado'); }
  if (!saved?.code || !saved?.token) return;
  const reply = await send('rejoin', saved);
  if (reply?.error && reply.error !== OFFLINE) {
    removeStored('ahogado');
    toast('No se pudo recuperar la sala anterior.');
    goHome();
  }
});
