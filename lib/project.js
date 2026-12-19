import { spawn, execFile } from 'node:child_process';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import { LineSplitter } from './line-splitter.js';
import { LogStore } from './log-store.js';
import { LogWriter } from './log-writer.js';
import { sleep, stripAnsi } from './util.js';

const IS_WINDOWS = process.platform === 'win32';
const MAX_LINE_LENGTH = 16384;
const WRITER_HIGH_WATERMARK = 400;
const WRITER_LOW_WATERMARK = 80;

function isAlive(child) {
  return Boolean(child && child.exitCode === null && child.signalCode === null);
}

// Python 3 executables to try, in order. On Windows the "py -3" launcher is
// the most reliable; on other systems python3 comes first.
const PYTHON_CANDIDATES = IS_WINDOWS
  ? [
      { command: 'py', prefix: ['-3'] },
      { command: 'python', prefix: [] },
      { command: 'python3', prefix: [] }
    ]
  : [
      { command: 'python3', prefix: [] },
      { command: 'python', prefix: [] }
    ];
let cachedPython = null;

function findPython() {
  if (cachedPython) return Promise.resolve(cachedPython);
  const tryCandidate = (index) => {
    if (index >= PYTHON_CANDIDATES.length) return Promise.resolve(null);
    const candidate = PYTHON_CANDIDATES[index];
    return new Promise((resolve) => {
      execFile(
        candidate.command,
        [...candidate.prefix, '--version'],
        { windowsHide: true, timeout: 5000 },
        (error) => {
          if (!error) {
            cachedPython = candidate;
            resolve(candidate);
          } else {
            resolve(tryCandidate(index + 1));
          }
        }
      );
    });
  };
  return tryCandidate(0);
}

export class Project extends EventEmitter {
  constructor(definition, context) {
    super();
    this.definition = definition;
    this.context = context;
    this.id = definition.id;

    this.status = 'stopped';
    this.child = null;
    this.pid = null;
    this.startedAt = null;
    this.lastUptimeMs = 0;
    this.restarts = 0;
    this.autoRestarts = 0;
    this.restartAttempts = 0;
    this.restartTimer = null;
    this.nextRestartAt = null;
    this.expectedStop = false;
    this.lastExit = null;
    this.lastError = null;

    this.metrics = {
      cpu: 0,
      memoryBytes: 0,
      memoryMB: 0,
      processCount: 0,
      updatedAt: 0
    };

    this.alert = {
      active: false,
      type: null,
      message: '',
      since: null,
      lastRestartAt: 0
    };

    this._breachCount = 0;
    this._stableTimer = null;
    this._splitters = [];
    this._streamsPaused = false;
    this._closingNotified = false;

    this.logs = new LogStore(context.tailLines);
    this.writer = new LogWriter({
      directory: path.join(context.logsDir, definition.id),
      projectId: definition.id,
      maxFileSizeBytes: Math.round(context.logSettings.maxFileSizeMB * 1024 * 1024),
      maxFiles: context.logSettings.maxFiles,
      maxDays: context.logSettings.maxDays
    });

    this.writer.on('error', (error) => {
      console.error(`[logs:${this.id}] ${error.message}`);
    });
    this.writer.on('drain', () => {
      if (!this._streamsPaused || !this.child) return;
      this._streamsPaused = false;
      this.child.stdout?.resume();
      this.child.stderr?.resume();
    });
  }

  get resolvedCwd() {
    return path.resolve(this.context.configDir, this.definition.cwd || '.');
  }

  get resolvedScript() {
    const script = this.definition.script;
    return path.isAbsolute(script) ? path.normalize(script) : path.resolve(this.resolvedCwd, script);
  }

  get running() {
    return this.status === 'running' || this.status === 'starting';
  }

  get state() {
    const uptimeMs = this.startedAt ? Math.max(0, Date.now() - this.startedAt) : 0;
    return {
      id: this.id,
      name: this.definition.name,
      status: this.status,
      pid: this.pid,
      startedAt: this.startedAt,
      uptimeMs,
      lastUptimeMs: this.lastUptimeMs,
      restarts: this.restarts,
      autoRestarts: this.autoRestarts,
      restartAttempts: this.restartAttempts,
      nextRestartAt: this.nextRestartAt,
      lastExit: this.lastExit,
      lastError: this.lastError,
      metrics: { ...this.metrics },
      alert: { ...this.alert },
      autoStart: this.definition.autoStart,
      restart: { ...this.definition.restart },
      alerts: { ...this.definition.alerts },
      runtime: this.definition.runtime,
      script: this.definition.script,
      cwd: this.definition.cwd,
      memoryLimitMB: this.definition.memoryLimitMB,
      resolvedScript: this.resolvedScript,
      resolvedCwd: this.resolvedCwd,
      logFile: this.writer.currentPath,
      logLines: this.logs.size
    };
  }

