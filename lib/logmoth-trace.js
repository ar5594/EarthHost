import crypto from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

export const LOGMOTH_NAMESPACE = 'agent_traces';
export const LOGMOTH_BATCH_PATH = `/v1/ns/${LOGMOTH_NAMESPACE}/events:batch`;
export const LOGMOTH_QUERY_PATH = `/v1/ns/${LOGMOTH_NAMESPACE}/query`;

const MAX_EVENT_BYTES = 10 * 1024 * 1024;
const MAX_SUMMARY_CHARS = 300;
const MAX_STEP_CHARS = 200;
const MAX_STEPS = 20;
const MAX_CONTENT_CHARS = 16000;

const DEFAULTS = {
  queueMaxEvents: 10000,
  queueMaxBytes: 32 * 1024 * 1024,
  batchMaxEvents: 200,
  batchMaxBytes: 1024 * 1024,
  flushIntervalMs: 250,
  timeoutMs: 5000,
  maxRetries: 3,
  retryBaseMs: 500,
  maxRetryDelayMs: 30000
};

const RETRYABLE_STATUS = new Set([408, 500, 502, 503, 504]);

// Accepts only a dashboard instance origin: HTTPS, one hostname label under
// logmoth.sh, no credentials, port, path, query or fragment.
export function validateLogmothOrigin(value) {
  if (typeof value !== 'string') return null;
  const raw = value.trim();
  if (!raw) return null;
  let url;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  if (url.username || url.password) return null;
  if (url.port) return null;
  if (url.search || url.hash) return null;
  const host = url.hostname.toLowerCase();
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.logmoth\.sh$/.test(host)) return null;
  const origin = `https://${host}`;
  if (raw !== origin && raw !== `${origin}/`) return null;
  return origin;
}

function truncateUtf8(value, maxBytes) {
  if (Buffer.byteLength(value, 'utf8') <= maxBytes) return value;
  let output = '';
  for (const character of value) {
    if (Buffer.byteLength(output + character, 'utf8') > maxBytes) break;
    output += character;
  }
  return output;
}

function cleanToken(value, maxBytes) {
  if (typeof value !== 'string') return '';
  const cleaned = value.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();
  return truncateUtf8(cleaned, maxBytes);
}

function cleanText(value, maxChars) {
  if (typeof value !== 'string') return '';
  const cleaned = value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.slice(0, maxChars);
}

function cleanContent(value) {
  if (typeof value !== 'string') return null;
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]+/g, ' ').slice(0, MAX_CONTENT_CHARS);
}

function newTimeoutSignal(timeoutMs) {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return AbortSignal.timeout(timeoutMs);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  timer.unref?.();
  return controller.signal;
}

function parseRetryAfterHeader(response, nowMs) {
  let raw = null;
  try {
    const headers = response && response.headers;
    if (headers && typeof headers.get === 'function') {
      raw = headers.get('retry-after');
    } else if (headers && typeof headers === 'object') {
      raw = headers['retry-after'] ?? headers['Retry-After'] ?? null;
    }
  } catch {
    raw = null;
  }
  if (raw === null || raw === undefined) return null;
  const text = String(raw).trim();
  if (!text) return null;
  if (/^\d+$/.test(text)) return Number(text) * 1000;
  const date = Date.parse(text);
  if (Number.isFinite(date)) return Math.max(0, date - nowMs);
  return null;
}

function backoffDelay(baseMs, attemptNumber, maxDelayMs) {
  return Math.min(maxDelayMs, baseMs * 2 ** (attemptNumber - 1));
}

// A 200 is accepted only when accepted and events.length both equal the batch
// size and every entry carries a non-empty string event_id.
function parseBatchReceipt(text, batchSize) {
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    return null;
  }
  if (!json || typeof json !== 'object') return null;
  if (json.accepted !== batchSize) return null;
  if (!Array.isArray(json.events) || json.events.length !== batchSize) return null;
  const events = [];
  for (const entry of json.events) {
    if (!entry || typeof entry !== 'object') return null;
    if (typeof entry.event_id !== 'string' || !entry.event_id) return null;
    events.push({ event_id: entry.event_id, duplicate: Boolean(entry.duplicate) });
  }
  return events;
}

