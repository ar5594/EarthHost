import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import http from 'node:http';
import { WebSocket } from 'ws';
import { ConfigStore } from '../lib/config-store.js';
import { ProjectManager } from '../lib/manager.js';
import { PanelHttpServer } from '../lib/http-server.js';

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

function request(port, options = {}) {
  const { method = 'GET', path: reqPath = '/', headers = {}, body } = options;
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? null : Buffer.from(JSON.stringify(body), 'utf8');
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method,
        path: reqPath,
        headers: {
          ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': payload.length } : {}),
          ...headers
        }
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let json = null;
          try {
            json = JSON.parse(text);
          } catch {
            // Not JSON.
          }
          resolve({ status: res.statusCode, headers: res.headers, body: text, json });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function rawUpgrade(port, host) {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host: '127.0.0.1' }, () => {
      socket.write(
        'GET /ws HTTP/1.1\r\n' +
          `Host: ${host}\r\n` +
          'Connection: Upgrade\r\n' +
          'Upgrade: websocket\r\n' +
          'Sec-WebSocket-Version: 13\r\n' +
          'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n'
      );
    });
    let data = '';
    const done = () => {
      socket.destroy();
      resolve(data);
    };
    socket.on('data', (chunk) => {
      data += chunk.toString('latin1');
      if (data.includes('\r\n\r\n')) done();
    });
    socket.on('error', () => resolve(data));
    socket.setTimeout(3000, done);
  });
}

function wsFirstMessage(port, host) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers: { Host: host } });
    const timer = setTimeout(() => {
      ws.terminate();
      reject(new Error('WebSocket timeout'));
    }, 3000);
    ws.on('message', (data) => {
      clearTimeout(timer);
      ws.close();
      resolve(JSON.parse(String(data)));
    });
    ws.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

async function waitFor(check, timeoutMs = 5000) {
  const started = Date.now();
  for (;;) {
    const value = await check();
    if (value) return value;
    if (Date.now() - started > timeoutMs) throw new Error('waitFor timeout');
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

async function createPanel(options = {}) {
  const { password = '', server = {} } = options;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'earthhost-test-'));
  const scriptDir = path.join(dir, 'app');
  fs.mkdirSync(scriptDir, { recursive: true });
  fs.writeFileSync(
    path.join(scriptDir, 'index.js'),
    "for (let i = 1; i <= 200; i += 1) console.log('line ' + i);\nsetInterval(() => {}, 1000);\n"
  );
  const port = await freePort();
  const config = {
    server: { host: '127.0.0.1', port, password, ...server },
    logs: { directory: path.join(dir, 'logs'), tailLines: 100 },
    projects: [{ id: 'demo', name: 'Demo', script: 'index.js', cwd: scriptDir }]
  };
  const configPath = path.join(dir, 'config.json');
  fs.writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);

  const store = new ConfigStore(configPath);
  const manager = new ProjectManager(store);
  const panel = new PanelHttpServer({ configStore: store, manager });
  await panel.listen();

  const close = async () => {
    await manager.close();
    await panel.close();
    fs.rmSync(dir, { recursive: true, force: true });
  };
  return { dir, configPath, port, store, manager, panel, close };
}

test('DNS rebinding: non-local Host is rejected on HTTP and WebSocket', async () => {
  const ctx = await createPanel();
  try {
    const evil = await request(ctx.port, { path: '/api/health', headers: { Host: 'evil.example' } });
    assert.equal(evil.status, 403);

    const evilRoot = await request(ctx.port, {
      path: '/',
      headers: { Host: `evil.example:${ctx.port}` }
    });
    assert.equal(evilRoot.status, 403);

    const evilApi = await request(ctx.port, {
      method: 'POST',
      path: '/api/actions/start-all',
      headers: { Host: 'evil.example' },
      body: {}
    });
    assert.equal(evilApi.status, 403);

    for (const host of [`127.0.0.1:${ctx.port}`, `localhost:${ctx.port}`, `[::1]:${ctx.port}`]) {
      const ok = await request(ctx.port, { path: '/api/health', headers: { Host: host } });
      assert.equal(ok.status, 200, `Host ${host}`);
    }

    const upgradeEvil = await rawUpgrade(ctx.port, `evil.example:${ctx.port}`);
    assert.match(upgradeEvil, /^HTTP\/1\.1 403/);

    const hello = await wsFirstMessage(ctx.port, `127.0.0.1:${ctx.port}`);
    assert.equal(hello.type, 'hello');

    const helloLocalhost = await wsFirstMessage(ctx.port, `localhost:${ctx.port}`);
    assert.equal(helloLocalhost.type, 'hello');
  } finally {
    await ctx.close();
  }
});

