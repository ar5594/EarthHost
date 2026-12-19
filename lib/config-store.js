import fs from 'node:fs';
import path from 'node:path';
import { AppError, clampNumber, isLoopbackHost, isPlainObject } from './util.js';

const DEFAULT_CONFIG = {
  server: {
    host: '127.0.0.1',
    port: 3789,
    password: '',
    allowedHosts: []
  },
  monitor: {
    intervalMs: 2500,
    treeRefreshMs: 10000
  },
  logs: {
    directory: 'logs',
    maxFileSizeMB: 5,
    maxFiles: 4,
    maxDays: 14,
    tailLines: 1000
  },
  limits: {
    maxRunningProjects: 5,
    allowSystemFolders: false
  },
  projects: []
};

// Default Node.js heap limit for each project in MB (0 = no limit).
const DEFAULT_MEMORY_LIMIT_MB = 512;
const DEFAULT_MAX_RUNNING_PROJECTS = 5;
// Supported project runtimes. Node.js is the default for older configs.
const RUNTIMES = ['node', 'python'];
const DEFAULT_RUNTIME = 'node';

function normalizeRuntime(value) {
  const text = normalizeString(value).trim().toLowerCase();
  if (!text) return DEFAULT_RUNTIME;
  if (!RUNTIMES.includes(text)) {
    throw new AppError('نوع التشغيل (runtime) غير مدعوم. استخدم node أو python.');
  }
  return text;
}

function normalizeId(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function fallbackId(name, index = 0) {
  const slug = normalizeId(name);
  return slug || `project-${index + 1}`;
}

function normalizeString(value, fallback = '') {
  if (value === undefined || value === null) return fallback;
  return String(value);
}

function normalizeEnv(value) {
  if (!isPlainObject(value)) return {};
  const env = {};
  for (const [key, val] of Object.entries(value)) {
    const cleanKey = String(key).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(cleanKey)) {
      throw new AppError(`اسم متغير البيئة غير صالح: ${cleanKey || '(فارغ)'}`);
    }
    if (val === undefined || val === null) continue;
    env[cleanKey] = String(val);
  }
  return env;
}

function normalizeArgs(value) {
  if (!Array.isArray(value)) return [];
  if (value.length > 200) throw new AppError('عدد الوسائط كبير جداً (الحد 200).');
  return value.map((item) => {
    const arg = String(item);
    if (arg.includes('\0')) throw new AppError('الوسائط تحتوي على محرف غير صالح.');
    return arg;
  });
}

export function normalizeProject(raw, index = 0, options = {}) {
  if (!isPlainObject(raw)) {
    throw new AppError(`إعداد المشروع رقم ${index + 1} غير صالح.`);
  }

  const name = normalizeString(raw.name).trim();
  if (!name) throw new AppError('اسم المشروع مطلوب.');
  if (name.length > 120) throw new AppError('اسم المشروع طويل جداً.');

  const requestedId = normalizeId(raw.id);
  const id = requestedId || fallbackId(name, index);
  if (!/^[a-z0-9][a-z0-9_-]{0,47}$/.test(id)) {
    throw new AppError('المعرّف (ID) يجب أن يبدأ بحرف أو رقم ويحتوي على حروف إنجليزية وأرقام و _ أو - فقط.');
  }

  const script = normalizeString(raw.script).trim();
  if (!script) throw new AppError(`مسار الملف (script) مطلوب للمشروع «${name}».`);
  if (script.includes('\0')) throw new AppError('مسار الملف يحتوي على محرف غير صالح.');

  const cwd = normalizeString(raw.cwd, '.').trim() || '.';
  if (cwd.includes('\0')) throw new AppError('مجلد العمل يحتوي على محرف غير صالح.');

  const restartRaw = isPlainObject(raw.restart) ? raw.restart : {};
  const alertsRaw = isPlainObject(raw.alerts) ? raw.alerts : {};

  const restart = {
    enabled: restartRaw.enabled === undefined ? true : Boolean(restartRaw.enabled),
    maxAttempts: Math.round(clampNumber(restartRaw.maxAttempts, 8, 0, 100)),
    initialDelayMs: Math.round(clampNumber(restartRaw.initialDelayMs, 1000, 250, 600000)),
    maxDelayMs: Math.round(clampNumber(restartRaw.maxDelayMs, 30000, 500, 3600000)),
    resetAfterMs: Math.round(clampNumber(restartRaw.resetAfterMs, 60000, 5000, 86400000))
  };
  if (restart.maxDelayMs < restart.initialDelayMs) {
    restart.maxDelayMs = restart.initialDelayMs;
  }

  const alerts = {
    memoryMB: Math.round(clampNumber(alertsRaw.memoryMB, 0, 0, 1048576)),
    cpuPercent: Math.round(clampNumber(alertsRaw.cpuPercent, 0, 0, 100000)),
    autoRestart: Boolean(alertsRaw.autoRestart),
    cooldownMs: Math.round(clampNumber(alertsRaw.cooldownMs, 120000, 10000, 86400000))
  };

  return {
    id,
    name,
    runtime: normalizeRuntime(raw.runtime),
    script,
    cwd,
    memoryLimitMB: Math.round(clampNumber(raw.memoryLimitMB, DEFAULT_MEMORY_LIMIT_MB, 0, 1048576)),
    args: normalizeArgs(raw.args),
    env: normalizeEnv(raw.env),
    autoStart: Boolean(raw.autoStart),
    restart,
    alerts
  };
}

