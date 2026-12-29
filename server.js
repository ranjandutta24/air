// Production server for "What's Flying Over Me?" — zero dependencies (Node 22+).
//   npm run build && node server.js       → http://localhost:4300
// Serves the built Angular app and proxies /api/* to the flight data sources,
// which the browser can't call directly because of CORS.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = +(process.env.PORT || 4300);
const ROOT = path.join(__dirname, 'dist', 'skywatch', 'browser');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const FR24_HEADERS = { 'User-Agent': UA, Origin: 'https://www.flightradar24.com', Referer: 'https://www.flightradar24.com/', Accept: 'application/json' };

const ROUTES = [
  { prefix: '/api/fr24/feed', target: 'https://data-cloud.flightradar24.com/zones/fcgi/feed.js', headers: FR24_HEADERS },
  { prefix: '/api/fr24/details', target: 'https://data-live.flightradar24.com/clickhandler/', headers: FR24_HEADERS },
  { prefix: '/api/adsb', target: 'https://api.adsb.lol', headers: { 'User-Agent': 'whats-flying-over-me/1.0', Accept: 'application/json' } },
];

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.txt': 'text/plain' };

// tiny in-memory cache so many open tabs don't hammer the upstream APIs
const cache = new Map();
const TTL_MS = 4000;

async function proxy(req, res, route) {
  const url = new URL(req.url, 'http://x');
  const rest = url.pathname.slice(route.prefix.length);
  const upstream = route.target + rest + url.search;
  const hit = cache.get(upstream);
  if (hit && Date.now() - hit.at < TTL_MS) return send(res, hit.status, hit.body, hit.type);
  try {
    const r = await fetch(upstream, { headers: route.headers, signal: AbortSignal.timeout(12000) });
    const body = Buffer.from(await r.arrayBuffer());
    const type = r.headers.get('content-type') || 'application/json';
    if (r.ok) cache.set(upstream, { at: Date.now(), status: r.status, body, type });
    send(res, r.status, body, type);
  } catch (e) {
    send(res, 502, JSON.stringify({ error: String(e.message || e) }), 'application/json');
  }
  if (cache.size > 500) for (const [k, v] of cache) if (Date.now() - v.at > TTL_MS) cache.delete(k);
}

function send(res, status, body, type) {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(body);
}

function serveStatic(req, res) {
  const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = path.normalize(path.join(ROOT, pathname));
  if (!file.startsWith(ROOT)) return send(res, 403, 'Forbidden', 'text/plain');
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(ROOT, 'index.html');
  if (!fs.existsSync(file)) return send(res, 500, 'Build not found — run "npm run build" first.', 'text/plain');
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}

http.createServer((req, res) => {
  const route = ROUTES.find((r) => req.url === r.prefix || req.url.startsWith(r.prefix + '/') || req.url.startsWith(r.prefix + '?'));
  if (route) return proxy(req, res, route);
  serveStatic(req, res);
}).listen(PORT, () => console.log(`What's Flying Over Me? → http://localhost:${PORT}`));
