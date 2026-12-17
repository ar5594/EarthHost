import { EventEmitter } from 'node:events';
import pidtree from 'pidtree';
import pidusage from 'pidusage';

export class MetricsCollector extends EventEmitter {
  constructor(manager, options) {
    super();
    this.manager = manager;
    this.intervalMs = options.intervalMs;
    this.treeRefreshMs = options.treeRefreshMs;

    this.timer = null;
    this.stopped = false;
    this.sampling = false;
    this.childrenMap = null;
    this.allPids = null;
    this.treeAt = 0;
    this.lastErrorAt = 0;
  }

  start() {
    this.stopped = false;
    this._schedule(900);
  }

  stop() {
    this.stopped = true;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  _schedule(delay = this.intervalMs) {
    if (this.stopped) return;
    this.timer = setTimeout(() => this._tick(), delay);
    this.timer.unref?.();
  }

  async _tick() {
    if (this.stopped || this.sampling) return;
    this.sampling = true;
    try {
      await this._sample();
    } catch (error) {
      this._reportError(error);
    } finally {
      this.sampling = false;
      this._schedule();
    }
  }

  async _sample() {
    const running = this.manager
      .list()
      .filter((project) => project.status === 'running' && project.pid);

    if (running.length === 0) return;

    const trees = await this._getTrees(running);
    const pidSet = new Set();
    for (const pids of trees.values()) {
      for (const pid of pids) pidSet.add(pid);
    }

    let stats = {};
    if (pidSet.size > 0) {
      try {
        stats = await pidusage(Array.from(pidSet), {
          maxage: Math.max(15000, this.intervalMs * 6)
        });
      } catch (error) {
        this._reportError(error);
        stats = {};
      }
    }

    for (const project of running) {
      const pids = trees.get(project.id) || [project.pid];
      const projectAgeMs = project.startedAt ? Date.now() - project.startedAt : 0;
      let cpu = 0;
      let memoryBytes = 0;
      let processCount = 0;

      for (const pid of pids) {
        const entry = stats[pid] || stats[String(pid)];
        if (!entry) continue;

        // Windows reuses PIDs. A stale tree cache can therefore point at an
        // unrelated process that happens to have inherited the same PID.
        // Real descendants cannot be older than their project process.
        if (
          pid !== project.pid &&
          Number.isFinite(entry.elapsed) &&
          projectAgeMs > 0 &&
          entry.elapsed > projectAgeMs + 15000
        ) {
          continue;
        }

        cpu += Number(entry.cpu) || 0;
        memoryBytes += Number(entry.memory) || 0;
        processCount += 1;
      }

      project.updateMetrics({ cpu, memoryBytes, processCount });
    }

    this.emit('sample', this.manager.getStates());
  }

  async _getTrees(running) {
    const now = Date.now();
    const needsRefresh =
      !this.childrenMap ||
      now - this.treeAt >= this.treeRefreshMs ||
      running.some((project) => this.allPids && !this.allPids.has(project.pid));

    if (needsRefresh) {
      await this._refreshTree();
    }

    const trees = new Map();
    for (const project of running) {
      const root = project.pid;
      if (!root) continue;

      if (!this.childrenMap) {
        trees.set(project.id, [root]);
        continue;
      }

      const result = [];
      const visited = new Set();
      const queue = [root];
      while (queue.length > 0) {
        const pid = queue.shift();
        if (visited.has(pid)) continue;
        visited.add(pid);
        result.push(pid);
        const children = this.childrenMap.get(pid);
        if (children) {
          for (const child of children) {
            if (!visited.has(child)) queue.push(child);
          }
        }
      }
      trees.set(project.id, result);
    }
    return trees;
  }

  async _refreshTree() {
    try {
      const list = await pidtree(-1, { advanced: true });
      const childrenMap = new Map();
      const allPids = new Set();

      for (const item of list) {
        if (!item || !Number.isFinite(item.pid)) continue;
        allPids.add(item.pid);
        if (!childrenMap.has(item.ppid)) childrenMap.set(item.ppid, []);
        childrenMap.get(item.ppid).push(item.pid);
      }

      this.childrenMap = childrenMap;
      this.allPids = allPids;
      this.treeAt = Date.now();
    } catch (error) {
      this._reportError(error);
      if (!this.childrenMap) {
        this.childrenMap = new Map();
        this.allPids = new Set();
        this.treeAt = Date.now();
      }
    }
  }

  _reportError(error) {
    const now = Date.now();
    if (now - this.lastErrorAt < 60000) return;
    this.lastErrorAt = now;
    const message = error?.message || String(error);
    console.warn(`[metrics] تعذر قياس الموارد: ${message}`);
  }
}
