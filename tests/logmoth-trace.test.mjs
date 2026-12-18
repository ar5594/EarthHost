import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  LOGMOTH_BATCH_PATH,
  LOGMOTH_QUERY_PATH,
  createLogmothTracer,
  queryTraceByRequestId,
  validateLogmothOrigin,
  verifyTraceQueryResult
} from '../lib/logmoth-trace.js';

function jsonResponse(status, payload, headers = {}) {
  const map = new Map(Object.entries(headers).map(([key, value]) => [key.toLowerCase(), String(value)]));
  const text = JSON.stringify(payload);
  return {
    status,
    headers: {
      get(name) {
        const key = String(name).toLowerCase();
        return map.has(key) ? map.get(key) : null;
      }
    },
    async text() {
      return text;
    },
    async json() {
      return JSON.parse(text);
    }
  };
}

const FAKE_ORIGIN = 'https://demo.logmoth.sh';
const FAKE_INGEST_KEY = 'synthetic-ingest-key-offline-only';
const FAKE_READ_KEY = 'synthetic-read-key-offline-only';
assert.equal(LOGMOTH_BATCH_PATH, '/v1/ns/agent_traces/events:batch');
assert.equal(LOGMOTH_QUERY_PATH, '/v1/ns/agent_traces/query');

async function runOffline() {
  // 1. No settings: no work and no network call.
  let forbiddenCalls = 0;
  const forbiddenFetch = async () => {
    forbiddenCalls += 1;
    throw new Error('transport must not be called');
  };
  const disabled = createLogmothTracer({ env: {}, fetchImpl: forbiddenFetch });
  assert.equal(disabled.enabled, false);
  assert.equal(
    disabled.record({ requestId: crypto.randomUUID(), operation: 'project.start', status: 'ok', durationMs: 1 }).queued,
    false
  );
  assert.deepEqual(await disabled.flush(), { accepted: 0, dropped: 0, batches: [] });
  await disabled.close();
  assert.equal(forbiddenCalls, 0);

  const invalidOrigins = [
    'http://demo.logmoth.sh',
    'https://demo.logmoth.sh:443',
    'https://demo.logmoth.sh/path',
    'https://user:pass@demo.logmoth.sh',
    'https://a.b.logmoth.sh',
    'https://logmoth.sh',
    'https://demo.logmoth.sh.evil.example',
    'https://demo.logmoth.sh/?query=1'
  ];
  assert.equal(validateLogmothOrigin(`${FAKE_ORIGIN}/`), FAKE_ORIGIN);
  for (const bad of invalidOrigins) {
    assert.equal(validateLogmothOrigin(bad), null);
    assert.equal(
      createLogmothTracer({
        env: { LOGMOTH_INSTANCE_URL: bad, LOGMOTH_INGEST_KEY: FAKE_INGEST_KEY },
        fetchImpl: forbiddenFetch
      }).enabled,
      false
    );
  }
  for (const env of [
    { LOGMOTH_INSTANCE_URL: FAKE_ORIGIN },
    { LOGMOTH_INGEST_KEY: FAKE_INGEST_KEY }
  ]) {
    assert.equal(createLogmothTracer({ env, fetchImpl: forbiddenFetch }).enabled, false);
  }
  assert.equal(forbiddenCalls, 0);
  console.log('ok - no config or invalid origin means no work and no send');

  // 2. Two events, a 429 with Retry-After, and exact retry bytes.
  const calls = [];
  const sleeps = [];
  let attempt = 0;
  const batchTransport = async (url, init) => {
    calls.push({ url, init, body: String(init.body), bytes: Buffer.from(init.body) });
    assert.equal(url, `${FAKE_ORIGIN}/v1/ns/agent_traces/events:batch`);
    attempt += 1;
    if (attempt === 1) {
      return jsonResponse(429, { error: 'busy' }, { 'Retry-After': '2' });
    }
    const lineCount = String(init.body).split('\n').filter(Boolean).length;
    return jsonResponse(200, {
      accepted: lineCount,
      events: Array.from({ length: lineCount }, (_, index) => ({
        event_id: `opaque-event-${index + 1}`,
        committed_at: '2026-12-17T10:00:01Z',
        duplicate: false
      }))
    });
  };
  const tracer = createLogmothTracer({
    env: { LOGMOTH_INSTANCE_URL: FAKE_ORIGIN, LOGMOTH_INGEST_KEY: FAKE_INGEST_KEY },
    fetchImpl: batchTransport,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    flushIntervalMs: 10000,
    now: () => Date.parse('2026-12-17T10:00:00.000Z')
  });
  const requestA = crypto.randomUUID();
  const requestB = crypto.randomUUID();
  const sentinel = 'SENSITIVE-SENTINEL-DO-NOT-FORWARD';
  const queuedA = tracer.record({
    requestId: requestA,
    operation: 'project.start',
    status: 'ok',
    durationMs: 12.5,
    summary: 'project start completed',
    steps: ['action=start', 'status=ok'],
    includeContent: false,
    content: { prompt: sentinel, response: sentinel },
    headers: { Authorization: `Bearer ${sentinel}` },
    rawError: sentinel
  });
  const queuedB = tracer.record({
    requestId: requestB,
    operation: 'project.stop',
    status: 'error',
    durationMs: 4,
    summary: 'project stop failed',
    steps: ['action=stop', 'status=error']
  });
  assert.equal(queuedA.queued, true);
  assert.equal(queuedB.queued, true);

  const flushed = await tracer.flush();
  assert.equal(flushed.accepted, 2);
  assert.equal(flushed.dropped, 0);
  assert.equal(flushed.batches.length, 1);
  assert.deepEqual(
    flushed.batches[0].events.map((item) => item.event_id),
    ['opaque-event-1', 'opaque-event-2']
  );

  assert.equal(calls.length, 2);
  assert.equal(sleeps.length, 1);
  assert.equal(sleeps[0], 2000);
  for (const call of calls) {
    assert.equal(call.url, `${FAKE_ORIGIN}/v1/ns/agent_traces/events:batch`);
    assert.equal(call.init.method, 'POST');
    assert.equal(call.init.redirect, 'error');
    assert.equal(call.init.headers.Authorization, `Bearer ${FAKE_INGEST_KEY}`);
    assert.equal(call.init.headers['Content-Type'], 'application/x-ndjson');
    assert.ok(call.init.signal, 'request timeout signal is set');
  }
  assert.equal(Buffer.compare(calls[0].bytes, calls[1].bytes), 0);

  const retryLines = calls[0].body.split('\n').filter(Boolean);
  const finalLines = calls[1].body.split('\n').filter(Boolean);
  assert.equal(finalLines.length, 2);
  const events = finalLines.map((line) => JSON.parse(line));
  const retryEvents = retryLines.map((line) => JSON.parse(line));
  assert.deepEqual(
    retryEvents.map((event) => event.idempotency_key),
    events.map((event) => event.idempotency_key)
  );
  assert.equal(events[0].attrs.request_id, requestA);
  assert.equal(events[1].attrs.request_id, requestB);
  assert.notEqual(events[0].idempotency_key, events[1].idempotency_key);
  for (const event of events) {
    assert.equal(typeof event.idempotency_key, 'string');
    assert.ok(event.idempotency_key.length > 0);
    assert.match(event.ts, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/);
    assert.equal(typeof event.attrs.request_id, 'string');
    assert.equal(typeof event.attrs.operation, 'string');
    assert.equal(typeof event.attrs.status, 'string');
    assert.equal(typeof event.attrs.duration_ms, 'number');
    assert.ok(event.payloads && typeof event.payloads.trace === 'object');
    assert.equal(typeof event.payloads.trace.summary, 'string');
    assert.ok(Array.isArray(event.payloads.trace.steps));
    assert.equal('prompt' in event.payloads.trace, false);
    assert.equal('response' in event.payloads.trace, false);
  }
  assert.equal(events[0].attrs.duration_ms, 12.5);
  assert.equal(events[1].attrs.status, 'error');
  assert.equal(calls[0].body.includes(sentinel), false);
  assert.equal(calls[1].body.includes(sentinel), false);
  await tracer.close();
  console.log('ok - batch path, request_id, trace payload, unique keys, 429 retry bytes, no sensitive inputs');

  // 3. Malformed 200 receipts retry a bounded number of times and count drops.
  const badCalls = [];
  const badTracer = createLogmothTracer({
    env: { LOGMOTH_INSTANCE_URL: FAKE_ORIGIN, LOGMOTH_INGEST_KEY: FAKE_INGEST_KEY },
    fetchImpl: async (url, init) => {
      badCalls.push({ url, init });
      return jsonResponse(200, { accepted: 1, events: [] });
    },
    sleep: async () => {},
    flushIntervalMs: 10000,
    maxRetries: 2
  });
  badTracer.record({
    requestId: crypto.randomUUID(),
    operation: 'project.restart',
    status: 'ok',
    durationMs: 2,
    summary: 'project restart completed',
    steps: ['action=restart']
  });
  const badResult = await badTracer.flush();
  assert.equal(badResult.accepted, 0);
  assert.equal(badResult.dropped, 1);
  assert.equal(badCalls.length, 3);
  const badStats = await badTracer.close();
  assert.equal(badStats.dropped, 1);
  assert.ok(badStats.dropReasons.invalid_receipt >= 1);
  console.log('ok - malformed receipt is rejected, retries are bounded, drops are counted');

  // 4. Query endpoint, read key, matching and mismatched results.
  const expectedTrace = {
    summary: 'fixed demo trace',
    steps: ['demo: fixed harmless sample'],
    prompt: 'fixed sample prompt',
    response: 'hello'
  };
  const queryRequestId = crypto.randomUUID();
  const queryEventId = 'opaque-event-abc123';
  const queryCalls = [];
  const matchingPayload = {
    events: [
      {
        event_id: queryEventId,
        ts: '2026-12-17T10:00:00Z',
        attrs: { request_id: queryRequestId, operation: 'logmoth.demo', status: 'ok', duration_ms: 1 },
        payloads: { trace: expectedTrace }
      }
    ],
    next_cursor: null
  };
  const matchingQuery = await queryTraceByRequestId({
    instanceUrl: `${FAKE_ORIGIN}/`,
    readKey: FAKE_READ_KEY,
    requestId: queryRequestId,
    fetchImpl: async (url, init) => {
      queryCalls.push({ url, init, body: JSON.parse(String(init.body)) });
      return jsonResponse(200, matchingPayload);
    }
  });
  assert.equal(queryCalls.length, 1);
  assert.equal(queryCalls[0].url, `${FAKE_ORIGIN}/v1/ns/agent_traces/query`);
  assert.equal(queryCalls[0].init.method, 'POST');
  assert.equal(queryCalls[0].init.redirect, 'error');
  assert.equal(queryCalls[0].init.headers.Authorization, `Bearer ${FAKE_READ_KEY}`);
  assert.notEqual(queryCalls[0].init.headers.Authorization, `Bearer ${FAKE_INGEST_KEY}`);
  assert.equal(queryCalls[0].init.headers['Content-Type'], 'application/json');
  assert.deepEqual(queryCalls[0].body, {
    where: [{ attr: 'request_id', eq: queryRequestId }],
    include: { attrs: '*', payloads: ['trace'] },
    page_size: 5
  });

  const verified = verifyTraceQueryResult(matchingQuery, {
    requestId: queryRequestId,
    eventId: queryEventId,
    trace: expectedTrace
  });
  assert.equal(verified.verified, true);
  assert.equal(verified.eventId, queryEventId);
  assert.equal(verified.requestId, queryRequestId);

  const wrongEventId = verifyTraceQueryResult(matchingQuery, {
    requestId: queryRequestId,
    eventId: 'opaque-event-abc123-different',
    trace: expectedTrace
  });
  assert.equal(wrongEventId.verified, false);
  assert.equal(wrongEventId.reason, 'event_id_mismatch');

  const wrongRequestId = verifyTraceQueryResult(matchingQuery, {
    requestId: crypto.randomUUID(),
    eventId: queryEventId,
    trace: expectedTrace
  });
  assert.equal(wrongRequestId.verified, false);
  assert.equal(wrongRequestId.reason, 'request_id_mismatch');

  const wrongPayload = verifyTraceQueryResult(matchingQuery, {
    requestId: queryRequestId,
    eventId: queryEventId,
    trace: { ...expectedTrace, response: 'different' }
  });
  assert.equal(wrongPayload.verified, false);
  assert.equal(wrongPayload.reason, 'payload_mismatch');

  const mismatchedEventQuery = await queryTraceByRequestId({
    instanceUrl: FAKE_ORIGIN,
    readKey: FAKE_READ_KEY,
    requestId: queryRequestId,
    sleep: async () => {},
    fetchImpl: async () =>
      jsonResponse(200, {
        events: [
          {
            event_id: 'opaque-event-other',
            attrs: { request_id: queryRequestId },
            payloads: { trace: expectedTrace }
          }
        ]
      })
  });
  const mismatchedVerify = verifyTraceQueryResult(mismatchedEventQuery, {
    requestId: queryRequestId,
    eventId: queryEventId,
    trace: expectedTrace
  });
  assert.equal(mismatchedVerify.verified, false);
  assert.equal(mismatchedVerify.reason, 'event_id_mismatch');

  const mismatchedRequestQuery = await queryTraceByRequestId({
    instanceUrl: FAKE_ORIGIN,
    readKey: FAKE_READ_KEY,
    requestId: queryRequestId,
    sleep: async () => {},
    fetchImpl: async () =>
      jsonResponse(200, {
        events: [
          {
            event_id: queryEventId,
            attrs: { request_id: crypto.randomUUID() },
            payloads: { trace: expectedTrace }
          }
        ]
      })
  });
  const mismatchedRequestVerify = verifyTraceQueryResult(mismatchedRequestQuery, {
    requestId: queryRequestId,
    eventId: queryEventId,
    trace: expectedTrace
  });
  assert.equal(mismatchedRequestVerify.verified, false);
  assert.equal(mismatchedRequestVerify.reason, 'request_id_mismatch');

  const notFoundQuery = await queryTraceByRequestId({
    instanceUrl: FAKE_ORIGIN,
    readKey: FAKE_READ_KEY,
    requestId: queryRequestId,
    fetchImpl: async () => jsonResponse(404, { error: 'not found' })
  });
  const notFoundVerify = verifyTraceQueryResult(notFoundQuery, {
    requestId: queryRequestId,
    eventId: queryEventId,
    trace: expectedTrace
  });
  assert.equal(notFoundVerify.verified, false);
  assert.equal(notFoundVerify.reason, 'not_found');
  console.log('ok - query endpoint, read key, matching and mismatched verification, payload check');

  console.log('Offline checks passed.');
}

