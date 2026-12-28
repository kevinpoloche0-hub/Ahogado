import { io } from 'socket.io-client';

const url = import.meta.env.VITE_SERVER_URL || (import.meta.env.DEV ? `http://${location.hostname}:3000` : location.origin);
export const socket = io(url, { reconnection: true, reconnectionAttempts: Infinity, timeout: 8000 });
export const OFFLINE = 'Sin conexión con el servidor';

export const send = (event, data = {}) => new Promise(resolve => {
  try {
    socket.timeout(8000).emit(event, data, (err, reply) => {
      resolve(err ? { error: OFFLINE } : (reply && typeof reply === 'object' ? reply : {}));
    });
  } catch {
    resolve({ error: OFFLINE });
  }
});