function emptyStats(enabled) {
  return {
    enabled,
    accepted: 0,
    dropped: 0,
    duplicates: 0,
    failures: 0,
    retries: 0,
    rateLimited: 0,
    dropReasons: {}
  };
}

export function createLogmothTracer(options = {}) {
  const env = options.env || process.env;
  const fetchImpl = options.fetchImpl === undefined ? globalThis.fetch : options.fetchImpl;
  const now = typeof options.now === 'function' ? options.now : () => Date.now();
  const sleep =
    typeof options.sleep === 'function'
      ? options.sleep
      : (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const randomUUID =
    typeof options.randomUUID === 'function' ? options.randomUUID : () => crypto.randomUUID();

  const settings = {
    queueMaxEvents: numberOption(options.queueMaxEvents, DEFAULTS.queueMaxEvents),
    queueMaxBytes: numberOption(options.queueMaxBytes, DEFAULTS.queueMaxBytes),
    batchMaxEvents: numberOption(options.batchMaxEvents, DEFAULTS.batchMaxEvents),
    batchMaxBytes: numberOption(options.batchMaxBytes, DEFAULTS.batchMaxBytes),
    flushIntervalMs: numberOption(options.flushIntervalMs, DEFAULTS.flushIntervalMs),
    timeoutMs: numberOption(options.timeoutMs, DEFAULTS.timeoutMs),
    maxRetries: numberOption(options.maxRetries, DEFAULTS.maxRetries),
    retryBaseMs: numberOption(options.retryBaseMs, DEFAULTS.retryBaseMs),
    maxRetryDelayMs: numberOption(options.maxRetryDelayMs, DEFAULTS.maxRetryDelayMs)
  };

  const origin = validateLogmothOrigin(env && env.LOGMOTH_INSTANCE_URL);
  const ingestKey =
    env && typeof env.LOGMOTH_INGEST_KEY === 'string' ? env.LOGMOTH_INGEST_KEY.trim() : '';
  const enabled = Boolean(origin && ingestKey && typeof fetchImpl === 'function');

  if (!enabled) {
    const stats = emptyStats(false);
    return {
      get enabled() {
        return false;
      },
      record() {
        return { queued: false, reason: 'disabled' };
      },
      async flush() {
        return { accepted: 0, dropped: 0, batches: [] };
      },
      async close() {
        return { ...stats, dropReasons: { ...stats.dropReasons } };
      },
      stats() {
        return { ...stats, dropReasons: { ...stats.dropReasons } };
      }
    };
  }

  const queue = [];
  let queuedBytes = 0;
  let timer = null;
  let closed = false;
  let flushChain = Promise.resolve();
  const stats = emptyStats(true);

  function addDrops(count, reason) {
    stats.dropped += count;
    stats.dropReasons[reason] = (stats.dropReasons[reason] || 0) + count;
  }

  function getStats() {
    return {
      ...stats,
      queuedEvents: queue.length,
      queuedBytes,
      dropReasons: { ...stats.dropReasons }
    };
  }

  function scheduleTimer() {
    if (timer || closed || queue.length === 0) return;
    timer = setTimeout(() => {
      timer = null;
      flush().catch(() => {});
    }, settings.flushIntervalMs);
    timer.unref?.();
  }

  function record(input = {}) {
    if (closed) return { queued: false, reason: 'closed' };

    const requestId = cleanToken(input.requestId, 128);
    if (!requestId) return { queued: false, reason: 'missing_request_id' };

    const operation = cleanToken(input.operation, 64) || 'operation';
    const status = cleanToken(input.status, 32) || 'unknown';
    const rawDuration = Number(input.durationMs);
    const durationMs =
      Number.isFinite(rawDuration) && rawDuration >= 0 ? Math.round(rawDuration * 1000) / 1000 : 0;

    const attrs = {
      request_id: requestId,
      operation,
      status,
      duration_ms: durationMs
    };
    if (typeof input.model === 'string') {
      const model = cleanToken(input.model, 64);
      if (model) attrs.model = model;
    }

    const summary = cleanToken(input.summary, MAX_SUMMARY_CHARS) || `${operation} ${status}`;
    const trace = {
      summary: truncateUtf8(summary, 1024),
      steps: []
    };
    if (Array.isArray(input.steps)) {
      for (const step of input.steps.slice(0, MAX_STEPS)) {
        const cleaned = cleanText(step, MAX_STEP_CHARS);
        if (cleaned) trace.steps.push(truncateUtf8(cleaned, 512));
      }
    }

    // Raw prompt and response stay out of the event unless the caller opts in
    // explicitly and supplies reviewed values through the separate content input.
    if (input.includeContent === true && input.content && typeof input.content === 'object') {
      const prompt = cleanContent(input.content.prompt);
      const response = cleanContent(input.content.response);
      if (prompt !== null) trace.prompt = prompt;
      if (response !== null) trace.response = response;
    }

    const event = {
      ts: new Date(now()).toISOString(),
      idempotency_key: randomUUID(),
      attrs,
      payloads: { trace }
    };
    const line = JSON.stringify(event);
    const bytes = Buffer.byteLength(line, 'utf8') + 1;

    if (bytes > MAX_EVENT_BYTES) {
      addDrops(1, 'event_too_large');
      return { queued: false, reason: 'event_too_large' };
    }
    if (queue.length >= settings.queueMaxEvents || queuedBytes + bytes > settings.queueMaxBytes) {
      addDrops(1, 'queue_full');
      return { queued: false, reason: 'queue_full' };
    }

    queue.push({ line, bytes, event });
    queuedBytes += bytes;
    scheduleTimer();

    if (queue.length >= settings.batchMaxEvents || queuedBytes >= settings.batchMaxBytes) {
      flush().catch(() => {});
    }

    return {
      queued: true,
      requestId: attrs.request_id,
      idempotencyKey: event.idempotency_key,
      event
    };
  }

  function takeBatch() {
    const batch = [];
    let bytes = 0;
    while (queue.length > 0 && batch.length < settings.batchMaxEvents) {
      const next = queue[0];
      if (batch.length > 0 && bytes + next.bytes > settings.batchMaxBytes) break;
      queue.shift();
      queuedBytes -= next.bytes;
      batch.push(next);
      bytes += next.bytes;
    }
    return batch;
  }

  async function sendBatch(batch) {
    // Serialized once; retries resend the exact same bytes and event keys.
    const bodyBytes = Buffer.from(batch.map((entry) => entry.line).join('\n') + '\n', 'utf8');
    const url = `${origin}${LOGMOTH_BATCH_PATH}`;
    let attempts = 0;
    let lastReason = 'unknown';

    while (attempts <= settings.maxRetries) {
      attempts += 1;
      let response;
      try {
        response = await fetchImpl(url, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${ingestKey}`,
            'Content-Type': 'application/x-ndjson'
          },
          body: bodyBytes,
          redirect: 'error',
          signal: newTimeoutSignal(settings.timeoutMs)
        });
      } catch {
        lastReason = 'network_error';
        if (attempts <= settings.maxRetries) {
          stats.retries += 1;
          await sleep(backoffDelay(settings.retryBaseMs, attempts, settings.maxRetryDelayMs));
          continue;
        }
        break;
      }

      const status = Number(response && response.status);

      if (status === 429) {
        stats.rateLimited += 1;
        lastReason = 'rate_limited';
        if (attempts <= settings.maxRetries) {
          stats.retries += 1;
          const retryAfter = parseRetryAfterHeader(response, now());
          const delay =
            retryAfter !== null
              ? Math.min(retryAfter, settings.maxRetryDelayMs)
              : backoffDelay(settings.retryBaseMs, attempts, settings.maxRetryDelayMs);
          await sleep(delay);
          continue;
        }
        break;
      }

      if (status === 200) {
        let receipt = null;
        try {
          receipt = parseBatchReceipt(await response.text(), batch.length);
        } catch {
          receipt = null;
        }
        if (receipt) {
          for (const item of receipt) {
            if (item.duplicate) stats.duplicates += 1;
          }
          stats.accepted += batch.length;
          return { ok: true, batchSize: batch.length, accepted: batch.length, events: receipt };
        }
        lastReason = 'invalid_receipt';
        if (attempts <= settings.maxRetries) {
          stats.retries += 1;
          await sleep(backoffDelay(settings.retryBaseMs, attempts, settings.maxRetryDelayMs));
          continue;
        }
        break;
      }

      if (status >= 300 && status < 400) {
        lastReason = 'redirect_refused';
        break;
      }

      if (RETRYABLE_STATUS.has(status)) {
        lastReason = `http_${status}`;
        if (attempts <= settings.maxRetries) {
          stats.retries += 1;
          await sleep(backoffDelay(settings.retryBaseMs, attempts, settings.maxRetryDelayMs));
          continue;
        }
        break;
      }

      lastReason = `http_${status}`;
      break;
    }

    stats.failures += 1;
    addDrops(batch.length, lastReason);
    return { ok: false, batchSize: batch.length, accepted: 0, events: [], reason: lastReason };
  }

  async function drain() {
    const batches = [];
    let accepted = 0;
    let dropped = 0;
    while (queue.length > 0) {
      const batch = takeBatch();
      const outcome = await sendBatch(batch);
      batches.push(outcome);
      if (outcome.ok) accepted += batch.length;
      else dropped += batch.length;
    }
    return { accepted, dropped, batches };
  }

  function flush() {
    const run = flushChain.then(() => drain());
    flushChain = run.catch(() => undefined);
    return run;
  }

  async function close(closeOptions = {}) {
    if (closed) return getStats();
    closed = true;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    const requestedTimeout = Number(closeOptions.timeoutMs);
    const limit = Number.isFinite(requestedTimeout) && requestedTimeout > 0 ? requestedTimeout : 2000;
    let timeoutHandle = null;
    try {
      await Promise.race([
        flush(),
        new Promise((resolve) => {
          timeoutHandle = setTimeout(resolve, limit);
          timeoutHandle.unref?.();
        })
      ]);
    } catch {
      // All logging failures stay isolated from the caller.
    } finally {
      if (timeoutHandle) clearTimeout(timeoutHandle);
    }
    if (queue.length > 0) {
      const remaining = queue.length;
      queue.length = 0;
      queuedBytes = 0;
      addDrops(remaining, 'closed');
    }
    return getStats();
  }

  return {
    get enabled() {
      return true;
    },
    record,
    flush,
    close,
    stats: getStats
  };
}

function numberOption(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : fallback;
}

export async function queryTraceByRequestId(options = {}) {
  const fetchImpl = options.fetchImpl === undefined ? globalThis.fetch : options.fetchImpl;
  const origin = validateLogmothOrigin(options.instanceUrl);
  const readKey = typeof options.readKey === 'string' ? options.readKey.trim() : '';
  const requestId = typeof options.requestId === 'string' ? options.requestId.trim() : '';
  if (!origin || !readKey || !requestId || typeof fetchImpl !== 'function') {
    return { ok: false, status: 0, events: [], reason: 'invalid_config' };
  }

  const sleep =
    typeof options.sleep === 'function'
      ? options.sleep
      : (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const timeoutMs = numberOption(options.timeoutMs, DEFAULTS.timeoutMs);
  const maxRetries = numberOption(options.maxRetries, 2);
  const maxRetryDelayMs = numberOption(options.maxRetryDelayMs, DEFAULTS.maxRetryDelayMs);
  const body = JSON.stringify({
    where: [{ attr: 'request_id', eq: requestId }],
    include: { attrs: '*', payloads: ['trace'] },
    page_size: 5
  });
  const url = `${origin}${LOGMOTH_QUERY_PATH}`;
  let attempts = 0;
  let reason = 'query_failed';

  while (attempts <= maxRetries) {
    attempts += 1;
    let response;
    try {
      response = await fetchImpl(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${readKey}`,
          'Content-Type': 'application/json'
        },
        body,
        redirect: 'error',
        signal: newTimeoutSignal(timeoutMs)
      });
    } catch {
      reason = 'network_error';
      if (attempts <= maxRetries) {
        await sleep(backoffDelay(DEFAULTS.retryBaseMs, attempts, maxRetryDelayMs));
        continue;
      }
      break;
    }

    const status = Number(response && response.status);
    if (status === 200) {
      try {
        const json = await response.json();
        if (json && Array.isArray(json.events)) {
          return { ok: true, status, events: json.events };
        }
        reason = 'invalid_response';
      } catch {
        reason = 'invalid_response';
      }
      if (attempts <= maxRetries) {
        await sleep(backoffDelay(DEFAULTS.retryBaseMs, attempts, maxRetryDelayMs));
        continue;
      }
      break;
    }
    if (status === 404) {
      return { ok: true, status, events: [] };
    }
    if (status === 429) {
      reason = 'rate_limited';
      if (attempts <= maxRetries) {
        const retryAfter = parseRetryAfterHeader(response, Date.now());
        const delay =
          retryAfter !== null
            ? Math.min(retryAfter, maxRetryDelayMs)
            : backoffDelay(DEFAULTS.retryBaseMs, attempts, maxRetryDelayMs);
        await sleep(delay);
        continue;
      }
      break;
    }
    if (RETRYABLE_STATUS.has(status)) {
      reason = `http_${status}`;
      if (attempts <= maxRetries) {
        await sleep(backoffDelay(DEFAULTS.retryBaseMs, attempts, maxRetryDelayMs));
        continue;
      }
      break;
    }
    reason = status >= 300 && status < 400 ? 'redirect_refused' : `http_${status}`;
    break;
  }

  return { ok: false, status: 0, events: [], reason };
}

