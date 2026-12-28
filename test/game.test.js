import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createGame, act } from '../server/game.js';
import { attach } from '../server/handlers.js';
import { askRematch, createRoom, joinRoom, rooms, view } from '../server/rooms.js';
import { CHARACTERS, stageFor, facePath, reactionFace } from '../shared/characters.js';

const askAnswer = (game, asker = game.asker, question = 'Pregunta', answer = 'Respuesta') => {
  const asked = act(game, asker, 'ask', question);
  return act(asked, 1 - asker, 'answer', answer);
};

test('orden de turnos, permisos y penalización por respuesta incorrecta', () => {
  let game = createGame(0);
  assert.equal(act(game, 1, 'ask', 'No me toca'), null);
  game = act(game, 0, 'ask', '¿Cuál es la respuesta?');
  assert.equal(act(game, 0, 'answer', 'No me toca'), null);
  game = act(game, 1, 'answer', 'No lo sé');
  assert.equal(act(game, 1, 'judge', true), null);
  game = act(game, 0, 'judge', false, () => 0.5);
  assert.deepEqual(game.water, [0, 15]);
  assert.equal(game.asker, 1);
  assert.equal(game.phase, 'ask');
  assert.equal(game.round, 2);
});

test('responder Sí acepta la respuesta, no sube el agua y cambia el turno', () => {
  const answered = askAnswer(createGame(0));
  const judged = act(answered, 0, 'judge', true);
  assert.deepEqual(judged.water, [0, 0]);
  assert.equal(judged.wave, null);
  assert.deepEqual(judged.last, { correct: true, answer: 'Respuesta' });
  assert.equal(judged.phase, 'ask');
  assert.equal(judged.asker, 1);
  assert.equal(judged.round, 2);
});

test('los turnos alternan después de cada veredicto correcto', () => {
  let game = createGame(0);
  game = act(askAnswer(game), 0, 'judge', true);
  assert.equal(game.asker, 1);
  game = act(askAnswer(game, 1, 'Segunda pregunta', 'Segunda respuesta'), 1, 'judge', true);
  assert.equal(game.asker, 0);
  assert.equal(game.round, 3);
});

test('la MEGA OLA añade 30 % y una ola normal añade entre 12 y 18 %', () => {
  let game = act(askAnswer(createGame(0)), 0, 'judge', false, () => 0.01);
  assert.deepEqual(game.wave, { amount: 30, mega: true });
  assert.deepEqual(game.water, [0, 30]);

  game = act(askAnswer(createGame(0)), 0, 'judge', false, () => 0.999);
  assert.deepEqual(game.wave, { amount: 18, mega: false });
  assert.deepEqual(game.water, [0, 18]);
});

test('el agua nunca supera 100 % y la partida termina al alcanzar ese límite', () => {
  const initial = { ...createGame(0), water: [0, 95] };
  const judged = act(askAnswer(initial), 0, 'judge', false, () => 0.999);
  assert.deepEqual(judged.water, [0, 100]);
  assert.equal(judged.phase, 'over');
  assert.equal(judged.winner, 0);
});

test('el motor rechaza fases, jugadores, textos y veredictos inválidos', () => {
  const game = createGame(0);
  assert.equal(act(game, -1, 'ask', 'pregunta'), null);
  assert.equal(act(game, 2, 'ask', 'pregunta'), null);
  assert.equal(act(game, 0, 'ask', '   '), null);
  assert.equal(act(game, 0, 'answer', 'respuesta'), null);
  assert.equal(act(game, 1, 'ask', 'pregunta'), null);
  assert.throws(() => createGame(2), RangeError);
  const answered = askAnswer(game);
  assert.equal(act(answered, 0, 'judge', 'sí'), null);
  assert.equal(act(answered, 1, 'judge', true), null);
});

test('preguntas y respuestas se recortan a 200 caracteres sin partir emojis', () => {
  const content = '😀'.repeat(205);
  const asked = act(createGame(0), 0, 'ask', content);
  assert.equal(Array.from(asked.question).length, 200);
  const answered = act(asked, 1, 'answer', `  ${content}  `);
  assert.equal(Array.from(answered.answer).length, 200);
});

