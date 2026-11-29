// Tumbleworks dev server (Node 22, standard library only).
// Serves game/ on http://localhost:8080 so the game can be played locally
// with no build step. Usage: `node serve.ts [--port 8080]`.
import { createReadStream } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('./game', import.meta.url)));
const args = process.argv.slice(2);
const portArg = args.indexOf('--port');
const wanted = portArg === -1 ? 8080 : Number(args[portArg + 1]);
const port = Number.isInteger(wanted) && wanted > 0 && wanted < 65536 ? wanted : 8080;

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
};

createServer((req, res) => {
  const raw = (req.url ?? '/').split('?')[0];
  let path = normalize(join(root, decodeURIComponent(raw)));
  if (path.length > 1 && path.endsWith(sep)) path = path.slice(0, -1);
  if (path !== root && !path.startsWith(root + sep)) {
    res.writeHead(403);
    res.end('forbidden');
    return;
  }
  const file = path === root ? join(root, 'index.html') : path;
  const stream = createReadStream(file);
  stream.on('error', () => {
    if (!res.headersSent) {
      res.writeHead(404);
      res.end('not found');
    } else {
      res.end();
    }
  });
  stream.on('open', () => {
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    stream.pipe(res);
  });
}).listen(port, () => console.log(`Tumbleworks on http://localhost:${port}`));