// Requires the exact opaque event_id and request_id, and deep-equal sample trace.
export function verifyTraceQueryResult(queryResult, expected = {}) {
  if (!queryResult || queryResult.ok !== true) {
    return { verified: false, reason: (queryResult && queryResult.reason) || 'query_failed' };
  }
  const events = Array.isArray(queryResult.events) ? queryResult.events : [];
  if (events.length === 0) return { verified: false, reason: 'not_found' };
  const requestId = typeof expected.requestId === 'string' ? expected.requestId : '';
  const eventId = typeof expected.eventId === 'string' ? expected.eventId : '';
  if (!requestId || !eventId || expected.trace === undefined) {
    return { verified: false, reason: 'missing_expectation' };
  }
  const match = events.find(
    (event) =>
      event &&
      typeof event === 'object' &&
      event.attrs &&
      typeof event.attrs === 'object' &&
      typeof event.attrs.request_id === 'string' &&
      event.attrs.request_id === requestId
  );
  if (!match) return { verified: false, reason: 'request_id_mismatch' };
  if (typeof match.event_id !== 'string' || match.event_id !== eventId) {
    return { verified: false, reason: 'event_id_mismatch' };
  }
  const trace =
    match.payloads && typeof match.payloads === 'object' ? match.payloads.trace : undefined;
  if (!isDeepStrictEqual(trace, expected.trace)) {
    return { verified: false, reason: 'payload_mismatch' };
  }
  return {
    verified: true,
    reason: 'verified',
    eventId: match.event_id,
    requestId: match.attrs.request_id
  };
}