  configSnapshot() {
    return {
      ...structuredClone(this.definition),
      resolvedCwd: this.resolvedCwd,
      resolvedScript: this.resolvedScript
    };
  }

  tail(limit) {
    return this.logs.tail(limit);
  }

  _emitState() {
    this.emit('state', this.state);
  }

  addLog(stream, text, timestamp = Date.now()) {
    const clean = stripAnsi(String(text ?? '')).replace(/\0/g, '');
    const entry = this.logs.add(stream, clean, timestamp);
    this.writer.append(stream, clean, timestamp);
    this.emit('log', entry);

    if (stream === 'stdout' || stream === 'stderr') {
      this._detectCommonErrors(clean);
    }

    if (this.writer.pending > WRITER_HIGH_WATERMARK) {
      this._pauseStreams();
    }
  }

  _detectCommonErrors(text) {
    if (/EADDRINUSE/i.test(text)) {
      this.lastError = 'المنفذ مستخدم بالفعل (EADDRINUSE).';
    } else if (/Cannot find module|MODULE_NOT_FOUND/i.test(text)) {
      this.lastError = 'تعذر العثور على وحدة أو ملف مطلوب (MODULE_NOT_FOUND).';
    } else if (/EACCES|EPERM/i.test(text)) {
      this.lastError = 'تم رفض الوصول إلى ملف أو مجلد (EACCES/EPERM).';
    }
  }

  _pauseStreams() {
    if (this._streamsPaused || !this.child) return;
    this._streamsPaused = true;
    this.child.stdout?.pause();
    this.child.stderr?.pause();
  }

  async start(trigger = 'manual') {
    if (this.running || this.status === 'stopping') return this.state;

    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    this.nextRestartAt = null;
    this.expectedStop = false;
    this._closingNotified = false;
    this.lastError = null;

    if (trigger === 'manual') {
      this.restartAttempts = 0;
    }

    const cwd = this.resolvedCwd;
    const script = this.resolvedScript;

    if (!this._pathsAreValid(cwd, script)) {
      return this.state;
    }

    this.status = 'starting';
    this._emitState();
    this.addLog('system', `بدء تشغيل «${this.definition.name}»...`);

    const runtime = this.definition.runtime === 'python' ? 'python' : 'node';
    let command;
    let launchArgs;

    if (runtime === 'python') {
      const python = await findPython();
      if (!python) {
        this._failPermanently('Python غير مثبت أو غير موجود في PATH. ثبّت Python 3 أو اختر Node.js.');
        return this.state;
      }
      // -u keeps stdout/stderr unbuffered so logs show up right away.
      command = python.command;
      launchArgs = [...python.prefix, '-u', script, ...this.definition.args];
    } else {
      // Cap the Node.js heap for this project. Command-line flags override
      // NODE_OPTIONS, so the limit always wins over env values.
      const nodeArgs = [];
      const memoryLimitMB = Number(this.definition.memoryLimitMB);
      if (Number.isFinite(memoryLimitMB) && memoryLimitMB > 0) {
        nodeArgs.push(`--max-old-space-size=${Math.round(memoryLimitMB)}`);
      }
      nodeArgs.push(script, ...this.definition.args);
      command = process.execPath;
      launchArgs = nodeArgs;
    }

    let child;
    try {
      child = spawn(command, launchArgs, {
        cwd,
        env: {
          ...process.env,
          ...this.definition.env,
          FORCE_COLOR: '0',
          NODE_HOST_PANEL: '1',
          NODE_HOST_PANEL_PROJECT: this.id
        },
        windowsHide: true,
        detached: !IS_WINDOWS,
        stdio: ['ignore', 'pipe', 'pipe']
      });
    } catch (error) {
      this._failPermanently(`تعذر تشغيل العملية: ${error.message}`);
      return this.state;
    }

    this.child = child;
    this.pid = child.pid || null;
    this._closingNotified = false;

    const stdoutSplitter = new LineSplitter((line) => this.addLog('stdout', line), {
      maxLineLength: MAX_LINE_LENGTH,
      idleFlushMs: 400
    });
    const stderrSplitter = new LineSplitter((line) => this.addLog('stderr', line), {
      maxLineLength: MAX_LINE_LENGTH,
      idleFlushMs: 400
    });
    this._splitters = [stdoutSplitter, stderrSplitter];

    child.stdout?.on('data', (chunk) => stdoutSplitter.push(chunk));
    child.stderr?.on('data', (chunk) => stderrSplitter.push(chunk));
    child.stdout?.on('error', () => {});
    child.stderr?.on('error', () => {});

    child.on('spawn', () => {
      if (this.child !== child) return;
      this.status = 'running';
      this.startedAt = Date.now();
      this.lastError = null;
      this.addLog('system', `العملية تعمل الآن · PID ${child.pid}`);
      this._armStableReset();
      this._emitState();
    });

    child.on('error', (error) => {
      if (this.child !== child) return;
      this.addLog('system', `فشل تشغيل العملية: ${error.message}`);
      this._failPermanently(`فشل تشغيل العملية: ${error.message}`);
    });

    child.on('close', (code, signal) => {
      if (this.child !== child) return;
      this.child = null;
      this._onClose(code, signal);
    });

    return this.state;
  }

