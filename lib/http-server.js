import http from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { AppError, isLoopbackHost, isSafeUploadPath, sensitiveSystemFolder } from './util.js';
import { createLogmothTracer } from './logmoth-trace.js';

const require = createRequire(import.meta.url);
const PKG = require('../package.json');
const VERSION = String(PKG.version || '');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');
const ASSET_DIR = path.join(PUBLIC_DIR, 'assets');

const STATIC_FILES = {
  '/': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/index.html': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/login.html': { file: 'login.html', type: 'text/html; charset=utf-8' },
  '/app.js': { file: 'app.js', type: 'application/javascript; charset=utf-8' },
  '/login.js': { file: 'login.js', type: 'application/javascript; charset=utf-8' },
  '/theme-init.js': { file: 'theme-init.js', type: 'application/javascript; charset=utf-8' },
  '/styles.css': { file: 'styles.css', type: 'text/css; charset=utf-8' },
  '/favicon.png': { file: 'favicon.png', type: 'image/png' }
};

// Uploads live inside the panel folder, so Node would inherit the panel's
// package.json ("type": "module") and a CommonJS upload would crash with
// "require is not defined". Every upload gets its own package.json.
function pickModuleType(fileName, content) {
  if (/\.mjs$/i.test(fileName)) return 'module';
  if (/\.cjs$/i.test(fileName)) return 'commonjs';
  const text = content.toString('utf8');
  const usesImport = /^\s*(import\s+[^(]|import\s*\(|export\s+(?:default|const|let|var|function|class|\{|\*))/m.test(text);
  const usesRequire = /\brequire\s*\(/.test(text);
  if (usesImport && !usesRequire) return 'module';
  return 'commonjs';
}

async function writeModuleManifest(directory, savedFiles, entry, entryContent) {
  if (savedFiles.some((file) => file.replace(/\\/g, '/') === 'package.json')) return;
  const content =
    entryContent instanceof Buffer
      ? entryContent
      : Buffer.from(await fs.readFile(path.join(directory, entry)));
  const manifest = { type: pickModuleType(entry, content) };
  await fs.writeFile(path.join(directory, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
}

const JS_FILE = /\.(?:c|m)?js$/i;
const PYTHON_FILE = /\.py$/i;
const SCRIPT_FILE = /\.(?:(?:c|m)?js|py)$/i;

// Picks the entry file inside a folder: Node.js first, then Python.
async function findEntryScript(directory) {
  for (const name of ['index.js', 'index.mjs', 'index.cjs', 'index.py']) {
    try {
      if ((await fs.stat(path.join(directory, name))).isFile()) {
        return { file: name, runtime: PYTHON_FILE.test(name) ? 'python' : 'node' };
      }
    } catch {
      // Keep looking.
    }
  }

  try {
    const pkg = JSON.parse(await fs.readFile(path.join(directory, 'package.json'), 'utf8'));
    if (typeof pkg.main === 'string' && pkg.main.trim()) {
      const target = path.resolve(directory, pkg.main.trim());
      if (target.startsWith(directory + path.sep)) {
        const candidates = [target, `${target}.js`, path.join(target, 'index.js')];
        for (const candidate of candidates) {
          try {
            if ((await fs.stat(candidate)).isFile()) {
              return {
                file: path.relative(directory, candidate).replace(/\\/g, '/'),
                runtime: 'node'
              };
            }
          } catch {
            // Next candidate.
          }
        }
      }
    }
  } catch {
    // No package.json, or it is not valid JSON.
  }

  return null;
}

const ASSET_TYPES = {
  '.woff2': 'font/woff2',
  '.json': 'application/json; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif'
};

const PUBLIC_AUTH_PATHS = new Set([
  '/login.html',
  '/login.js',
  '/theme-init.js',
  '/styles.css',
  '/favicon.png'
]);
const LOOPBACK_REDIRECT = '/login.html';

function sendJson(res, status, payload) {
  if (res.writableEnded) return;
  const body = Buffer.from(JSON.stringify(payload), 'utf8');
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function sendText(res, status, body, type = 'text/plain; charset=utf-8') {
  if (res.writableEnded) return;
  const buffer = Buffer.from(body, 'utf8');
  res.writeHead(status, {
    'Content-Type': type,
    'Content-Length': buffer.length,
    'Cache-Control': 'no-store'
  });
  res.end(buffer);
}

function redirect(res, location) {
  if (res.writableEnded) return;
  res.writeHead(302, { Location: location, 'Cache-Control': 'no-store' });
  res.end();
}

function parseCookieHeader(header = '') {
  const cookies = {};
  for (const part of String(header).split(';')) {
    const index = part.indexOf('=');
    if (index <= 0) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(value);
    } catch {
      cookies[key] = value;
    }
  }
  return cookies;
}

function constantTimeEqual(left, right) {
  const a = Buffer.from(String(left || ''), 'utf8');
  const b = Buffer.from(String(right || ''), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function readJsonBody(req, limit = 256 * 1024) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new AppError('حجم الطلب كبير جداً.', 413, 'BODY_TOO_LARGE');
    chunks.push(chunk);
  }
  if (chunks.length === 0) return {};
  const text = Buffer.concat(chunks).toString('utf8');
  if (!text.trim()) return {};
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('not an object');
    }
    return parsed;
  } catch {
    throw new AppError('صيغة JSON غير صالحة.', 400, 'BAD_JSON');
  }
}

function toPositiveInt(value, fallback, min, max) {
  if (value === null || value === undefined || String(value).trim() === '') return fallback;
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(number)));
}

export class PanelHttpServer {
  constructor(options) {
    this.configStore = options.configStore;
    this.manager = options.manager;
    this.config = options.configStore.config;
    this.loopbackOnly = isLoopbackHost(this.config.server.host);
    this.allowedHosts = new Set(
      (this.config.server.allowedHosts || []).map((host) => String(host).trim().toLowerCase())
    );
    this.onShutdownRequested = options.onShutdownRequested || (() => {});
    this.tracer = createLogmothTracer();

    this.authRequired = Boolean(this.config.server.password);
    this.sessionSecret = crypto.randomBytes(32);
    this.sessionToken = crypto
      .createHmac('sha256', this.sessionSecret)
      .update('node-host-panel-session-v1')
      .digest('base64url');

    this.loginAttempts = new Map();
    this.logBatch = new Map();
    // Short list of error events for the desktop tray app's Windows notifications.
    this.eventSeq = 0;
    this.recentEvents = [];
    this.logFlushTimer = null;
    this.shuttingDown = false;
    this.heartbeatTimer = null;
    this.lastCpuSample = null;
    this.lastCpuPercent = null;

    this.server = http.createServer((req, res) => {
      this._handleRequest(req, res).catch((error) => this._handleError(res, error));
    });

    this.wss = new WebSocketServer({
      noServer: true,
      maxPayload: 256 * 1024,
      perMessageDeflate: false
    });

    this.server.on('upgrade', (req, socket, head) => this._handleUpgrade(req, socket, head));
    this._wireManager();
    this._wireWebSocket();
    this._startHeartbeat();
  }

  get password() {
    return this.config.server.password;
  }

  get host() {
    return this.config.server.host;
  }

  get port() {
    return this.config.server.port;
  }

  async listen() {
    await new Promise((resolve, reject) => {
      const onError = (error) => {
        this.server.off('listening', onListening);
        reject(error);
      };
      const onListening = () => {
        this.server.off('error', onError);
        resolve();
      };
      this.server.once('error', onError);
      this.server.once('listening', onListening);
      this.server.listen(this.port, this.host);
    });

    const address = this.server.address();
    this.actualPort = typeof address === 'object' && address ? address.port : this.port;
    this._sampleCpuPercent();
    return this.actualPort;
  }

  _wireManager() {
    this.manager.on('project', (state) => {
      this.broadcast({ type: 'project', project: state });
    });

    this.manager.on('config', (payload) => {
      this.broadcast({
        type: 'config',
        config: payload.config,
        projects: payload.projects
      });
    });

    this.manager.on('log', ({ projectId, line }) => {
      if (!this._hasSubscriber(projectId)) return;
      let batch = this.logBatch.get(projectId);
      if (!batch) {
        batch = [];
        this.logBatch.set(projectId, batch);
      }
      batch.push(line);
      if (batch.length > 600) batch.splice(0, batch.length - 600);
      if (!this.logFlushTimer) {
        this.logFlushTimer = setTimeout(() => this._flushLogs(), 100);
        this.logFlushTimer.unref?.();
      }
    });

    this.manager.on('alert', (alert) => {
      this.broadcast({ type: 'alert', ...alert });
      if (alert.kind === 'limit' || alert.kind === 'restart') {
        this._recordEvent(alert.kind, alert.projectId, alert.message);
      }
    });

    this.manager.on('crash', (event) => {
      this.broadcast({
        type: 'alert',
        kind: 'crash',
        projectId: event.projectId,
        message: event.message
      });
      this._recordEvent('crash', event.projectId, event.message);
    });
  }

  _recordEvent(kind, projectId, message) {
    let title = projectId || 'EarthHost';
    try {
      const project = projectId ? this.manager.projects.get(projectId) : null;
      if (project && project.definition && project.definition.name) title = project.definition.name;
    } catch {
      // Keep the project id as the title.
    }
    this.eventSeq += 1;
    this.recentEvents.push({
      id: this.eventSeq,
      time: Date.now(),
      kind,
      projectId: projectId || '',
      title,
      message: String(message || '')
    });
    if (this.recentEvents.length > 50) this.recentEvents.shift();
  }

  _wireWebSocket() {
    this.wss.on('connection', (ws) => {
      ws.isAlive = true;
      ws.projectId = null;

      ws.on('pong', () => {
        ws.isAlive = true;
      });

      ws.on('message', (data) => {
        try {
          const message = JSON.parse(String(data));
          this._handleSocketMessage(ws, message);
        } catch {
          // Ignore malformed client messages; the panel only sends JSON.
        }
      });

      ws.on('error', () => {});

      this._send(ws, {
        type: 'hello',
        now: Date.now(),
        state: this.manager.getStates(),
        config: this.manager.configSnapshot(),
        authRequired: this.authRequired,
        intervalMs: this.config.monitor.intervalMs,
        version: VERSION
      });
    });
  }

  _handleSocketMessage(ws, message) {
    if (!message || typeof message !== 'object') return;

    if (message.type === 'ping') {
      this._send(ws, { type: 'pong', now: Date.now() });
      return;
    }

    if (message.type === 'unsubscribe') {
      ws.projectId = null;
      return;
    }

    if (message.type === 'subscribe') {
      const id = String(message.projectId || '');
      if (!this.manager.projects.has(id)) return;
      ws.projectId = id;
      this.logBatch.delete(id);
      const lines = this.manager.getLogs(id, this.config.logs.tailLines);
      this._send(ws, {
        type: 'logs',
        projectId: id,
        lines,
        reset: true
      });
      return;
    }

    if (message.type === 'tail') {
      const id = String(message.projectId || ws.projectId || '');
      if (!this.manager.projects.has(id)) return;
      const limit = toPositiveInt(message.lines, this.config.logs.tailLines, 1, 10000);
      this._send(ws, {
        type: 'logs',
        projectId: id,
        lines: this.manager.getLogs(id, limit),
        reset: true
      });
    }
  }

  _startHeartbeat() {
    this.heartbeatTimer = setInterval(() => {
      for (const ws of this.wss.clients) {
        if (ws.isAlive === false) {
          ws.terminate();
          continue;
        }
        ws.isAlive = false;
        try {
          ws.ping();
        } catch {
          ws.terminate();
        }
      }
    }, 30000);
    this.heartbeatTimer.unref?.();
  }

  _hasSubscriber(projectId) {
    for (const ws of this.wss.clients) {
      if (ws.readyState === WebSocket.OPEN && ws.projectId === projectId) return true;
    }
    return false;
  }

  _flushLogs() {
    this.logFlushTimer = null;
    if (this.logBatch.size === 0) return;

    for (const [projectId, lines] of this.logBatch) {
      if (lines.length === 0) continue;
      for (const ws of this.wss.clients) {
        if (ws.readyState !== WebSocket.OPEN || ws.projectId !== projectId) continue;
        if (ws.bufferedAmount > 2 * 1024 * 1024) continue;
        this._send(ws, { type: 'logs', projectId, lines });
      }
    }
    this.logBatch.clear();
  }

  _send(ws, payload) {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // The socket may have closed between the state check and send.
    }
  }

  broadcast(payload) {
    const data = JSON.stringify(payload);
    for (const ws of this.wss.clients) {
      if (ws.readyState !== WebSocket.OPEN) continue;
      if (ws.bufferedAmount > 4 * 1024 * 1024) continue;
      try {
        ws.send(data);
      } catch {
        // ignore broken sockets
      }
    }
  }

  broadcastShutdown(stopAll) {
    this.broadcast({ type: 'shutdown', stopAll: Boolean(stopAll), now: Date.now() });
  }

  _isAuthenticated(req) {
    if (!this.authRequired) return true;
    const cookies = parseCookieHeader(req.headers.cookie);
    return constantTimeEqual(cookies.panel_session, this.sessionToken);
  }

  _isSameOrigin(req) {
    const origin = req.headers.origin;
    if (!origin) return true;
    try {
      const parsed = new URL(origin);
      return parsed.host === req.headers.host;
    } catch {
      return false;
    }
  }

  // True when the Host header names only this machine (127.0.0.1, localhost
  // or [::1]), with or without a port. Blocks DNS rebinding attacks.
  _requestHostname(req) {
    const raw = String(req.headers.host || '').trim().toLowerCase();
    if (!raw) return '';
    if (raw.startsWith('[')) {
      const end = raw.indexOf(']');
      return end === -1 ? '' : raw.slice(0, end + 1);
    }
    const colon = raw.indexOf(':');
    return colon === -1 ? raw : raw.slice(0, colon);
  }

  _hasLoopbackHost(req) {
    return isLoopbackHost(this._requestHostname(req));
  }

  // Loopback names, or a domain listed in server.allowedHosts (for a reverse
  // proxy on the same machine).
  _isAllowedHost(req) {
    const hostname = this._requestHostname(req);
    if (!hostname) return false;
    if (isLoopbackHost(hostname)) return true;
    return this.allowedHosts.has(hostname.replace(/^\[|\]$/g, ''));
  }

  // Only a direct request from this machine with a loopback Host header counts
  // as local. Requests that carry proxy headers need a valid session.
  _sampleCpuPercent() {
    const cpus = os.cpus();
    if (!cpus.length) return null;
    let idle = 0;
    let total = 0;
    for (const cpu of cpus) {
      for (const value of Object.values(cpu.times)) total += value;
      idle += cpu.times.idle;
    }
    const previous = this.lastCpuSample;
    this.lastCpuSample = { idle, total };
    if (!previous) return this.lastCpuPercent;
    const totalDelta = total - previous.total;
    const idleDelta = idle - previous.idle;
    if (totalDelta <= 0) return this.lastCpuPercent;
    const percent = Math.min(100, Math.max(0, Math.round((1 - idleDelta / totalDelta) * 100)));
    this.lastCpuPercent = percent;
    return percent;
  }

  _collectWarnings(states) {
    const warnings = [];
    const server = this.config.server;
    if (!server.password) {
      warnings.push({ id: 'no-password', level: 'warning', code: 'NO_PASSWORD' });
    }
    if (!isLoopbackHost(server.host)) {
      warnings.push({ id: 'network', level: 'warning', code: 'NETWORK_EXPOSED', host: server.host });
    }
    if (server.password && this.loopbackOnly) {
      warnings.push({ id: 'events-local', level: 'info', code: 'EVENTS_LOCAL' });
    }
    if (server.allowedHosts && server.allowedHosts.length > 0) {
      warnings.push({
        id: 'allowed-hosts',
        level: 'info',
        code: 'ALLOWED_HOSTS',
        count: server.allowedHosts.length
      });
    }
    warnings.push({ id: 'run-folder', level: 'info', code: 'RUN_FOLDER_OPEN' });
    for (const state of states) {
      if (state.status === 'crashed') {
        warnings.push({
          id: `crashed:${state.id}`,
          level: 'critical',
          code: 'PROJECT_CRASHED',
          projectId: state.id,
          name: state.name
        });
      } else if (state.alert && state.alert.active) {
        warnings.push({
          id: `alert:${state.id}`,
          level: 'warning',
          code: 'PROJECT_ALERT',
          projectId: state.id,
          name: state.name,
          message: state.alert.message || ''
        });
      }
    }
    return warnings;
  }

  _systemSnapshot() {
    const states = this.manager.getStates();
    const server = this.config.server;
    const totalBytes = os.totalmem();
    const freeBytes = os.freemem();
    const usedBytes = totalBytes - freeBytes;
    const memory = process.memoryUsage();
    const cpus = os.cpus();
    const running = states.filter((s) => s.status === 'running' || s.status === 'starting').length;
    const crashed = states.filter((s) => s.status === 'crashed').length;
    const stopped = states.length - running - crashed;
    const uptimeSeconds = Math.round(process.uptime());
    const author = typeof PKG.author === 'string' ? PKG.author : PKG.author?.name || '';
    const repository = PKG.repository?.url ? String(PKG.repository.url).replace(/\.git$/, '') : '';

    return {
      ok: true,
      generatedAt: Date.now(),
      app: {
        name: 'EarthHost',
        packageName: PKG.name || 'earthhost',
        version: VERSION,
        description: PKG.description || '',
        license: PKG.license || '',
        author,
        repository,
        readme: PKG.homepage || (repository ? `${repository}#readme` : '')
      },
      runtime: {
        node: process.version,
        platform: process.platform,
        osRelease: os.release(),
        arch: process.arch,
        pid: process.pid,
        uptimeSeconds,
        startedAt: Date.now() - uptimeSeconds * 1000
      },
      system: {
        cpu: {
          cores: cpus.length,
          model: (cpus[0] && cpus[0].model) || '',
          usagePercent: this._sampleCpuPercent()
        },
        memory: {
          totalBytes,
          freeBytes,
          usedBytes,
          percent: totalBytes > 0 ? Math.round((usedBytes / totalBytes) * 100) : 0
        },
        process: {
          rssBytes: memory.rss,
          heapUsedBytes: memory.heapUsed,
          heapTotalBytes: memory.heapTotal
        }
      },
      server: {
        host: server.host,
        port: this.actualPort || server.port,
        localOnly: this.loopbackOnly,
        passwordRequired: Boolean(server.password),
        authRequired: this.authRequired,
        allowedHosts: [...(server.allowedHosts || [])],
        listening: Boolean(this.server.listening),
        wsClients: this.wss.clients.size
      },
      manager: {
        shuttingDown: Boolean(this.manager.shuttingDown),
        projects: { total: states.length, running, stopped, crashed }
      },
      warnings: this._collectWarnings(states),
      events: this.recentEvents.slice(-30)
    };
  }

  _isLocalRequest(req) {
    const headers = req.headers || {};
    if (
      headers['x-forwarded-for'] !== undefined ||
      headers['x-real-ip'] !== undefined ||
      headers.forwarded !== undefined
    ) {
      return false;
    }
    const address = req.socket && req.socket.remoteAddress;
    const localAddress =
      address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1';
    return localAddress && this._hasLoopbackHost(req);
  }

  _setSecurityHeaders(res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
        "img-src 'self' data:; connect-src 'self' ws: wss:; font-src 'self'; " +
        "object-src 'none'; base-uri 'none'; frame-ancestors 'none'"
    );
  }

  async _handleRequest(req, res) {
    this._setSecurityHeaders(res);

    if (this.loopbackOnly && !this._isAllowedHost(req)) {
      return sendText(res, 403, 'Host not allowed');
    }

    let url;
    try {
      url = new URL(req.url, 'http://127.0.0.1');
    } catch {
      return sendJson(res, 400, { error: 'رابط غير صالح.' });
    }

    const pathname = url.pathname;

    if (pathname.startsWith('/api/')) {
      return this._handleApi(req, res, url);
    }

    return this._handleStatic(req, res, pathname, url);
  }

  async _handleStatic(req, res, pathname, url) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return sendText(res, 405, 'Method not allowed');
    }

    const authed = this._isAuthenticated(req);
    const isPublicAsset = pathname.startsWith('/assets/');

    if (this.authRequired && !authed && !PUBLIC_AUTH_PATHS.has(pathname) && !isPublicAsset) {
      return redirect(res, LOOPBACK_REDIRECT);
    }

    if (this.authRequired && authed && pathname === '/login.html') {
      return redirect(res, '/');
    }
    if (!this.authRequired && pathname === '/login.html') {
      return redirect(res, '/');
    }

    if (pathname === '/' && url.searchParams.has('login')) {
      return redirect(res, '/');
    }

    if (pathname.startsWith('/assets/')) {
      return this._handleAsset(req, res, pathname);
    }

    const entry = STATIC_FILES[pathname];
    if (!entry) {
      return sendText(res, 404, 'Not found');
    }

    const filePath = path.join(PUBLIC_DIR, entry.file);
    try {
      const content = await fs.readFile(filePath);
      res.writeHead(200, {
        'Content-Type': entry.type,
        'Content-Length': content.length,
        'Cache-Control': 'no-store'
      });
      if (req.method === 'HEAD') return res.end();
      res.end(content);
    } catch (error) {
      if (error.code === 'ENOENT') return sendText(res, 404, 'Not found');
      throw error;
    }
  }

  async _handleAsset(req, res, pathname) {
    let decoded;
    try {
      decoded = decodeURIComponent(pathname);
    } catch {
      return sendText(res, 400, 'Bad request');
    }

    const relative = decoded.slice('/assets/'.length);
    if (!relative || relative.includes('\0')) return sendText(res, 404, 'Not found');

    const filePath = path.resolve(ASSET_DIR, relative);
    if (filePath !== ASSET_DIR && !filePath.startsWith(ASSET_DIR + path.sep)) {
      return sendText(res, 404, 'Not found');
    }

    const type = ASSET_TYPES[path.extname(filePath).toLowerCase()];
    if (!type) return sendText(res, 404, 'Not found');

    try {
      const content = await fs.readFile(filePath);
      res.writeHead(200, {
        'Content-Type': type,
        'Content-Length': content.length,
        'Cache-Control': type === 'font/woff2' ? 'public, max-age=86400' : 'no-store'
      });
      if (req.method === 'HEAD') return res.end();
      res.end(content);
    } catch (error) {
      if (error.code === 'ENOENT' || error.code === 'EISDIR') return sendText(res, 404, 'Not found');
      throw error;
    }
  }

  async _handleApi(req, res, url) {
    const pathname = url.pathname;

    if (pathname === '/api/health' && req.method === 'GET') {
      return sendJson(res, 200, {
        ok: true,
        uptimeSeconds: Math.round(process.uptime()),
        now: Date.now()
      });
    }

    // Local error feed for Windows notifications in the desktop app.
    if (pathname === '/api/events' && req.method === 'GET') {
      if (this.authRequired && !this._isAuthenticated(req) && !this._isLocalRequest(req)) {
        return sendJson(res, 401, { error: 'يلزم تسجيل الدخول.', login: true });
      }
      const sinceText = url.searchParams.get('since');
      if (sinceText === null || sinceText === '') {
        return sendJson(res, 200, { ok: true, lastId: this.eventSeq, events: [] });
      }
      const since = Number(sinceText);
      const events =
        Number.isFinite(since) && since < this.eventSeq
          ? this.recentEvents.filter((event) => event.id > since)
          : [];
      return sendJson(res, 200, { ok: true, lastId: this.eventSeq, events });
    }

    if (pathname === '/api/login' && req.method === 'POST') {
      if (!this._isSameOrigin(req)) {
        return sendJson(res, 403, { error: 'طلب غير مسموح من مصدر مختلف.' });
      }
      return this._handleLogin(req, res);
    }

    if (pathname === '/api/logout' && req.method === 'POST') {
      if (!this._isSameOrigin(req)) {
        return sendJson(res, 403, { error: 'طلب غير مسموح من مصدر مختلف.' });
      }
      res.setHeader('Set-Cookie', 'panel_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
      return sendJson(res, 200, { ok: true });
    }

    if (!this._isAuthenticated(req)) {
      return sendJson(res, 401, { error: 'يلزم تسجيل الدخول.', login: true });
    }

    if (req.method !== 'GET' && !this._isSameOrigin(req)) {
      return sendJson(res, 403, { error: 'طلب غير مسموح من مصدر مختلف.' });
    }

    if (pathname === '/api/state' && req.method === 'GET') {
      return sendJson(res, 200, {
        state: this.manager.getStates(),
        config: this.manager.configSnapshot(),
        intervalMs: this.config.monitor.intervalMs,
        version: VERSION
      });
    }

    if (pathname === '/api/system' && req.method === 'GET') {
      return sendJson(res, 200, this._systemSnapshot());
    }

    if (pathname === '/api/shutdown' && req.method === 'POST') {
      return this._handleShutdownRequest(req, res);
    }

    if (pathname === '/api/projects' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const project = this.manager.addProject(body);
      return sendJson(res, 201, { ok: true, project: project.configSnapshot(), state: project.state });
    }

    if (pathname === '/api/run-folder' && req.method === 'POST') {
      return this._handleRunFolder(req, res);
    }

    if (pathname === '/api/uploads' && req.method === 'POST') {
      return this._handleUpload(req, res);
    }

    const actionAllMatch = /^\/api\/actions\/(start-all|stop-all|restart-all)$/.exec(pathname);
    if (actionAllMatch && req.method === 'POST') {
      const states = await this.manager.actionAll(actionAllMatch[1]);
      return sendJson(res, 200, { ok: true, state: states });
    }

    const projectActionMatch = /^\/api\/projects\/([^/]+)\/(start|stop|restart)$/.exec(pathname);
    if (projectActionMatch && req.method === 'POST') {
      const id = decodeURIComponent(projectActionMatch[1]);
      const action = projectActionMatch[2];
      const requestId = crypto.randomUUID();
      const startedAt = Date.now();
      let traceStatus = 'ok';
      try {
        let state;
        if (action === 'start') state = await this.manager.start(id);
        else if (action === 'stop') state = await this.manager.stop(id);
        else state = await this.manager.restart(id);
        return sendJson(res, 200, { ok: true, state });
      } catch (error) {
        traceStatus = 'error';
        throw error;
      } finally {
        // Opt-in trace only: LOGMOTH_INSTANCE_URL and LOGMOTH_INGEST_KEY control it.
        // record() only enqueues, so logging never waits in the request path.
        this.tracer.record({
          requestId,
          operation: `project.${action}`,
          status: traceStatus,
          durationMs: Date.now() - startedAt,
          summary: `project ${action} ${traceStatus === 'ok' ? 'completed' : 'failed'}`,
          steps: [`action=${action}`, `status=${traceStatus}`]
        });
      }
    }

    const projectLogsMatch = /^\/api\/projects\/([^/]+)\/logs$/.exec(pathname);
    if (projectLogsMatch && req.method === 'GET') {
      const id = decodeURIComponent(projectLogsMatch[1]);
      const limit = toPositiveInt(url.searchParams.get('lines'), this.config.logs.tailLines, 1, 10000);
      return sendJson(res, 200, {
        ok: true,
        projectId: id,
        lines: this.manager.getLogs(id, limit)
      });
    }
    if (projectLogsMatch && req.method === 'DELETE') {
      const id = decodeURIComponent(projectLogsMatch[1]);
      this.manager.clearLogs(id);
      this.logBatch.delete(id);
      return sendJson(res, 200, { ok: true, projectId: id });
    }

    const projectConfigMatch = /^\/api\/projects\/([^/]+)\/config$/.exec(pathname);
    if (projectConfigMatch && req.method === 'GET') {
      const id = decodeURIComponent(projectConfigMatch[1]);
      return sendJson(res, 200, { ok: true, project: this.manager.getProjectConfig(id) });
    }

    const projectMatch = /^\/api\/projects\/([^/]+)$/.exec(pathname);
    if (projectMatch) {
      const id = decodeURIComponent(projectMatch[1]);
      if (req.method === 'PUT') {
        const body = await readJsonBody(req);
        const project = await this.manager.updateProject(id, body);
        return sendJson(res, 200, {
          ok: true,
          project: project.configSnapshot(),
          state: project.state
        });
      }
      if (req.method === 'DELETE') {
        const result = await this.manager.deleteProject(id);
        return sendJson(res, 200, { ok: true, ...result });
      }
    }

    return sendJson(res, 404, { error: 'المسار غير موجود.' });
  }

  // Adds a folder that already exists on this PC and starts its entry file
  // right away, like running "node index" inside that folder.
  async _handleRunFolder(req, res) {
    const body = await readJsonBody(req);
    const raw = String(body.path || '').trim().replace(/^"|"$/g, '');
    if (!raw) throw new AppError('اكتب مسار المجلد.', 400, 'BAD_PATH');

    if (!this.manager.canStartAnother()) {
      throw new AppError(
        `تم الوصول إلى الحد الأقصى للمشاريع العاملة (${this.manager.maxRunningProjects()}). أوقف مشروعاً أولاً.`,
        409,
        'MAX_RUNNING'
      );
    }

    const directory = path.resolve(this.manager.configDir, raw);
    const sensitive = sensitiveSystemFolder(directory);
    if (sensitive && !this.config.limits?.allowSystemFolders) {
      throw new AppError(
        `المجلد «${sensitive}» ضمن مجلدات النظام الحساسة ولا يُسمح بتشغيله افتراضياً. فعّل limits.allowSystemFolders في config.json إن أردت السماح.`,
        403,
        'SYSTEM_FOLDER'
      );
    }
    let info;
    try {
      info = await fs.stat(directory);
    } catch {
      throw new AppError('المسار غير موجود.', 404, 'PATH_NOT_FOUND');
    }
    if (!info.isDirectory()) {
      throw new AppError('المسار ليس مجلداً.', 400, 'NOT_A_FOLDER');
    }

    const entry = await findEntryScript(directory);
    if (!entry) {
      throw new AppError('لا يوجد ملف index.js أو index.mjs أو index.py في المجلد.', 400, 'NO_SCRIPT');
    }

    const baseName = path.basename(directory) || 'project';
    let id =
      baseName
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 32) || 'project';
    if (this.manager.projects.has(id)) {
      id = `${id.slice(0, 28)}-${crypto.randomBytes(2).toString('hex')}`;
    }

    const project = this.manager.addProject({
      name: baseName.slice(0, 120),
      id,
      runtime: entry.runtime,
      script: entry.file,
      cwd: directory,
      autoStart: true
    });

    let state = project.state;
    try {
      state = await this.manager.start(project.id);
    } catch (error) {
      project.addLog('system', `تعذر التشغيل: ${error.message}`);
    }

    return sendJson(res, 201, { ok: true, project: project.configSnapshot(), state });
  }

  // Saves one script into uploads/<name>-<id>/ and returns its folder,
  // so the panel can start it right away.
  async _handleUpload(req, res) {
    const body = await readJsonBody(req, 24 * 1024 * 1024);

    if (Array.isArray(body.files)) {
      return this._handleFolderUpload(res, body);
    }

    const name = path.basename(String(body.name || '').trim());
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]*\.(?:(?:c|m)?js|py)$/i.test(name)) {
      throw new AppError('اختر ملف Node.js ‎(.js أو .mjs أو .cjs) أو Python ‎(.py).', 400, 'BAD_UPLOAD_NAME');
    }
    if (typeof body.data !== 'string' || !body.data) {
      throw new AppError('الملف فارغ.', 400, 'EMPTY_UPLOAD');
    }

    const content = Buffer.from(body.data, 'base64');
    if (content.length === 0) {
      throw new AppError('الملف فارغ.', 400, 'EMPTY_UPLOAD');
    }
    if (content.length > 5 * 1024 * 1024) {
      throw new AppError('أقصى حجم للملف 5 MB.', 413, 'UPLOAD_TOO_LARGE');
    }

    const base =
      name
        .replace(SCRIPT_FILE, '')
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 24) || 'app';
    const folder = `${base}-${crypto.randomBytes(3).toString('hex')}`;
    const directory = path.join(this.manager.configDir, 'uploads', folder);
    const runtime = PYTHON_FILE.test(name) ? 'python' : 'node';

    await fs.mkdir(directory, { recursive: true });
    await fs.writeFile(path.join(directory, name), content, { flag: 'wx' });
    if (runtime === 'node') {
      await writeModuleManifest(directory, [name], name, content);
    }

    return sendJson(res, 201, { ok: true, file: name, cwd: `uploads/${folder}`, runtime });
  }

  // Copies a chosen project folder into uploads/ and finds its entry script.
  async _handleFolderUpload(res, body) {
    if (body.files.length === 0) {
      throw new AppError('المجلد فارغ.', 400, 'EMPTY_UPLOAD');
    }
    if (body.files.length > 80) {
      throw new AppError('أقصى عدد ملفات 80.', 413, 'UPLOAD_TOO_MANY');
    }

    const base =
      String(body.name || 'project')
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 24) || 'project';
    const folder = `${base}-${crypto.randomBytes(3).toString('hex')}`;
    const directory = path.join(this.manager.configDir, 'uploads', folder);
    const saved = [];
    let total = 0;

    for (const entry of body.files) {
      const relative = String(entry?.path || entry?.name || '').replace(/\\/g, '/');
      if (!relative || !isSafeUploadPath(relative)) {
        throw new AppError(`اسم الملف غير صالح: ${relative || '(فارغ)'}`, 400, 'BAD_UPLOAD_PATH');
      }

      const content = Buffer.from(String(entry?.data || ''), 'base64');
      total += content.length;
      if (total > 15 * 1024 * 1024) {
        throw new AppError('حجم المجلد أكبر من 15 MB.', 413, 'UPLOAD_TOO_LARGE');
      }

      const target = path.join(directory, relative);
      if (!target.startsWith(directory + path.sep)) continue;

      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, content);
      saved.push(relative);
    }

    const jsScripts = saved.filter((file) => JS_FILE.test(file));
    const pyScripts = saved.filter((file) => PYTHON_FILE.test(file));
    const entry =
      jsScripts.find((file) => /^index\.(?:c|m)?js$/i.test(file)) ||
      pyScripts.find((file) => /^index\.py$/i.test(file)) ||
      jsScripts.find((file) => /(^|\/)index\.(?:c|m)?js$/i.test(file)) ||
      pyScripts.find((file) => /(^|\/)index\.py$/i.test(file)) ||
      jsScripts[0] ||
      pyScripts[0];

    if (!entry) {
      throw new AppError('لا يوجد ملف JavaScript أو Python في المجلد.', 400, 'NO_SCRIPT');
    }

    const runtime = PYTHON_FILE.test(entry) ? 'python' : 'node';
    if (runtime === 'node') {
      await writeModuleManifest(directory, saved, entry);
    }

    return sendJson(res, 201, {
      ok: true,
      file: entry,
      cwd: `uploads/${folder}`,
      runtime,
      count: saved.length
    });
  }

  async _handleLogin(req, res) {
    if (!this.authRequired) {
      return sendJson(res, 200, { ok: true, redirect: '/' });
    }

    const ip = req.socket.remoteAddress || 'local';
    const now = Date.now();
    const record = this.loginAttempts.get(ip) || { count: 0, resetAt: now + 5 * 60 * 1000 };
    if (now > record.resetAt) {
      record.count = 0;
      record.resetAt = now + 5 * 60 * 1000;
    }
    if (record.count >= 12) {
      return sendJson(res, 429, { error: 'محاولات كثيرة. حاول بعد بضع دقائق.' });
    }

    const body = await readJsonBody(req);
    const password = typeof body.password === 'string' ? body.password : '';
    if (!constantTimeEqual(password, this.password)) {
      record.count += 1;
      this.loginAttempts.set(ip, record);
      return sendJson(res, 401, { error: 'كلمة المرور غير صحيحة.' });
    }

    this.loginAttempts.delete(ip);
    const cookie = [
      `panel_session=${encodeURIComponent(this.sessionToken)}`,
      'HttpOnly',
      'SameSite=Strict',
      'Path=/',
      'Max-Age=604800'
    ].join('; ');
    res.setHeader('Set-Cookie', cookie);
    return sendJson(res, 200, { ok: true, redirect: '/' });
  }

  async _handleShutdownRequest(req, res) {
    if (this.shuttingDown) {
      return sendJson(res, 409, { error: 'الخادم في طور الإغلاق بالفعل.' });
    }

    const body = await readJsonBody(req);
    const stopAll = body.stopAll !== false;

    if (!stopAll) {
      return sendJson(res, 200, {
        ok: true,
        keptRunning: true,
        message: 'المدير والمشاريع ستبقى تعمل في الخلفية.'
      });
    }

    this.shuttingDown = true;
    sendJson(res, 200, { ok: true, stopping: true });
    setTimeout(() => {
      this.onShutdownRequested('api');
    }, 120).unref?.();
  }

  _handleUpgrade(req, socket, head) {
    let url;
    try {
      url = new URL(req.url, 'http://127.0.0.1');
    } catch {
      socket.destroy();
      return;
    }

    if (url.pathname !== '/ws') {
      socket.destroy();
      return;
    }

    if (this.loopbackOnly && !this._isAllowedHost(req)) {
      socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    if (!this._isAuthenticated(req) || !this._isSameOrigin(req)) {
      socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    this.wss.handleUpgrade(req, socket, head, (ws) => {
      this.wss.emit('connection', ws, req);
    });
  }

  _handleError(res, error) {
    if (res.writableEnded) return;
    if (error instanceof AppError) {
      return sendJson(res, error.status, { error: error.message, code: error.code });
    }
    console.error('[http]', error);
    return sendJson(res, 500, { error: 'خطأ داخلي في الخادم.' });
  }

  async close() {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    if (this.logFlushTimer) clearTimeout(this.logFlushTimer);
    this.heartbeatTimer = null;
    this.logFlushTimer = null;

    for (const ws of this.wss.clients) {
      try {
        ws.close(1001, 'server shutdown');
      } catch {
        ws.terminate();
      }
    }

    await new Promise((resolve) => {
      this.wss.close(() => resolve());
      setTimeout(() => {
        for (const ws of this.wss.clients) ws.terminate();
        resolve();
      }, 1000).unref?.();
    });

    await new Promise((resolve) => {
      if (!this.server.listening) return resolve();
      this.server.close(() => resolve());
      this.server.closeAllConnections?.();
      setTimeout(resolve, 1500).unref?.();
    });

    try {
      await this.tracer.close({ timeoutMs: 2000 });
    } catch {
      // Trace flushing is best-effort and never blocks shutdown.
    }
  }
}
