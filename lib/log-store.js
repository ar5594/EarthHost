export class LogStore {
  constructor(limit = 1000) {
    this.limit = limit;
    this.items = [];
    this.sequence = 0;
  }

  add(stream, text, timestamp = Date.now()) {
    const entry = {
      seq: ++this.sequence,
      ts: timestamp,
      stream,
      text
    };
    this.items.push(entry);
    if (this.items.length > this.limit) {
      this.items.splice(0, this.items.length - this.limit);
    }
    return entry;
  }

  tail(limit = this.limit) {
    const count = Math.max(0, Math.min(Number(limit) || 0, this.items.length));
    return this.items.slice(this.items.length - count);
  }

  clear() {
    this.items = [];
  }

  setLimit(limit) {
    this.limit = limit;
    if (this.items.length > this.limit) {
      this.items.splice(0, this.items.length - this.limit);
    }
  }

  get size() {
    return this.items.length;
  }
}