  _pathsAreValid(cwd, script) {
    try {
      const cwdStat = fs.statSync(cwd);
      if (!cwdStat.isDirectory()) {
        this._failPermanently(`مجلد العمل ليس مجلداً: ${cwd}`);
        return false;
      }
    } catch {
      this._failPermanently(`مجلد العمل غير موجود: ${cwd}`);
      return false;
    }

    try {
      const scriptStat = fs.statSync(script);
      if (!scriptStat.isFile()) {
        this._failPermanently(`مسار المشروع ليس ملفاً: ${script}`);
        return false;
      }
    } catch {
      this._failPermanently(`ملف المشروع غير موجود: ${script}`);
      return false;
    }

    return true;
  }

  _failPermanently(message) {
    this._clearStableReset();
    for (const splitter of this._splitters) splitter.end();
    this._splitters = [];
    this._streamsPaused = false;
    this.child = null;
    this.pid = null;
    this.startedAt = null;
    this.nextRestartAt = null;
    this.status = 'crashed';
    this.lastError = message;
    this.addLog('system', `خطأ: ${message}`);
    this._resetMetrics();
    this._emitState();
    this.emit('crash', {
      projectId: this.id,
      message,
      code: null,
      signal: null
    });
  }

  _armStableReset() {
    this._clearStableReset();
    const resetAfter = this.definition.restart.resetAfterMs;
    if (!Number.isFinite(resetAfter) || resetAfter <= 0) return;
    this._stableTimer = setTimeout(() => {
      this._stableTimer = null;
      if (this.restartAttempts !== 0) {
        this.restartAttempts = 0;
        this._emitState();
      }
    }, resetAfter);
    this._stableTimer.unref?.();
  }

  _clearStableReset() {
    if (this._stableTimer) {
      clearTimeout(this._stableTimer);
      this._stableTimer = null;
    }
  }

  _onClose(code, signal) {
    this._clearStableReset();
    for (const splitter of this._splitters) splitter.end();
    this._splitters = [];
    this._streamsPaused = false;

    const uptimeMs = this.startedAt ? Math.max(0, Date.now() - this.startedAt) : 0;
    this.lastUptimeMs = uptimeMs;
    this.startedAt = null;
    this.pid = null;
    this._resetMetrics();

    const wasExpected = this.expectedStop;
    this.expectedStop = false;
    this.lastExit = {
      code,
      signal,
      at: Date.now(),
      uptimeMs
    };

    if (wasExpected) {
      this.status = 'stopped';
      this.addLog('system', 'تم إيقاف المشروع.');
      this._emitState();
      return;
    }

    if (code === 0 && !signal) {
      this.status = 'stopped';
      this.addLog('system', 'انتهت العملية بنجاح (exit code 0).');
      this._emitState();
      return;
    }

    this.status = 'crashed';
    const exitText = signal ? `signal ${signal}` : `exit code ${code}`;
    this.lastError = this.lastError || `توقف غير متوقع (${exitText}).`;
    this.addLog('system', `انهار المشروع (${exitText}).`);
    this.emit('crash', {
      projectId: this.id,
      message: this.lastError,
      code,
      signal
    });
    this._emitState();
    this._scheduleRestart();
  }