test('las solicitudes de revancha esperan a los dos jugadores y alternan el inicio', () => {
  rooms.clear();
  const { room } = createRoom({ name: 'Ana', character: 'eve' });
  joinRoom(room.code, { name: 'Beto', character: 'life' });
  room.game = { ...createGame(0), phase: 'over', winner: 0 };
  askRematch(room, 0);
  assert.deepEqual(room.rematch, [true, false]);
  assert.equal(room.game.phase, 'over');
  askRematch(room, 1);
  assert.deepEqual(room.rematch, [false, false]);
  assert.equal(room.game.phase, 'ask');
  assert.equal(room.game.asker, 1);
  assert.equal(room.game.round, 1);
  assert.equal(view(room, 0).players[0].token, undefined);
  rooms.clear();
});

test('niveles de miedo e imágenes', () => {
  assert.deepEqual([0, 20, 21, 41, 61, 81, 100].map(stageFor), [0, 0, 1, 2, 3, 4, 5]);
  for (const [id, character] of Object.entries(CHARACTERS))
    for (const face of [...character.faces, character.win]) assert.ok(existsSync(`client/public/${facePath(id, face)}`), face);
});

test('salas y reconexión (Socket.IO simulado)', () => {
  rooms.clear();
  const inbox = {};
  let connect;
  attach({ on: (_, fn) => { connect = fn; }, to: id => ({ emit: (event, data) => (inbox[id] ??= []).push([event, data]) }) });
  const client = id => {
    const handlers = {};
    connect({ id, data: {}, on: (name, fn) => { handlers[name] = fn; } });
    return (name, data) => { let result; handlers[name](data, value => { result = value; }); return result; };
  };
  const a = client('a'), b = client('b'), c = client('c');
  const { code, token } = a('create', { name: 'Ana', character: 'eve' });
  assert.ok(b('join', { code, name: 'Beto', character: 'life' }).ok);
  assert.ok(c('join', { code, name: 'Cris', character: 'eve' }).error);
  assert.ok(b('act', { type: 'ask', value: 'trampa' }).error);
  a('disconnect');
  assert.equal(inbox.b.at(-1)[1].players[0].online, false);
  const a2 = client('a2');
  assert.ok(a2('rejoin', { code, token }).ok);
  assert.ok(a2('act', { type: 'ask', value: '¿2+2?' }).ok);
  assert.ok(a2('rematch').error);
  b('leave');
  assert.equal(inbox.a2.at(-1)[0], 'closed');
  rooms.clear();
});

test('las reacciones y los recursos visuales/audio existen', () => {
  for (const [id, character] of Object.entries(CHARACTERS)) {
    assert.ok(character.reactions.happy, `${id} debe tener reacción alegre`);
    assert.ok(character.reactions.panic, `${id} debe tener reacción de pánico`);
    for (const face of Object.values(character.reactions))
      assert.ok(existsSync(`client/public/${facePath(id, face)}`), `${id}: ${face}`);
    assert.equal(reactionFace(id, 'happy', character.faces[0]), character.reactions.happy);
  }
  for (const file of ['bubble.png','droplet.png','splash.png','sparkle.png','heart.png','crown.png','seaweed.png','confetti_1.png','confetti_2.png','confetti_3.png','confetti_4.png','confetti_5.png'])
    assert.ok(existsSync(`client/public/fx/${file}`), file);
  for (const file of ['click.wav','correct.wav','splash.wav','megawave.wav','victory.wav','defeat.wav'])
    assert.ok(existsSync(`client/public/audio/${file}`), file);
});

test('las reacciones rápidas usan identificadores gráficos y se retransmiten', () => {
  rooms.clear();
  const inbox = {};
  let connect;
  attach({ on: (_, fn) => { connect = fn; }, to: id => ({ emit: (event, data) => (inbox[id] ??= []).push([event, data]) }) });
  const client = id => {
    const handlers = {};
    connect({ id, data: {}, on: (name, fn) => { handlers[name] = fn; } });
    return (name, data) => { let result; handlers[name](data, value => { result = value; }); return result; };
  };
  const a = client('reaction-a'), b = client('reaction-b');
  const { code } = a('create', { name: 'A', character: 'dream' });
  b('join', { code, name: 'B', character: 'fleur' });
  a('taunt', { type: 'heart' });
  assert.ok(inbox['reaction-b'].some(([event, data]) => event === 'taunt' && data.type === 'heart'));
  const before = inbox['reaction-b'].filter(([event]) => event === 'taunt').length;
  a('taunt', { emoji: '😂' });
  assert.equal(inbox['reaction-b'].filter(([event]) => event === 'taunt').length, before);
  rooms.clear();
});