test('invalid project update does not stop the project or change config.json', async () => {
  const ctx = await createPanel();
  try {
    const started = await request(ctx.port, {
      method: 'POST',
      path: '/api/projects/demo/start',
      body: {}
    });
    assert.equal(started.status, 200);
    await waitFor(async () => {
      const res = await request(ctx.port, { path: '/api/state' });
      const demo = res.json.state.find((item) => item.id === 'demo');
      return demo && demo.status === 'running' && demo.pid ? demo : null;
    });

    const before = fs.readFileSync(ctx.configPath, 'utf8');
    const bad = await request(ctx.port, {
      method: 'PUT',
      path: '/api/projects/demo',
      body: { name: '   ' }
    });
    assert.equal(bad.status, 400);

    const after = fs.readFileSync(ctx.configPath, 'utf8');
    assert.equal(after, before);

    const state = await request(ctx.port, { path: '/api/state' });
    const demo = state.json.state.find((item) => item.id === 'demo');
    assert.equal(demo.status, 'running');
    assert.ok(demo.pid);

    // A valid update still works and keeps the project running.
    const good = await request(ctx.port, {
      method: 'PUT',
      path: '/api/projects/demo',
      body: { name: 'Demo Renamed', script: 'index.js', cwd: path.join(ctx.dir, 'app') }
    });
    assert.equal(good.status, 200);
    assert.equal(good.json.project.name, 'Demo Renamed');
    const afterGood = await waitFor(async () => {
      const res = await request(ctx.port, { path: '/api/state' });
      const item = res.json.state.find((entry) => entry.id === 'demo');
      return item && item.status === 'running' && item.name === 'Demo Renamed' ? item : null;
    });
    assert.ok(afterGood.pid);
  } finally {
    await ctx.close();
  }
});

test('GET logs without lines returns logs.tailLines lines', async () => {
  const ctx = await createPanel();
  try {
    await request(ctx.port, { method: 'POST', path: '/api/projects/demo/start', body: {} });
    await waitFor(async () => {
      const res = await request(ctx.port, { path: '/api/projects/demo/logs?lines=100' });
      return res.json && res.json.lines.length === 100 ? res : null;
    });

    const missing = await request(ctx.port, { path: '/api/projects/demo/logs' });
    assert.equal(missing.status, 200);
    assert.equal(missing.json.lines.length, 100);

    const empty = await request(ctx.port, { path: '/api/projects/demo/logs?lines=' });
    assert.equal(empty.json.lines.length, 100);

    const five = await request(ctx.port, { path: '/api/projects/demo/logs?lines=5' });
    assert.equal(five.json.lines.length, 5);
  } finally {
    await ctx.close();
  }
});

test('/api/events with password: local is open, other clients need a session', async () => {
  const ctx = await createPanel({ password: 'secret' });
  try {
    const local = await request(ctx.port, { path: '/api/events?since=0' });
    assert.equal(local.status, 200);
    assert.equal(local.json.ok, true);

    const localhost = await request(ctx.port, {
      path: '/api/events?since=0',
      headers: { Host: `localhost:${ctx.port}` }
    });
    assert.equal(localhost.status, 200);

    const evil = await request(ctx.port, {
      path: '/api/events?since=0',
      headers: { Host: 'evil.example' }
    });
    assert.equal(evil.status, 403);

    const stateNoAuth = await request(ctx.port, { path: '/api/state' });
    assert.equal(stateNoAuth.status, 401);

    const wsNoAuth = await rawUpgrade(ctx.port, `127.0.0.1:${ctx.port}`);
    assert.match(wsNoAuth, /^HTTP\/1\.1 401/);

    const unknown = await request(ctx.port, {
      path: '/api/events',
      headers: { Cookie: 'panel_session=wrong' }
    });
    assert.equal(unknown.status, 200, 'local machine is allowed without a session');

    // Remote clients are rejected unless they have a valid session.
    const remoteReq = (address, cookie) => ({
      method: 'GET',
      url: '/api/events?since=0',
      headers: { host: '127.0.0.1:3789', ...(cookie ? { cookie } : {}) },
      socket: { remoteAddress: address }
    });
    const fakeRes = () => ({
      status: null,
      body: '',
      writableEnded: false,
      headers: {},
      setHeader(key, value) {
        this.headers[key] = value;
      },
      writeHead(status) {
        this.status = status;
      },
      end(body) {
        this.body = String(body || '');
        this.writableEnded = true;
      }
    });

    const url = new URL('http://127.0.0.1/api/events?since=0');
    for (const address of ['192.168.1.20', '10.0.0.5']) {
      const res = fakeRes();
      await ctx.panel._handleApi(remoteReq(address), res, url);
      assert.equal(res.status, 401, address);
    }

    for (const address of ['127.0.0.1', '::1', '::ffff:127.0.0.1']) {
      const res = fakeRes();
      await ctx.panel._handleApi(remoteReq(address), res, url);
      assert.equal(res.status, 200, address);
    }

    const remoteForeignHost = fakeRes();
    await ctx.panel._handleApi(
      {
        method: 'GET',
        headers: { host: 'evil.example' },
        socket: { remoteAddress: '127.0.0.1' }
      },
      remoteForeignHost,
      url
    );
    assert.equal(remoteForeignHost.status, 401);

    // A valid session lets a remote client read the events.
    const login = await request(ctx.port, {
      method: 'POST',
      path: '/api/login',
      body: { password: 'secret' }
    });
    assert.equal(login.status, 200);
    const cookie = String(login.headers['set-cookie']).split(';')[0];

    const remoteWithSession = fakeRes();
    await ctx.panel._handleApi(remoteReq('192.168.1.20', cookie), remoteWithSession, url);
    assert.equal(remoteWithSession.status, 200);

    const stateWithSession = await request(ctx.port, {
      path: '/api/state',
      headers: { Cookie: cookie }
    });
    assert.equal(stateWithSession.status, 200);
  } finally {
    await ctx.close();
  }
});