  _scheduleRestart() {
    const restart = this.definition.restart;
    if (!restart.enabled) {
      this.addLog('system', 'إعادة التشغيل التلقائي معطّلة لهذا المشروع.');
      return;
    }
    if (restart.maxAttempts <= 0) {
      this.addLog('system', 'الحد الأقصى لمحاولات إعادة التشغيل صفر.');
      return;
    }
    if (this.restartAttempts >= restart.maxAttempts) {
      this.addLog(
        'system',
        `تم استنفاد محاولات إعادة التشغيل (${this.restartAttempts}/${restart.maxAttempts}).`
      );
      return;
    }

    this.restartAttempts += 1;
    const exponential = restart.initialDelayMs * 2 ** (this.restartAttempts - 1);
    const baseDelay = Math.min(restart.maxDelayMs, exponential);
    const jitter = baseDelay * 0.15 * (Math.random() * 2 - 1);
    const delay = Math.max(250, Math.min(restart.maxDelayMs, Math.round(baseDelay + jitter)));

    this.nextRestartAt = Date.now() + delay;
    this.addLog(
      'system',
      `إعادة التشغيل خلال ${(delay / 1000).toFixed(1)} ثانية ` +
        `(محاولة ${this.restartAttempts}/${restart.maxAttempts}).`
    );
    this._emitState();

    this.restartTimer = setTimeout(() => {
      this.restartTimer = null;
      this.nextRestartAt = null;
      if (this.expectedStop) return;
      this.restarts += 1;
      this.autoRestarts += 1;
      this.start('auto').catch((error) => {
        this.addLog('system', `فشل بدء إعادة التشغيل: ${error.message}`);
      });
    }, delay);
    this.restartTimer.unref?.();
  }

  async stop(reason = 'manual') {
    const activeChild = this.child;
    this.expectedStop = true;
    this.nextRestartAt = null;

    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    this._clearStableReset();

    if (!activeChild || !isAlive(activeChild)) {
      this.child = null;
      this.pid = null;
      this.startedAt = null;
      this.status = 'stopped';
      this._resetMetrics();
      if (reason !== 'restart') this.addLog('system', 'المشروع متوقف.');
      this._emitState();
      return this.state;
    }

    this.status = 'stopping';
    this._emitState();
    this.addLog('system', 'إيقاف شجرة العمليات...');

    await this._killTree(activeChild.pid);
    await this._waitForExit(activeChild, 6000);

    if (this.child === activeChild) {
      this.addLog('system', 'محاولة إنهاء قسري إضافية...');
      await this._killTree(activeChild.pid);
      await sleep(800);
    }

    if (this.child === activeChild) {
      this.child = null;
      this.pid = null;
      this.startedAt = null;
      this.status = 'stopped';
      this._resetMetrics();
      this.addLog('system', 'تحذير: لم تتأكد عملية الإيقاف. تحقق من مدير المهام.');
      this._emitState();
    }

    return this.state;
  }

  async restart(trigger = 'manual') {
    if (this.status === 'stopping') return this.state;
    this.restarts += 1;
    if (trigger === 'alert') this.autoRestarts += 1;

    await this.stop('restart');
    if (this.expectedStop) this.expectedStop = false;
    if (trigger === 'manual' || trigger === 'alert') this.restartAttempts = 0;
    // Short pause so the old connections close fully before the new process starts.
    this.addLog('system', `إعادة تشغيل «${this.definition.name}» بعد لحظات...`);
    await sleep(1500);
    if (this.expectedStop) return this.state;
    return this.start(trigger);
  }

  _killTree(pid) {
    if (!pid) return Promise.resolve();

    if (IS_WINDOWS) {
      return new Promise((resolve) => {
        execFile(
          'taskkill',
          ['/PID', String(pid), '/T', '/F'],
          { windowsHide: true },
          () => resolve()
        );
      });
    }

    return new Promise((resolve) => {
      try {
        process.kill(-pid, 'SIGTERM');
      } catch {
        try {
          process.kill(pid, 'SIGTERM');
        } catch {
          // already gone
        }
      }

      const forceTimer = setTimeout(() => {
        try {
          process.kill(-pid, 'SIGKILL');
        } catch {
          try {
            process.kill(pid, 'SIGKILL');
          } catch {
            // already gone
          }
        }
      }, 3000);
      forceTimer.unref?.();
      resolve();
    });
  }