function normalizeAllowedHosts(value) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) throw new AppError('حقل server.allowedHosts يجب أن يكون مصفوفة.');
  const hosts = [];
  for (const item of value) {
    const host = normalizeString(item).trim().toLowerCase().replace(/^\[|\]$/g, '');
    if (!host) continue;
    if (!/^[a-z0-9.-]+$/.test(host)) {
      throw new AppError(`اسم المضيف غير صالح في server.allowedHosts: ${host}`);
    }
    if (!hosts.includes(host)) hosts.push(host);
  }
  return hosts;
}

function normalizeServer(raw = {}) {
  const host = normalizeString(raw.host, DEFAULT_CONFIG.server.host).trim() || DEFAULT_CONFIG.server.host;
  const port = Math.round(clampNumber(raw.port, DEFAULT_CONFIG.server.port, 1, 65535));
  const password = normalizeString(raw.password);
  const allowedHosts = normalizeAllowedHosts(raw.allowedHosts);
  if (!isLoopbackHost(host) && !password) {
    throw new AppError('منع التشغيل على الشبكة بدون كلمة مرور. أضف server.password أو استخدم 127.0.0.1.');
  }
  if (allowedHosts.length > 0 && !password) {
    throw new AppError('server.allowedHosts يتطلب server.password. أضف كلمة مرور أو اترك القائمة فارغة.');
  }
  return { host, port, password, allowedHosts };
}

function normalizeMonitor(raw = {}) {
  return {
    intervalMs: Math.round(clampNumber(raw.intervalMs, DEFAULT_CONFIG.monitor.intervalMs, 1000, 60000)),
    treeRefreshMs: Math.round(clampNumber(raw.treeRefreshMs, DEFAULT_CONFIG.monitor.treeRefreshMs, 2500, 600000))
  };
}

function normalizeLogs(raw = {}) {
  return {
    directory: normalizeString(raw.directory, DEFAULT_CONFIG.logs.directory).trim() || DEFAULT_CONFIG.logs.directory,
    maxFileSizeMB: clampNumber(raw.maxFileSizeMB, DEFAULT_CONFIG.logs.maxFileSizeMB, 0.25, 500),
    maxFiles: Math.round(clampNumber(raw.maxFiles, DEFAULT_CONFIG.logs.maxFiles, 1, 50)),
    maxDays: Math.round(clampNumber(raw.maxDays, DEFAULT_CONFIG.logs.maxDays, 1, 365)),
    tailLines: Math.round(clampNumber(raw.tailLines, DEFAULT_CONFIG.logs.tailLines, 100, 10000))
  };
}

function normalizeLimits(raw) {
  const source = isPlainObject(raw) ? raw : {};
  return {
    maxRunningProjects: Math.round(
      clampNumber(source.maxRunningProjects, DEFAULT_MAX_RUNNING_PROJECTS, 0, 100)
    ),
    allowSystemFolders: Boolean(source.allowSystemFolders)
  };
}

