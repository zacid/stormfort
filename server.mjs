// Hands out the game's files while working on it; players connect to each other directly. `node server.mjs` (PORT, default 8790)
import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = +(process.env.PORT ?? 8790), WEB = join(fileURLToPath(new URL('.', import.meta.url)), 'web');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary' };
const http = createServer((req, res) => {
  const end = (code, head = {}) => { res.writeHead(code, head); res.end(code === 200 ? undefined : String(code)); };
  if (req.method !== 'GET' && req.method !== 'HEAD') return end(405);
  let path; try { path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)); } catch { return end(400); }
  if (path === '/') path = '/index.html';
  if (path.includes('\0') || path.split('/').some(p => p.startsWith('.'))) return end(404);
  const file = join(WEB, path); let s; try { s = statSync(file); } catch { return end(404); } if (!s.isFile()) return end(404);
  const tag = `"${s.size}-${s.mtimeMs}"`, head = { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache', ETag: tag };
  if (req.headers['if-none-match'] === tag) { res.writeHead(304, head); return res.end(); }
  res.writeHead(200, { ...head, 'Content-Length': s.size }); if (req.method === 'HEAD') return res.end();
  createReadStream(file).on('error', () => res.destroy()).pipe(res);
});

http.listen(PORT, '0.0.0.0', () => console.log(`Stormfort on port ${PORT}`));