test('/api/events rejects proxied requests without a session', async () => {
  const ctx = await createPanel({ password: 'secret' });
  try {
    const proxyHeaders = [
      { 'X-Forwarded-For': '203.0.113.5' },
      { 'X-Real-IP': '203.0.113.5' },
      { Forwarded: 'for=203.0.113.5' }
    ];

    for (const headers of proxyHeaders) {
      const res = await request(ctx.port, { path: '/api/events?since=0', headers });
      assert.equal(res.status, 401, JSON.stringify(headers));
      const lowerHeaders = Object.fromEntries(
        Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value])
      );
      assert.equal(
        ctx.panel._isLocalRequest({
          headers: { host: '127.0.0.1:3789', ...lowerHeaders },
          socket: { remoteAddress: '127.0.0.1' }
        }),
        false,
        JSON.stringify(headers)
      );
    }

    // Direct local request without proxy headers is still allowed.
    const direct = await request(ctx.port, { path: '/api/events?since=0' });
    assert.equal(direct.status, 200);

    // A proxied request with a valid session is allowed.
    const login = await request(ctx.port, {
      method: 'POST',
      path: '/api/login',
      body: { password: 'secret' }
    });
    assert.equal(login.status, 200);
    const cookie = String(login.headers['set-cookie']).split(';')[0];
    const proxied = await request(ctx.port, {
      path: '/api/events?since=0',
      headers: { 'X-Forwarded-For': '203.0.113.5', Cookie: cookie }
    });
    assert.equal(proxied.status, 200);
    assert.equal(proxied.json.ok, true);
  } finally {
    await ctx.close();
  }
});

test('server.allowedHosts allows listed domains and requires a password', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'earthhost-cfg-'));
  try {
    const badPath = path.join(dir, 'bad.json');
    fs.writeFileSync(
      badPath,
      JSON.stringify({
        server: { host: '127.0.0.1', port: 3789, allowedHosts: ['panel.example.com'] },
        projects: []
      })
    );
    assert.throws(() => new ConfigStore(badPath), /allowedHosts/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }

  const ctx = await createPanel({
    password: 'secret',
    server: { allowedHosts: ['panel.example.com'] }
  });
  try {
    const allowed = await request(ctx.port, {
      path: '/api/health',
      headers: { Host: 'panel.example.com' }
    });
    assert.equal(allowed.status, 200);

    const allowedPort = await request(ctx.port, {
      path: '/api/health',
      headers: { Host: `panel.example.com:${ctx.port}` }
    });
    assert.equal(allowedPort.status, 200);

    const local = await request(ctx.port, {
      path: '/api/health',
      headers: { Host: `127.0.0.1:${ctx.port}` }
    });
    assert.equal(local.status, 200);

    const other = await request(ctx.port, {
      path: '/api/health',
      headers: { Host: 'evil.example' }
    });
    assert.equal(other.status, 403);

    const suffix = await request(ctx.port, {
      path: '/api/health',
      headers: { Host: 'panel.example.com.evil.example' }
    });
    assert.equal(suffix.status, 403);

    // The allowed domain still needs a session for the API.
    const state = await request(ctx.port, {
      path: '/api/state',
      headers: { Host: 'panel.example.com' }
    });
    assert.equal(state.status, 401);

    const upgradeEvil = await rawUpgrade(ctx.port, 'evil.example');
    assert.match(upgradeEvil, /^HTTP\/1\.1 403/);
    const upgradeAllowed = await rawUpgrade(ctx.port, 'panel.example.com');
    assert.match(upgradeAllowed, /^HTTP\/1\.1 401/);

    const login = await request(ctx.port, {
      method: 'POST',
      path: '/api/login',
      headers: { Host: 'panel.example.com', Origin: 'http://panel.example.com' },
      body: { password: 'secret' }
    });
    assert.equal(login.status, 200);
  } finally {
    await ctx.close();
  }
});