export function normalizeConfig(raw, configDir) {
  if (!isPlainObject(raw)) throw new AppError('ملف الإعدادات يجب أن يحتوي على كائن JSON.');

  const server = normalizeServer(raw.server);
  const monitor = normalizeMonitor(raw.monitor);
  const logs = normalizeLogs(raw.logs);
  const limits = normalizeLimits(raw.limits);
  const projectsRaw = raw.projects === undefined ? [] : raw.projects;
  if (!Array.isArray(projectsRaw)) throw new AppError('حقل projects يجب أن يكون مصفوفة.');

  const seen = new Set();
  const projects = projectsRaw.map((project, index) => {
    const normalized = normalizeProject(project, index);
    if (seen.has(normalized.id)) {
      throw new AppError(`معرّف المشروع مكرر: ${normalized.id}`);
    }
    seen.add(normalized.id);
    return normalized;
  });

  return {
    configDir,
    server,
    monitor,
    logs,
    limits,
    projects
  };
}

export class ConfigStore {
  constructor(filePath) {
    this.filePath = path.resolve(filePath);
    this.dir = path.dirname(this.filePath);
    this.raw = null;
    this.config = null;
    this.load();
  }

  load() {
    fs.mkdirSync(this.dir, { recursive: true });

    if (!fs.existsSync(this.filePath)) {
      fs.writeFileSync(this.filePath, `${JSON.stringify(DEFAULT_CONFIG, null, 2)}\n`, 'utf8');
    }

    let parsed;
    try {
      parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
    } catch (error) {
      throw new AppError(`تعذر قراءة config.json: ${error.message}`, 500, 'CONFIG_READ');
    }

    this.raw = parsed;
    this.config = normalizeConfig(parsed, this.dir);
    return this.config;
  }

  toSerializable() {
    return {
      server: { ...this.config.server },
      monitor: { ...this.config.monitor },
      logs: { ...this.config.logs },
      limits: { ...this.config.limits },
      projects: this.config.projects.map((project) => structuredClone(project))
    };
  }

  save() {
    const payload = `${JSON.stringify(this.toSerializable(), null, 2)}\n`;
    const tempPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tempPath, payload, 'utf8');
    try {
      fs.renameSync(tempPath, this.filePath);
    } catch {
      try {
        fs.copyFileSync(tempPath, this.filePath);
      } finally {
        try {
          fs.unlinkSync(tempPath);
        } catch {
          // A leftover temp file is harmless; the config itself is valid.
        }
      }
    }
    this.raw = this.toSerializable();
  }

  getProject(id) {
    return this.config.projects.find((project) => project.id === id) || null;
  }

  addProject(raw) {
    const project = normalizeProject(raw, this.config.projects.length);
    if (this.getProject(project.id)) {
      throw new AppError(`يوجد مشروع بالمعرّف «${project.id}» بالفعل.`);
    }
    this.config.projects.push(project);
    this.save();
    return project;
  }

  normalizeProjectUpdate(id, raw) {
    const index = this.config.projects.findIndex((project) => project.id === id);
    if (index === -1) throw new AppError('المشروع غير موجود.', 404, 'NOT_FOUND');
    const source = isPlainObject(raw) ? raw : {};
    // Keep the custom memory limit and runtime when an older client does not send them.
    const memoryLimitMB =
      source.memoryLimitMB === undefined ? this.config.projects[index].memoryLimitMB : source.memoryLimitMB;
    const runtime =
      source.runtime === undefined ? this.config.projects[index].runtime : source.runtime;
    return normalizeProject({ ...source, id, runtime, memoryLimitMB }, index);
  }

  updateProject(id, raw) {
    const index = this.config.projects.findIndex((project) => project.id === id);
    if (index === -1) throw new AppError('المشروع غير موجود.', 404, 'NOT_FOUND');
    const project = this.normalizeProjectUpdate(id, raw);
    this.config.projects[index] = project;
    this.save();
    return project;
  }

  removeProject(id) {
    const index = this.config.projects.findIndex((project) => project.id === id);
    if (index === -1) throw new AppError('المشروع غير موجود.', 404, 'NOT_FOUND');
    const [removed] = this.config.projects.splice(index, 1);
    this.save();
    return removed;
  }

  snapshot() {
    return {
      server: {
        host: this.config.server.host,
        port: this.config.server.port,
        passwordRequired: Boolean(this.config.server.password),
        allowedHosts: [...this.config.server.allowedHosts]
      },
      monitor: { ...this.config.monitor },
      logs: { ...this.config.logs },
      limits: { ...this.config.limits },
      projects: this.config.projects.map((project) => structuredClone(project))
    };
  }
}