async function runLive() {
  const env = process.env;
  const origin = validateLogmothOrigin(env.LOGMOTH_INSTANCE_URL);
  const ingestKey = typeof env.LOGMOTH_INGEST_KEY === 'string' ? env.LOGMOTH_INGEST_KEY.trim() : '';
  const readKey = typeof env.LOGMOTH_READ_KEY === 'string' ? env.LOGMOTH_READ_KEY.trim() : '';

  if (!origin || !ingestKey) {
    console.error('Missing or invalid LOGMOTH_INSTANCE_URL / LOGMOTH_INGEST_KEY.');
    process.exitCode = 1;
    return;
  }
  if (readKey && readKey === ingestKey) {
    console.error('LOGMOTH_READ_KEY must be a separate read key, not the ingest key.');
    process.exitCode = 1;
    return;
  }

  const requestId = crypto.randomUUID();
  const tracer = createLogmothTracer({
    env: { LOGMOTH_INSTANCE_URL: origin, LOGMOTH_INGEST_KEY: ingestKey }
  });
  const recorded = tracer.record({
    requestId,
    operation: 'logmoth.demo',
    model: 'sample-model',
    status: 'ok',
    durationMs: 1,
    summary: 'fixed harmless demo trace for live verification',
    steps: ['demo: fixed harmless sample'],
    includeContent: true,
    content: {
      prompt: 'Logmoth demo prompt: reply with the word hello.',
      response: 'hello'
    }
  });
  if (!recorded.queued) {
    console.error(`Live write was not queued (${recorded.reason || 'unknown'}).`);
    await tracer.close();
    process.exitCode = 1;
    return;
  }

  const flushed = await tracer.flush();
  const batch = flushed.batches.length === 1 ? flushed.batches[0] : null;
  const receiptOk =
    flushed.accepted === 1 &&
    flushed.dropped === 0 &&
    batch &&
    batch.ok === true &&
    Array.isArray(batch.events) &&
    batch.events.length === 1 &&
    typeof batch.events[0].event_id === 'string' &&
    batch.events[0].event_id.length > 0;

  if (!receiptOk) {
    console.error(`Live write was not accepted (dropped=${flushed.dropped}).`);
    await tracer.close();
    process.exitCode = 1;
    return;
  }

  const eventId = batch.events[0].event_id;
  console.log(`request_id: ${requestId}`);
  console.log(`event_id: ${eventId}`);
  console.log('write: accepted');

  const lookupSql = `SELECT *, payloads.trace FROM agent_traces WHERE request_id = '${requestId}' LIMIT 5`;
  if (!readKey) {
    console.log('verification: write-only (LOGMOTH_READ_KEY is not set)');
    console.log(`lookup: ${lookupSql}`);
    await tracer.close();
    return;
  }

  let verification = { verified: false, reason: 'query_failed' };
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const queryResult = await queryTraceByRequestId({
      instanceUrl: origin,
      readKey,
      requestId,
      fetchImpl: globalThis.fetch
    });
    verification = verifyTraceQueryResult(queryResult, {
      requestId,
      eventId,
      trace: recorded.event.payloads.trace
    });
    if (verification.verified) break;
    if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 500));
  }

  await tracer.close();
  if (verification.verified) {
    console.log(`request_id_verified: ${verification.requestId}`);
    console.log(`event_id_verified: ${verification.eventId}`);
    console.log('verification: verified');
  } else {
    console.log(`verification: unverified (${verification.reason})`);
    console.log(`lookup: ${lookupSql}`);
    process.exitCode = 1;
  }
}

if (process.argv.includes('--live')) {
  await runLive();
} else {
  await runOffline();
}