import fsp from 'node:fs/promises';
import { EventEmitter } from 'node:events';
import path from 'node:path';
import { localDateKey } from './util.js';

const STREAM_LABEL = {
  stdout: 'OUT',
  stderr: 'ERR',
  system: 'SYS'
};

const LOG_FILE_RE = /^(\d{4}-\d{2}-\d{2})(?:\.\d+)?\.log$/;

/**
 * Asynchronous append-only writer.
 * All writes are serialized, so a slow disk never stores an unbounded number of
 * buffers as long as the producer uses the `pending` counter for backpressure.
 */
export class LogWriter extends EventEmitter {
  constructor(options) {
    super();
    this.directory = options.directory;
    this.projectId = options.projectId;
    this.maxFileSizeBytes = options.maxFileSizeBytes;
    this.maxFiles = options.maxFiles;
    this.maxDays = options.maxDays;

    this.queue = [];
    this.writing = false;
    this.accepting = true;
    this.closed = false;
    this.handle = null;
    this.currentDate = null;
    this.currentPath = null;
    this.currentSize = 0;
    this.lastCleanupDate = null;
  }

  get pending() {
    return this.queue.length;
  }

  updateSettings(options) {
    this.maxFileSizeBytes = options.maxFileSizeBytes;
    this.maxFiles = options.maxFiles;
    this.maxDays = options.maxDays;
  }

  append(stream, text, timestamp = Date.now()) {
    if (!this.accepting || this.closed) return;
    const label = STREAM_LABEL[stream] || String(stream || 'LOG').toUpperCase();
    const safeText = String(text ?? '').replace(/\r?\n/g, '\\n');
    const line = `[${new Date(timestamp).toISOString()}] [${label}] ${safeText}\n`;
    this.queue.push({ timestamp, bytes: Buffer.from(line, 'utf8') });
    this._pump();
  }

  async _pump() {
    if (this.writing || this.closed) return;
    this.writing = true;

    try {
      while (this.queue.length > 0) {
        const item = this.queue.shift();
        try {
          await this._ensureFile(item.timestamp, item.bytes.length);
          await this.handle.write(item.bytes);
          this.currentSize += item.bytes.length;
        } catch (error) {
          this.emit('error', error);
          try {
            await this._closeHandle();
          } catch {
            // ignore close errors and retry with a fresh file next time
          }
        }
      }
    } finally {
      this.writing = false;
      if (this.queue.length > 0) {
        this._pump();
      } else {
        this.emit('drain');
        this.emit('idle');
      }
    }
  }

  async _ensureFile(timestamp, incomingBytes) {
    const date = localDateKey(timestamp);
    if (this.currentDate !== date) {
      await this._closeHandle();
      await this._cleanupOldFiles(date);
      await this._openFile(date);
    }

    if (this.currentSize > 0 && this.currentSize + incomingBytes > this.maxFileSizeBytes) {
      await this._rotate(date);
    }
  }

  async _openFile(date) {
    await fsp.mkdir(this.directory, { recursive: true });
    this.currentDate = date;
    this.currentPath = path.join(this.directory, `${date}.log`);
    this.handle = await fsp.open(this.currentPath, 'a');
    const stat = await this.handle.stat();
    this.currentSize = stat.size;
  }

  async _closeHandle() {
    if (this.handle) {
      const handle = this.handle;
      this.handle = null;
      await handle.close();
    }
  }

  async _rotate(date) {
    await this._closeHandle();
    const base = path.join(this.directory, `${date}.log`);

    if (this.maxFiles <= 1) {
      await fsp.rm(base, { force: true });
    } else {
      await fsp.rm(path.join(this.directory, `${date}.${this.maxFiles - 1}.log`), { force: true });
      for (let index = this.maxFiles - 2; index >= 1; index -= 1) {
        const from = path.join(this.directory, `${date}.${index}.log`);
        const to = path.join(this.directory, `${date}.${index + 1}.log`);
        try {
          await fsp.rename(from, to);
        } catch (error) {
          if (error.code !== 'ENOENT') throw error;
        }
      }
      try {
        await fsp.rename(base, path.join(this.directory, `${date}.1.log`));
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }

    await this._openFile(date);
  }

  async _cleanupOldFiles(currentDate) {
    if (this.lastCleanupDate === currentDate) return;
    this.lastCleanupDate = currentDate;

    const cutoff = new Date();
    cutoff.setHours(0, 0, 0, 0);
    cutoff.setDate(cutoff.getDate() - (this.maxDays - 1));
    const cutoffKey = localDateKey(cutoff.getTime());

    let entries;
    try {
      entries = await fsp.readdir(this.directory, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const match = LOG_FILE_RE.exec(entry.name);
      if (!match) continue;
      if (match[1] < cutoffKey && match[1] !== currentDate) {
        await fsp.rm(path.join(this.directory, entry.name), { force: true }).catch(() => {});
      }
    }
  }

  async flush() {
    while (this.writing || this.queue.length > 0) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  }

  async close() {
    if (this.closed) return;
    this.accepting = false;
    await this.flush();
    await this._closeHandle();
    this.closed = true;
  }
}
