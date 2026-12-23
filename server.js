const http = require('node:http');
const { randomBytes, createHmac, timingSafeEqual } = require('node:crypto');
const { readFile } = require('node:fs/promises');
const path = require('node:path');

const PORT = Number(process.env.PORT || 3000);
const PUBLIC_DIR = path.join(__dirname, 'public');
const TENANT_ID = process.env.TENANT_ID || 'local-demo';
const SIGNING_KEY = process.env.HONEYTOKEN_SIGNING_KEY || randomBytes(32).toString('hex');
const EPOCH_MS = 5 * 60 * 1000;
const sessions = new Map();
const events = [];
const usedTokens = new Set();

const json = (res, status, body) => {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json',
    'content-length': Buffer.byteLength(payload),
    'cache-control': 'no-store'
  });
  res.end(payload);
};

const contentType = (file) => ({
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8'
}[path.extname(file)] || 'application/octet-stream');

const parseCookies = (header = '') => Object.fromEntries(
  header.split(';').map((part) => part.trim().split('=', 2)).filter((pair) => pair[0])
);

const epoch = (time = Date.now()) => Math.floor(time / EPOCH_MS).toString(36).padStart(6, '0').slice(-6);

const signature = (sessionId, placementId, tokenEpoch) =>
  createHmac('sha256', SIGNING_KEY)
    .update(`${TENANT_ID}|${sessionId}|${placementId}|${tokenEpoch}`)
    .digest('hex')
    .slice(0, 8);

function mintToken(sessionId, placementId, tier) {
  const prefixes = { dom: 'diag', canvas: 'cfg', replay: 'sync' };
  const tokenEpoch = epoch();
  return `ht_${prefixes[placementId] || 'lab'}_${tier}_${tokenEpoch}_${signature(sessionId, placementId, tokenEpoch)}`;
}

function verifyToken(token, sessionId) {
  const match = /^ht_(?:diag|cfg|sync)_(d1|s2|r3)_([0-9a-z]{6})_([0-9a-f]{8})$/.exec(token || '');
  if (!match) return { valid: false, reason: 'malformed' };

  const [, , tokenEpoch, suppliedSignature] = match;
  const placements = { d1: 'dom', s2: 'canvas', r3: 'replay' };
  const placementId = placements[match[1]];
  const expectedSignature = signature(sessionId, placementId, tokenEpoch);
  const supplied = Buffer.from(suppliedSignature);
  const expected = Buffer.from(expectedSignature);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    return { valid: false, reason: 'signature' };
  }

  const currentEpoch = epoch();
  const previousEpoch = epoch(Date.now() - EPOCH_MS);
  if (tokenEpoch !== currentEpoch && tokenEpoch !== previousEpoch) {
    return { valid: false, reason: 'expired' };
  }
  return { valid: true, placementId, tier: match[1] };
}

function recordEvent(event) {
  const item = {
    id: randomBytes(8).toString('hex'),
    timestamp: new Date().toISOString(),
    ...event
  };
  events.unshift(item);
  if (events.length > 200) events.pop();
  return item;
}

function ensureSession(req, res) {
  const cookie = parseCookies(req.headers.cookie);
  let id = cookie.tripwire_session;
  if (!id || !sessions.has(id)) {
    id = randomBytes(24).toString('base64url');
    sessions.set(id, { createdAt: Date.now() });
    res.setHeader('set-cookie', `tripwire_session=${id}; HttpOnly; SameSite=Lax; Path=/; Max-Age=3600`);
  }
  return id;
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function serveStatic(reqUrl, res) {
  let requested = reqUrl.pathname === '/' ? '/index.html' : reqUrl.pathname;
  const file = path.normalize(requested).replace(/^(\.\.[/\\])+/, '');
  const fullPath = path.join(PUBLIC_DIR, file);
  if (!fullPath.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  try {
    const body = await readFile(fullPath);
    res.writeHead(200, { 'content-type': contentType(fullPath), 'cache-control': 'no-store' });
    res.end(reqUrl.method === 'HEAD' ? undefined : body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const sessionId = ensureSession(req, res);

  if (url.pathname === '/api/session' && req.method === 'GET') {
    const session = sessions.get(sessionId);
    session.tokens = {
      dom: mintToken(sessionId, 'dom', 'd1'),
      canvas: mintToken(sessionId, 'canvas', 's2'),
      replay: mintToken(sessionId, 'replay', 'r3')
    };
    return json(res, 200, { tenantId: TENANT_ID, epoch: epoch(), tokens: session.tokens });
  }

  if (url.pathname === '/api/events' && req.method === 'GET') {
    return json(res, 200, { events });
  }

  if (url.pathname === '/api/events' && req.method === 'POST') {
    const body = await readBody(req);
    if (!body || typeof body.channel !== 'string' || typeof body.token !== 'string') {
      return json(res, 400, { error: 'invalid_event' });
    }
    const verification = verifyToken(body.token, sessionId);
    if (!verification.valid) {
      recordEvent({ channel: body.channel, result: 'invalid', reason: verification.reason });
      return json(res, 400, { error: verification.reason });
    }
    recordEvent({
      channel: body.channel,
      placementId: verification.placementId,
      tier: verification.tier,
      result: 'observed',
      trusted: Boolean(body.isTrusted),
      reactionDeltaMs: Number.isFinite(body.reactionDeltaMs) ? body.reactionDeltaMs : null
    });
    return json(res, 200, { result: 'recorded' });
  }

  if (url.pathname === '/api/internal/v1/trap' && req.method === 'GET') {
    const token = url.searchParams.get('token') || '';
    const verification = verifyToken(token, sessionId);
    if (!verification.valid) {
      recordEvent({ channel: 'trap_endpoint', result: 'invalid', reason: verification.reason });
      return json(res, 403, { error: verification.reason });
    }

    const replayKey = `${sessionId}:${token}`;
    const replay = usedTokens.has(replayKey);
    usedTokens.add(replayKey);
    recordEvent({
      channel: 'trap_endpoint',
      placementId: verification.placementId,
      tier: verification.tier,
      result: replay ? 'replay' : 'trigger',
      replay
    });
    return json(res, 200, {
      status: replay ? 'already_observed' : 'trap_observed',
      synthetic: true,
      data: { rows: 0, note: 'Synthetic local demonstration payload' }
    });
  }

  if (req.method === 'GET' || req.method === 'HEAD') {
    url.method = req.method;
    return serveStatic(url, res);
  }
  return json(res, 404, { error: 'not_found' });
});

if (require.main === module) {
  server.listen(PORT, () => console.log(`UI honeytoken demo listening at http://localhost:${PORT}`));
}

module.exports = { server, mintToken, verifyToken, epoch };