test('/api/system returns real runtime data and security warnings without secrets', async () => {
  const ctx = await createPanel();
  try {
    const res = await request(ctx.port, { path: '/api/system' });
    assert.equal(res.status, 200);
    const data = res.json;
    assert.equal(data.ok, true);
    assert.equal(data.app.name, 'EarthHost');
    assert.match(data.app.version, /^\d+\.\d+\.\d+/);
    assert.equal(data.runtime.node, process.version);
    assert.equal(data.runtime.platform, process.platform);
    assert.ok(data.system.memory.totalBytes > 0);
    assert.equal(data.system.cpu.cores, os.cpus().length);
    assert.equal(data.server.localOnly, true);
    assert.equal(data.server.passwordRequired, false);
    assert.equal(data.server.listening, true);
    const codes = data.warnings.map((warning) => warning.code);
    assert.ok(codes.includes('NO_PASSWORD'));
    assert.equal(data.warnings.find((warning) => warning.code === 'NO_PASSWORD').level, 'warning');
    assert.equal(data.warnings.find((warning) => warning.code === 'RUN_FOLDER_OPEN').level, 'info');
    assert.ok(Array.isArray(data.events));
  } finally {
    await ctx.close();
  }
});

test('/api/system requires a session with password and never exposes it', async () => {
  const ctx = await createPanel({ password: 'secret123' });
  try {
    const noAuth = await request(ctx.port, { path: '/api/system' });
    assert.equal(noAuth.status, 401);

    const login = await request(ctx.port, {
      method: 'POST',
      path: '/api/login',
      body: { password: 'secret123' }
    });
    assert.equal(login.status, 200);
    const cookie = String(login.headers['set-cookie']).split(';')[0];
    const res = await request(ctx.port, { path: '/api/system', headers: { Cookie: cookie } });
    assert.equal(res.status, 200);
    assert.equal(res.json.server.passwordRequired, true);
    const codes = res.json.warnings.map((warning) => warning.code);
    assert.ok(!codes.includes('NO_PASSWORD'));
    assert.ok(codes.includes('EVENTS_LOCAL'));
    assert.ok(!res.body.includes('secret123'));
  } finally {
    await ctx.close();
  }
});

test('/api/system reports crashed projects as critical warnings', async () => {
  const ctx = await createPanel();
  try {
    fs.writeFileSync(path.join(ctx.dir, 'app', 'crash.js'), 'process.exit(1);\n');
    const added = await request(ctx.port, {
      method: 'POST',
      path: '/api/projects',
      body: {
        id: 'crashy',
        name: 'Crashy',
        script: 'crash.js',
        cwd: path.join(ctx.dir, 'app'),
        restart: { enabled: false }
      }
    });
    assert.equal(added.status, 201);
    await request(ctx.port, { method: 'POST', path: '/api/projects/crashy/start', body: {} });
    await waitFor(async () => {
      const res = await request(ctx.port, { path: '/api/system' });
      return res.json.warnings.some((warning) => warning.code === 'PROJECT_CRASHED');
    });
    const res = await request(ctx.port, { path: '/api/system' });
    const crashed = res.json.warnings.find((warning) => warning.code === 'PROJECT_CRASHED');
    assert.equal(crashed.level, 'critical');
    assert.equal(crashed.name, 'Crashy');
    assert.equal(res.json.manager.projects.crashed, 1);
    assert.ok(res.json.events.some((event) => event.kind === 'crash' && event.time > 0));
  } finally {
    await ctx.close();
  }
});
