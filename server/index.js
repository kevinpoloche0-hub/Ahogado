import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { Server } from 'socket.io';
import { attach } from './handlers.js';

const dist = resolve(import.meta.dirname, '../dist');
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.wav': 'audio/wav',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
};

const http = createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { allow: 'GET, HEAD' });
    return res.end('Método no permitido');
  }

  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = resolve(dist, pathname === '/' ? 'index.html' : `.${pathname}`);
    if (file !== dist && !file.startsWith(dist + sep)) throw Error('Ruta fuera de dist');

    const info = await stat(file);
    if (!info.isFile()) throw Error('No es un archivo');
    const extension = extname(file);
    const isVideo = extension === '.mp4' || extension === '.webm';
    const cache = extension === '.html' ? 'no-cache'
      : pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable'
      : 'public, max-age=3600';
    const headers = {
      'content-type': types[extension] ?? 'application/octet-stream',
      'cache-control': cache,
      'x-content-type-options': 'nosniff',
      'content-length': info.size,
    };
    if (isVideo) headers['accept-ranges'] = 'bytes';

    if (req.method === 'HEAD') {
      res.writeHead(200, headers);
      return res.end();
    }

    const range = isVideo ? req.headers.range : null;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match || (!match[1] && !match[2])) {
        res.writeHead(416, { 'content-range': `bytes */${info.size}` });
        return res.end();
      }
      let start = match[1] ? Number(match[1]) : Math.max(0, info.size - Number(match[2]));
      let end = match[2] && match[1] ? Number(match[2]) : info.size - 1;
      if (!match[1]) end = info.size - 1;
      if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start >= info.size || end < start) {
        res.writeHead(416, { 'content-range': `bytes */${info.size}` });
        return res.end();
      }
      end = Math.min(end, info.size - 1);
      headers['content-range'] = `bytes ${start}-${end}/${info.size}`;
      headers['content-length'] = end - start + 1;
      res.writeHead(206, headers);
      return createReadStream(file, { start, end }).pipe(res);
    }

    res.writeHead(200, headers);
    createReadStream(file).pipe(res);
  } catch {
    if (!res.headersSent) { res.writeHead(404); res.end('AHOGADO: servidor activo'); }
    else res.destroy();
  }
});

const origin = process.env.CORS_ORIGIN;
const allowedOrigins = origin && origin !== '*' ? origin.split(',').map(value => value.trim()).filter(Boolean) : '*';
attach(new Server(http, { cors: { origin: allowedOrigins }, maxHttpBufferSize: 1e4 }));
const port = process.env.PORT || 3000;
http.listen(port, () => console.log(`AHOGADO en el puerto ${port}`));
