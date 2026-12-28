import * as R from './rooms.js';
import { act } from './game.js';

const TAUNTS = ['splash', 'bubble', 'heart', 'sparkle'];

export function attach(io, ttl = 600_000) {
  const timers = new Map();
  const each = (room, event, data) => room.players.forEach((p, seat) => p.socket && io.to(p.socket).emit(event, data(seat)));
  const push = room => each(room, 'state', seat => R.view(room, seat));
  const drop = code => { clearTimeout(timers.get(code)); timers.delete(code); R.rooms.delete(code); };

  io.on('connection', socket => {
    const current = () => {
      const room = R.rooms.get(socket.data.code);
      const seat = room?.players.findIndex(p => p.socket === socket.id) ?? -1;
      if (seat < 0) throw Error('No estás en una sala');
      return { room, seat };
    };
    const release = () => {
      let here;
      try { here = current(); } catch { return; }
      const { room, seat } = here;
      room.players[seat].socket = null;
      push(room);
      if (room.players.every(p => !p.socket)) timers.set(room.code, setTimeout(() => drop(room.code), ttl).unref());
    };
    const enter = ({ room, seat }) => {
      release();
      clearTimeout(timers.get(room.code));
      const p = room.players[seat];
      p.socket = socket.id;
      socket.data.code = room.code;
      push(room);
      return { ok: true, code: room.code, token: p.token };
    };
    const on = (name, fn) => socket.on(name, (data, reply) => {
      let result;
      try { result = fn(data ?? {}) ?? { ok: true }; } catch (e) { result = { error: e.message }; }
      if (typeof reply === 'function') reply(result);
    });
    on('create', d => enter(R.createRoom(d)));
    on('join', d => enter(R.joinRoom(d.code, d)));
    on('rejoin', d => enter(R.rejoin(d.code, d.token)));
    on('act', d => {
      const { room, seat } = current();
      const next = room.game && act(room.game, seat, d.type, d.value);
      if (!next) throw Error('Ahora no puedes hacer eso');
      room.game = next;
      push(room);
    });
    on('rematch', () => { const { room, seat } = current(); R.askRematch(room, seat); push(room); });
    on('taunt', d => {
      const { room, seat } = current();
      if (TAUNTS.includes(d.type)) each(room, 'taunt', () => ({ type: d.type, seat }));
    });
    on('leave', () => {
      const { room, seat } = current();
      room.players[seat].socket = null;
      each(room, 'closed', () => null);
      drop(room.code);
    });
    socket.on('disconnect', release);
  });
}
