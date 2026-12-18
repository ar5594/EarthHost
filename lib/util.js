import os from 'node:os';
import path from 'node:path';

export class AppError extends Error {
  constructor(message, status = 400, code = 'BAD_REQUEST') {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
  }
}

export function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function clampNumber(value, fallback, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

export function localDateKey(timestamp = Date.now()) {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDuration(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return '00:00:00';
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const base = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  return days > 0 ? `${days}ي ${base}` : base;
}

export function stripAnsi(value) {
  return String(value)
    .replace(/\u001b\][^\u0007]*(?:\u0007|\u001b\\)/g, '')
    .replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, '')
    .replace(/\u001b[@-_]/g, '');
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function safeJsonParse(value) {
  try {
    return { ok: true, value: JSON.parse(value) };
  } catch (error) {
    return { ok: false, error };
  }
}

export function isLoopbackHost(host) {
  const normalized = String(host || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  return normalized === '127.0.0.1' || normalized === 'localhost' || normalized === '::1';
}

// Names Windows reserves for devices. They are unsafe with or without an extension.
const WINDOWS_RESERVED_NAME = /^(con|prn|aux|nul|com[1-9]|lpt[1-9]|conin\$|conout\$)$/i;

// Checks one file or folder name from an upload against the Windows rules:
// no reserved device names, no ':' (alternate data streams), no trailing dots
// or spaces, and no characters Windows refuses in a name.
function isSafeUploadSegment(segment) {
  if (!segment || segment === '.' || segment === '..') return false;
  if (/[\u0000-\u001f<>:"|?*]/.test(segment)) return false;
  if (/[. ]$/.test(segment)) return false;
  const base = segment.split('.')[0];
  if (WINDOWS_RESERVED_NAME.test(base)) return false;
  return true;
}

// relativePath uses '/' between folders. Every part must be a safe name.
export function isSafeUploadPath(relativePath) {
  const value = String(relativePath || '').replace(/\\/g, '/');
  if (!value || value.includes('\0') || value.startsWith('/')) return false;
  const segments = value.split('/');
  return segments.every((segment) => isSafeUploadSegment(segment));
}

// Returns the folder path when it is a sensitive system folder, else ''.
export function sensitiveSystemFolder(directory) {
  const resolved = path.resolve(String(directory || ''));
  const fold = (value) => (process.platform === 'win32' ? value.toLowerCase() : value);
  const target = fold(resolved);
  const equals = (root) => {
    if (!root) return false;
    return target === fold(path.resolve(root));
  };
  const inside = (root) => {
    if (!root) return false;
    const base = fold(path.resolve(root));
    return target === base || target.startsWith(base + path.sep);
  };
  const driveRoot = path.parse(resolved).root;

  if (process.platform === 'win32') {
    const sysRoot = process.env.SystemRoot || process.env.windir || 'C:\\Windows';
    const protectedRoots = [
      sysRoot,
      process.env.ProgramFiles || 'C:\\Program Files',
      process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)',
      process.env.ProgramData || 'C:\\ProgramData',
      path.join(driveRoot, 'System Volume Information')
    ];
    for (const root of protectedRoots) {
      if (inside(root)) return resolved;
    }
    // The drive root, the Users root and the home folder itself are blocked.
    // Folders inside the home folder, like Desktop or Documents, stay allowed.
    if (equals(driveRoot) || equals(path.join(driveRoot, 'Users')) || equals(os.homedir())) {
      return resolved;
    }
    return '';
  }

  const protectedRoots = [
    '/etc',
    '/usr',
    '/bin',
    '/sbin',
    '/boot',
    '/dev',
    '/proc',
    '/sys',
    '/var',
    '/root',
    '/System',
    '/Library',
    '/Applications'
  ];
  for (const root of protectedRoots) {
    if (inside(root)) return resolved;
  }
  if (equals(driveRoot) || equals(os.homedir())) return resolved;
  return '';
}