  async _waitForExit(child, timeoutMs) {
    if (this.child !== child) return;
    await new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer);
        child.off('close', done);
        resolve();
      };
      const timer = setTimeout(done, timeoutMs);
      child.once('close', done);
    });
  }

  updateMetrics(sample) {
    if (this.status !== 'running') {
      this._resetMetrics();
      return;
    }

    this.metrics = {
      cpu: Number(sample.cpu) || 0,
      memoryBytes: Number(sample.memoryBytes) || 0,
      memoryMB: (Number(sample.memoryBytes) || 0) / (1024 * 1024),
      processCount: Number(sample.processCount) || 0,
      updatedAt: Date.now()
    };

    this._evaluateAlerts();
  }

  _resetMetrics() {
    this.metrics = {
      cpu: 0,
      memoryBytes: 0,
      memoryMB: 0,
      processCount: 0,
      updatedAt: 0
    };
    this._breachCount = 0;
    if (this.alert.active) {
      this.alert = {
        ...this.alert,
        active: false,
        type: null,
        message: '',
        since: null
      };
      const message = 'عاد استهلاك المشروع إلى الوضع الطبيعي.';
      this.addLog('system', message);
      this.emit('alert', { kind: 'cleared', projectId: this.id, message });
    }
  }

  _evaluateAlerts() {
    const limits = this.definition.alerts;
    if (limits.memoryMB <= 0 && limits.cpuPercent <= 0) {
      if (this.alert.active) {
        this.alert = { ...this.alert, active: false, type: null, message: '', since: null };
      }
      return;
    }

    let breach = null;
    if (limits.memoryMB > 0 && this.metrics.memoryMB > limits.memoryMB) {
      breach = {
        type: 'memory',
        message: `تجاوز حد الذاكرة: ${this.metrics.memoryMB.toFixed(1)} MB من ${limits.memoryMB} MB.`
      };
    } else if (limits.cpuPercent > 0 && this.metrics.cpu > limits.cpuPercent) {
      breach = {
        type: 'cpu',
        message: `تجاوز حد المعالج: ${this.metrics.cpu.toFixed(1)}% من ${limits.cpuPercent}%.`
      };
    }

    if (!breach) {
      this._breachCount = 0;
      if (this.alert.active) {
        this.alert = { ...this.alert, active: false, type: null, message: '', since: null };
        this.addLog('system', 'عاد استهلاك المشروع إلى الوضع الطبيعي.');
        this.emit('alert', {
          kind: 'cleared',
          projectId: this.id,
          message: 'عاد استهلاك المشروع إلى الوضع الطبيعي.'
        });
      }
      return;
    }

    this._breachCount += 1;
    if (!this.alert.active) {
      if (this._breachCount < 2) return;
      this.alert = {
        ...this.alert,
        active: true,
        type: breach.type,
        message: breach.message,
        since: Date.now()
      };
      this.addLog('system', `تنبيه: ${breach.message}`);
      this.emit('alert', {
        kind: 'limit',
        projectId: this.id,
        message: breach.message,
        type: breach.type
      });
    } else {
      this.alert = { ...this.alert, message: breach.message, type: breach.type };
    }

    if (limits.autoRestart && Date.now() - this.alert.lastRestartAt >= limits.cooldownMs) {
      this.alert = { ...this.alert, lastRestartAt: Date.now() };
      this.addLog('system', 'إعادة تشغيل تلقائية بسبب تجاوز حد الاستهلاك.');
      this.emit('alert', {
        kind: 'restart',
        projectId: this.id,
        message: `إعادة تشغيل تلقائية: ${breach.message}`
      });
      this.restart('alert').catch((error) => {
        this.addLog('system', `تعذرت إعادة التشغيل التلقائية: ${error.message}`);
      });
    }
  }

  updateDefinition(definition, context = null) {
    this.definition = definition;
    if (context) {
      this.context.tailLines = context.tailLines;
      this.context.logSettings = { ...context.logSettings };
    }
    this.logs.setLimit(this.context.tailLines);
    this.writer.updateSettings({
      maxFileSizeBytes: Math.round(this.context.logSettings.maxFileSizeMB * 1024 * 1024),
      maxFiles: this.context.logSettings.maxFiles,
      maxDays: this.context.logSettings.maxDays
    });
    this._emitState();
    this.emit('config', this.configSnapshot());
  }

  async dispose() {
    await this.stop('shutdown');
    await this.writer.close();
    this.removeAllListeners();
  }
}
