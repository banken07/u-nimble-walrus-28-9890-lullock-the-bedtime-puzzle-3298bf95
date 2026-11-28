// Lullock — serve.ts
// A tiny static server for trying the app locally: serve game/ and open
// index.html in desktop Chrome. No build step, no network, nothing installed.
//   node --experimental-strip-types serve.ts [port]
// Defaults to port 8471.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname } from 'node:path';

const PORT = Number(process.argv[2] || 8471);
const GAME_DIR = new URL('./game/', import.meta.url).pathname;

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url || '/', 'http://localhost');
    let path = decodeURIComponent(url.pathname);
    if (path === '/') path = '/index.html';
    if (path.includes('..')) {
      response.writeHead(400);
      response.end('bad path');
      return;
    }
    const file = await readFile(join(GAME_DIR, path));
    response.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' });
    response.end(file);
  } catch {
    response.writeHead(404);
    response.end('not found');
  }
});

server.listen(PORT, () => {
  console.log(`Lullock serves game/ at http://localhost:${PORT}/`);
});
