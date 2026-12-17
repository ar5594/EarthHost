import { StringDecoder } from 'node:string_decoder';

/**
 * Splits a byte stream into lines without ever buffering the whole stream.
 * It understands CRLF, LF and CR (progress output) and flushes unfinished
 * lines after a short idle period so prompts without a trailing newline appear.
 */
export class LineSplitter {
  constructor(onLine, options = {}) {
    this.onLine = onLine;
    this.maxLineLength = options.maxLineLength || 16384;
    this.idleFlushMs = options.idleFlushMs || 400;
    this.decoder = new StringDecoder('utf8');
    this.buffer = '';
    this.skipLF = false;
    this.idleTimer = null;
    this.ended = false;
  }

  push(chunk) {
    if (this.ended) return;
    const text = this.decoder.write(chunk);
    if (!text) return;
    this._consume(text);
    this._armIdleFlush();
  }

  end() {
    if (this.ended) return;
    this.ended = true;
    this._clearIdle();
    const tail = this.decoder.end();
    if (tail) this._consume(tail);
    if (this.buffer.length > 0) this._emit(this.buffer);
    this.buffer = '';
  }

  _consume(text) {
    let segmentStart = 0;
    for (let index = 0; index < text.length; index += 1) {
      const code = text.charCodeAt(index);

      if (code === 10 && this.skipLF) {
        this.skipLF = false;
        segmentStart = index + 1;
        continue;
      }

      if (code === 13 || code === 10) {
        const line = this.buffer + text.slice(segmentStart, index);
        this.buffer = '';
        this.skipLF = code === 13;
        segmentStart = index + 1;
        this._emit(line);
        continue;
      }

      if (code !== 10) this.skipLF = false;
    }

    if (segmentStart < text.length) {
      this.buffer += text.slice(segmentStart);
    }

    while (this.buffer.length > this.maxLineLength) {
      const piece = this.buffer.slice(0, this.maxLineLength);
      this.buffer = this.buffer.slice(this.maxLineLength);
      this._emit(piece);
    }
  }

  _emit(line) {
    if (line === undefined || line === null) return;
    try {
      this.onLine(line);
    } catch (error) {
      console.error('[line-splitter] onLine failed:', error);
    }
  }

  _armIdleFlush() {
    this._clearIdle();
    if (this.buffer.length === 0) return;
    this.idleTimer = setTimeout(() => {
      if (this.buffer.length === 0) return;
      const line = this.buffer;
      this.buffer = '';
      this._emit(line);
    }, this.idleFlushMs);
    this.idleTimer.unref?.();
  }

  _clearIdle() {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
  }
}
