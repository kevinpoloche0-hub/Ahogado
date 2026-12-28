import { randomInt, randomUUID } from 'node:crypto';
import { CHARACTERS } from '../shared/characters.js';
import { createGame } from './game.js';

const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const rooms = new Map();

function player({ name, character }) {
  name = String(name ?? '').trim().slice(0, 16);
  if (!name) throw Error('Escribe tu nombre');
  if (!Object.hasOwn(CHARACTERS, character)) throw Error('Personaje desconocido');
  return { name, character, token: randomUUID(), socket: null };
}
function find(code) {
  const room = rooms.get(String(code ?? '').trim().toUpperCase());
  if (!room) throw Error('Sala no encontrada');
  return room;
}
export function createRoom(profile) {
  const host = player(profile);
  let code;
  do code = Array.from({ length: 5 }, () => ABC[randomInt(ABC.length)]).join(''); while (rooms.has(code));
  const room = { code, players: [host], game: null, starter: 0, rematch: [false, false] };
  rooms.set(code, room);
  return { room, seat: 0 };
}
export function joinRoom(code, profile) {
  const room = find(code);
  if (room.players.length > 1) throw Error('La sala está llena');
  room.players.push(player(profile));
  room.game = createGame(0);
  return { room, seat: 1 };
}
export function rejoin(code, token) {
  const room = find(code);
  const seat = room.players.findIndex(p => p.token === token);
  if (seat < 0) throw Error('Sala no encontrada');
  return { room, seat };
}
export function askRematch(room, seat) {
  if (room.game?.phase !== 'over') throw Error('La partida no ha terminado');
  room.rematch[seat] = true;
  if (room.rematch.every(Boolean)) {
    room.starter = 1 - room.starter;
    room.game = createGame(room.starter);
    room.rematch = [false, false];
  }
}
export const view = (room, seat) => ({
  code: room.code, seat, game: room.game, rematch: room.rematch,
  players: room.players.map(p => ({ name: p.name, character: p.character, online: !!p.socket })),
});
