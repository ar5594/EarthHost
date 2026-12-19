import { initCursorGlow } from '/assets/cursor-glow.js';

const $ = (id) => document.getElementById(id);
const t = (key, params) => window.HostI18n.t(key, params);

const STATUS_LABEL_KEYS = {
  running: 'status.running',
  stopped: 'status.stopped',
  starting: 'status.starting',
  stopping: 'status.stopping',
  crashed: 'status.crashed'
};

const STATUS_STICKERS = {
  running: 'running',
  starting: 'restart',
  stopping: 'restart',
  stopped: 'stopped',
  crashed: 'crashed'
};

const TOAST_ICONS = {
  success: 'i-check-circle',
  error: 'i-x-circle',
  warn: 'i-alert',
  info: 'i-info'
};

const dom = {
  app: $('app'),
  connection: $('connection'),
  connectionText: $('connectionText'),
  projectCount: $('projectCount'),
  runningCount: $('runningCount'),
  projectList: $('projectList'),
  emptyState: $('emptyState'),
  projectView: $('projectView'),
  statusPill: $('statusPill'),
  statusSticker: $('statusSticker'),
  projectName: $('projectName'),
  projectSubtitle: $('projectSubtitle'),
  projectPathText: $('projectPathText'),
  startProjectBtn: $('startProjectBtn'),
  stopProjectBtn: $('stopProjectBtn'),
  restartProjectBtn: $('restartProjectBtn'),
  editProjectBtn: $('editProjectBtn'),
  deleteProjectBtn: $('deleteProjectBtn'),
  alertBanner: $('alertBanner'),
  alertSticker: $('alertSticker'),
  alertText: $('alertText'),
  cpuValue: $('cpuValue'),
  cpuSpark: $('cpuSpark'),
  cpuSparkArea: $('cpuSparkArea'),
  cpuHint: $('cpuHint'),
  memValue: $('memValue'),
  memSpark: $('memSpark'),
  memSparkArea: $('memSparkArea'),
  memHint: $('memHint'),
  uptimeValue: $('uptimeValue'),
  pidValue: $('pidValue'),
  restartsValue: $('restartsValue'),
  autoRestartsValue: $('autoRestartsValue'),
  processesValue: $('processesValue'),
  updatedValue: $('updatedValue'),
  logCount: $('logCount'),
  streamFilter: $('streamFilter'),
  logSearch: $('logSearch'),
  autoScroll: $('autoScroll'),
  clearLogsBtn: $('clearLogsBtn'),
  logsViewport: $('logsViewport'),
  logLines: $('logLines'),
  logEmpty: $('logEmpty'),
  logEmptyText: $('logEmptyText'),
  toasts: $('toasts'),
  offlineOverlay: $('offlineOverlay'),
  offlineTitle: $('offlineTitle'),
  offlineText: $('offlineText'),
  reloadBtn: $('reloadBtn'),
  themeToggleBtn: $('themeToggleBtn'),
  themeColorMeta: $('themeColorMeta'),
  brandLogo: $('brandLogo'),
  actionsBtn: $('actionsBtn'),
  actionsMenu: $('actionsMenu'),
  projectDialog: $('projectDialog'),
  projectForm: $('projectForm'),
  projectDialogTitle: $('projectDialogTitle'),
  projectDialogIcon: $('projectDialogIcon'),
  closeProjectDialogBtn: $('closeProjectDialogBtn'),
  projectCancelBtn: $('projectCancelBtn'),
  projectSubmitBtn: $('projectSubmitBtn'),
  projectFormError: $('projectFormError'),
  fieldName: $('fieldName'),
  fieldId: $('fieldId'),
  fieldScript: $('fieldScript'),
  fieldCwd: $('fieldCwd'),
  pickScriptBtn: $('pickScriptBtn'),
  scriptFileInput: $('scriptFileInput'),
  scriptUploadHint: $('scriptUploadHint'),
  pickFolderBtn: $('pickFolderBtn'),
  folderFileInput: $('folderFileInput'),
  pickLocalFolderBtn: $('pickLocalFolderBtn'),
  fieldLocalPath: $('fieldLocalPath'),
  localPathSuggest: $('localPathSuggest'),
  fieldRuntime: $('fieldRuntime'),
  runtimeSelect: $('runtimeSelect'),
  runtimeButton: $('runtimeButton'),
  runtimeLabel: $('runtimeLabel'),
  runtimeMenu: $('runtimeMenu'),
  memoryLimitField: $('memoryLimitField'),
  fieldMemoryLimit: $('fieldMemoryLimit'),
  memoryLimitMinus: $('memoryLimitMinus'),
  memoryLimitPlus: $('memoryLimitPlus'),
  memoryPresets: [...document.querySelectorAll('[data-memory-preset]')],
  confirmDialog: $('confirmDialog'),
  confirmText: $('confirmText'),
  confirmOkBtn: $('confirmOkBtn'),
  confirmOkLabel: $('confirmOkLabel'),
  confirmCancelBtn: $('confirmCancelBtn'),
  confirmCloseBtn: $('confirmCloseBtn'),
  runPathDialog: $('runPathDialog'),
  runPathForm: $('runPathForm'),
  runPathInput: $('runPathInput'),
  runPathError: $('runPathError'),
  runPathSubmitBtn: $('runPathSubmitBtn'),
  runPathCloseBtn: $('runPathCloseBtn'),
  runPathCancelBtn: $('runPathCancelBtn'),
  shutdownDialog: $('shutdownDialog'),
  shutdownStopBtn: $('shutdownStopBtn'),
  shutdownKeepBtn: $('shutdownKeepBtn'),
  shutdownCancelBtn: $('shutdownCancelBtn'),
  shutdownCancelX: $('shutdownCancelX'),
  sysCenterBtn: $('sysCenterBtn'),
  sysCenterBadge: $('sysCenterBadge'),
  sysTitleBadge: $('sysTitleBadge'),
  sysCenterBackdrop: $('sysCenterBackdrop'),
  sysCenterPanel: $('sysCenterPanel'),
  sysCenterBody: $('sysCenterBody'),
  sysRefreshBtn: $('sysRefreshBtn'),
  sysCloseBtn: $('sysCloseBtn'),
  sysCopyBtn: $('sysCopyBtn'),
  sysUpdated: $('sysUpdated')
};

const state = {
  projects: new Map(),
  definitions: new Map(),
  selectedId: null,
  logs: [],
  maxLogs: 1000,
  filterStream: 'all',
  search: '',
  ws: null,
  wsConnected: false,
  reconnectTimer: null,
  reconnectDelay: 1000,
  reconnectAttempts: 0,
  bootstrapped: false,
  shuttingDown: false,
  busyProjects: new Set(),
  busyGlobal: false,
  editingId: null,
  idTouched: false,
  uploadedIndex: false,
  intervalMs: 2500,
  server: null,
  searchTimer: null,
  logsLoadedFor: null,
  connectionMode: 'connecting',
  connectionKey: 'conn.connecting',
  offline: null,
  system: null,
  systemUpdatedAt: 0,
  systemOpen: false,
  projectSort: null,
  systemSections: { security: false, services: false, diagnostics: false, app: false, about: false },
  systemError: false,
  systemRefreshTimer: null,
  systemInterval: null,
  systemReturnFocus: null
};

/* ------------------------------------------------------------------ */
/* Stickers (lottie, lazy, hover or state driven)                       */
/* ------------------------------------------------------------------ */

const Stickers = (() => {
  const MAX_PLAYING = 3;
  const FALLBACKS = {
    running: '<circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="8.5" opacity=".45"/>',
    stopped: '<rect x="7" y="7" width="10" height="10" rx="1"/>',
    crashed: '<path d="M12 4 21 20H3L12 4Z"/><path d="M12 10v4"/><path d="M12 17h.01"/>',
    alert: '<path d="M12 4 21 20H3L12 4Z"/><path d="M12 10v4"/><path d="M12 17h.01"/>',
    restart: '<path d="M19 12a7 7 0 1 1-2-4.9M19 4v4h-4"/>'
  };

  const instances = new WeakMap();
  const all = new Set();
  const playing = new Set();
  const dataCache = new Map();
  const failedUrls = new Set();
  const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  let config = { basePath: '/assets/stickers/', stickers: {} };
  let observer = null;
  let reduced = reducedQuery.matches;
  let started = false;

  function fallbackMarkup(name) {
    const body = FALLBACKS[name] || FALLBACKS.stopped;
    if (name === 'empty') {
      return `<svg class="sticker-fallback" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
    }
    return `<svg class="sticker-fallback" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  }

  function renderFallback(st, name) {
    st.el.querySelector('.sticker-fallback')?.remove();
    st.el.insertAdjacentHTML('afterbegin', fallbackMarkup(name));
  }

  function metaFor(name) {
    return config.stickers[name] || { file: `${name}.json` };
  }

  function needsLoad(st) {
    if (reduced) return true;
    if (st.mode === 'hover') return st.hovered;
    if (st.mode === 'state') return st.active;
    return st.visible;
  }

  function shouldPlay(st) {
    if (reduced || document.hidden || !st.visible || !st.anim) return false;
    if (st.mode === 'hover') return st.hovered;
    if (st.mode === 'state') return st.active && !st.completed;
    return true;
  }

  function sync(st) {
    if (st.disposed) return;
    if (!st.anim) {
      if (needsLoad(st)) ensure(st);
      return;
    }

    const want = shouldPlay(st);
    if (want && !st.playing) {
      if (playing.size >= MAX_PLAYING && st.mode !== 'state') return;
      st.anim.play();
      st.playing = true;
      playing.add(st);
      return;
    }

    if (!want && st.playing) {
      st.anim.pause();
      st.playing = false;
      playing.delete(st);
    }

    if (!want && st.mode === 'hover' && !st.hovered) {
      st.anim.goToAndStop(0, true);
    }
  }

  function ensure(st) {
    if (st.anim) return Promise.resolve(st.anim);
    if (st.loading) return st.loading;

    const meta = metaFor(st.name);
    const url = `${config.basePath || '/assets/stickers/'}${meta.file}`;
    const requestedName = st.name;

    st.loading = (async () => {
      let data = dataCache.get(url);
      if (!data) {
        const response = await fetch(url, { cache: 'no-store' });
        if (!response.ok) throw new Error(`sticker ${requestedName}`);
        data = await response.json();
        dataCache.set(url, data);
      }

      if (st.disposed || st.name !== requestedName) return null;

      const anim = window.lottie.loadAnimation({
        container: st.el,
        renderer: 'svg',
        loop: st.mode === 'state' && (st.name === 'crashed' || st.name === 'alert') ? 2 : true,
        autoplay: false,
        animationData: data,
        rendererSettings: { preserveAspectRatio: 'xMidYMid meet' }
      });

      st.anim = anim;

      const onReady = () => {
        st.el.classList.add('has-anim');
        anim.goToAndStop(0, true);
        anim.addEventListener('complete', () => {
          st.playing = false;
          playing.delete(st);
          if (st.mode === 'state') st.completed = true;
        });
        sync(st);
      };

      if (anim.isLoaded) onReady();
      else anim.addEventListener('DOMLoaded', onReady);

      return anim;
    })()
      .catch(() => {
        if (!failedUrls.has(url)) {
          failedUrls.add(url);
          console.warn(`تعذر تحميل ستكر: ${url} — المطلوب public/assets/stickers/${meta.file}`);
        }
        return null;
      })
      .finally(() => {
        st.loading = null;
      });

    return st.loading;
  }

  function mount(el) {
    const existing = instances.get(el);
    if (existing) return existing;

    const name = el.dataset.sticker || 'stopped';
    const st = {
      el,
      name,
      mode: el.dataset.play || 'hover',
      active: el.dataset.active === 'true',
      visible: !el.closest('[hidden]') && el.getClientRects().length > 0,
      hovered: false,
      anim: null,
      loading: null,
      playing: false,
      completed: false,
      disposed: false
    };

    instances.set(el, st);
    all.add(st);
    renderFallback(st, name);

    const enter = () => {
      st.hovered = true;
      sync(st);
    };
    const leave = () => {
      st.hovered = false;
      sync(st);
    };

    if (st.mode === 'hover') {
      el.addEventListener('pointerenter', enter);
      el.addEventListener('pointerleave', leave);
      el.addEventListener('focus', enter);
      el.addEventListener('blur', leave);
    }

    if (observer) observer.observe(el);
    sync(st);
    return st;
  }

  function setName(el, name) {
    const st = mount(el);
    if (st.name === name) return;
    st.name = name;
    el.dataset.sticker = name;

    if (st.anim) {
      st.anim.destroy();
      st.anim = null;
      st.el.classList.remove('has-anim');
    }

    st.playing = false;
    playing.delete(st);
    st.completed = false;
    renderFallback(st, name);
    sync(st);
  }

  function setActive(el, active) {
    const st = mount(el);
    const next = Boolean(active);
    if (st.active === next) {
      sync(st);
      return;
    }

    st.active = next;
    st.completed = false;

    if (!next && st.anim) {
      st.anim.goToAndStop(0, true);
      st.playing = false;
      playing.delete(st);
    }

    sync(st);
  }

  function pauseAll() {
    for (const st of all) {
      if (st.playing && st.anim) {
        st.anim.pause();
        st.playing = false;
        playing.delete(st);
      }
    }
  }

  function syncAll() {
    for (const st of all) sync(st);
  }

  async function init() {
    if (started) return;
    started = true;

    // The spinning globe stays still when the system asks for less motion.
    if (dom.brandLogo && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      dom.brandLogo.src = '/assets/host-panel-logo.png';
    }

    try {
      const response = await fetch('/assets/stickers/stickers.json', { cache: 'no-store' });
      if (response.ok) {
        const json = await response.json();
        if (json && typeof json === 'object') {
          config = {
            basePath: json.basePath || config.basePath,
            stickers: json.stickers || {}
          };
        }
      }
    } catch {
      // The fallback icons remain visible.
    }

    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const st = instances.get(entry.target);
            if (!st) continue;
            st.visible = entry.isIntersecting;
            sync(st);
          }
        },
        { rootMargin: '48px' }
      );

      for (const st of all) observer.observe(st.el);
    }

    for (const el of document.querySelectorAll('[data-sticker]')) mount(el);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pauseAll();
      else syncAll();
    });

    reducedQuery.addEventListener?.('change', (event) => {
      reduced = event.matches;
      for (const st of all) {
        if (reduced && st.anim) {
          st.anim.goToAndStop(0, true);
          st.playing = false;
          playing.delete(st);
        }
        sync(st);
      }
    });
  }

  return { init, setName, setActive, syncAll };
})();

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function statusLabel(status) {
  return STATUS_LABEL_KEYS[status] ? t(STATUS_LABEL_KEYS[status]) : status;
}

function formatDuration(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return '00:00:00';
  const total = Math.floor(ms / 1000);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const base = [hours, minutes, seconds]
    .map((value) => String(value).padStart(2, '0'))
    .join(':');
  return days > 0 ? t('duration.days', { days, base }) : base;
}

function formatMemory(mb) {
  if (!Number.isFinite(mb) || mb <= 0) return '0 MB';
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  return `${mb.toFixed(mb >= 100 ? 0 : 1)} MB`;
}

function formatMemoryShort(mb) {
  if (!Number.isFinite(mb) || mb <= 0) return '0M';
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)}G`;
  return `${Math.round(mb)}M`;
}

function splitPathMiddle(fullPath) {
  const value = String(fullPath || '');
  const separators = [];
  for (let index = 0; index < value.length; index += 1) {
    if (value[index] === '\\' || value[index] === '/') separators.push(index);
  }
  if (separators.length < 3) return { head: value, tail: '' };
  const splitAt = separators[separators.length - 2];
  return { head: value.slice(0, splitAt), tail: value.slice(splitAt) };
}

function formatLogTime(timestamp) {
  const date = new Date(timestamp);
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  const s = String(date.getSeconds()).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

function formatClock(timestamp) {
  if (!timestamp) return '—';
  return formatLogTime(timestamp);
}

function toast(message, kind = 'info') {
  if (!message) return;
  const node = element('div', `toast ${kind}`);
  node.setAttribute('dir', 'auto');

  const icon = element('span', 'toast-icon');
  icon.setAttribute('aria-hidden', 'true');
  icon.innerHTML = `<svg class="icon"><use href="#${TOAST_ICONS[kind] || TOAST_ICONS.info}"></use></svg>`;

  const text = element('span', 'toast-text', message);
  text.setAttribute('dir', 'auto');

  node.append(icon, text);
  dom.toasts.append(node);
  setTimeout(() => node.remove(), 4200);
}

async function copyProjectPath() {
  const value = dom.projectSubtitle.dataset.copyPath;
  if (!value) return;

  let copied = false;
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      copied = true;
    } catch {
      copied = false;
    }
  }

  if (!copied) {
    const helper = document.createElement('textarea');
    helper.value = value;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.append(helper);
    helper.select();
    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
    helper.remove();
  }

  if (copied) toast(t('toast.pathCopied'), 'success');
  else toast(t('toast.pathCopyFailed'), 'error');
}

function setConnection(mode, key) {
  state.connectionMode = mode;
  state.connectionKey = key;
  if (dom.connection) dom.connection.dataset.state = mode;
  dom.connectionText.textContent = t(key);
}

function refreshConnection() {
  if (state.connectionKey) setConnection(state.connectionMode, state.connectionKey);
}

function showOffline(titleKey, textKey, canRetry = true, params = {}, rawText = '') {
  state.offline = { titleKey, textKey, canRetry, params, rawText };
  renderOffline();
  dom.offlineOverlay.hidden = false;
}

function renderOffline() {
  const offline = state.offline;
  if (!offline) return;
  dom.offlineTitle.textContent = t(offline.titleKey, offline.params);
  dom.offlineText.textContent =
    offline.rawText || (offline.textKey ? t(offline.textKey, offline.params) : '');
  dom.reloadBtn.hidden = !offline.canRetry;
}

function hideOffline() {
  dom.offlineOverlay.hidden = true;
}

function selectedProject() {
  return state.selectedId ? state.projects.get(state.selectedId) || null : null;
}

function selectedDefinition() {
  return state.selectedId ? state.definitions.get(state.selectedId) || null : null;
}

function currentTheme() {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

function applyTheme(theme) {
  const next = theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem('host-panel-theme', next);
  } catch {
    // Ignore storage failures.
  }
  if (dom.themeColorMeta) {
    dom.themeColorMeta.setAttribute('content', next === 'light' ? '#eefaf4' : '#060b0a');
  }
}

const SELECTION_KEY = 'node-host-panel:selected';

function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage may be blocked; the selected project is only a convenience.
  }
}

async function api(path, options = {}) {
  const fetchOptions = { ...options };
  fetchOptions.headers = { ...(options.headers || {}) };
  if (options.body !== undefined && !fetchOptions.headers['Content-Type']) {
    fetchOptions.headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(path, fetchOptions);
  if (response.status === 401) {
    window.location.replace('/login.html');
    const loginError = new Error(t('error.loginRequired'));
    loginError.loginRequired = true;
    throw loginError;
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || t('error.requestFailed', { status: response.status }));
    error.status = response.status;
    throw error;
  }
  return data;
}

/* ------------------------------------------------------------------ */
/* State and rendering                                                 */
/* ------------------------------------------------------------------ */

function applyBootstrap(payload) {
  const previousSelection = state.selectedId;
  const savedSelection = readStorage(SELECTION_KEY);
  const projects = new Map();
  for (const project of payload.state || []) projects.set(project.id, project);
  const definitions = new Map();
  for (const project of payload.config?.projects || []) definitions.set(project.id, project);

  state.projects = projects;
  state.definitions = definitions;
  state.maxLogs = Number(payload.config?.logs?.tailLines) || 1000;
  state.intervalMs = Number(payload.intervalMs || payload.config?.monitor?.intervalMs) || 2500;
  state.server = payload.config?.server || state.server;

  for (const id of [...metricHistory.keys()]) {
    if (!projects.has(id)) metricHistory.delete(id);
  }

  const availableIds = [...projects.keys()];
  let nextSelection = null;
  if (previousSelection && projects.has(previousSelection)) nextSelection = previousSelection;
  else if (savedSelection && projects.has(savedSelection)) nextSelection = savedSelection;
  else nextSelection = availableIds[0] || null;

  const selectionChanged = nextSelection !== state.selectedId;
  state.selectedId = nextSelection;

  dom.app.hidden = false;
  renderSidebar();
  renderSelected();
  if (selectionChanged || state.logsLoadedFor !== nextSelection) {
    resetLogsFor(nextSelection);
  }
}

function resetLogsFor(id) {
  state.logs = [];
  dom.logLines.replaceChildren();
  dom.logCount.textContent = '0';
  dom.logEmpty.hidden = false;
  dom.logEmptyText.textContent = id ? t('logs.noOutput') : t('logs.selectProject');
  state.logsLoadedFor = id;
  if (!id) return;
  if (state.ws && state.ws.readyState === WebSocket.OPEN) {
    state.ws.send(JSON.stringify({ type: 'subscribe', projectId: id }));
  } else {
    loadLogsHttp(id);
  }
}

async function loadLogsHttp(id) {
  try {
    const data = await api(`/api/projects/${encodeURIComponent(id)}/logs?lines=${state.maxLogs}`);
    if (state.selectedId !== id) return;
    state.logs = Array.isArray(data.lines) ? data.lines : [];
    renderLogsFull();
  } catch (error) {
    toast(error.message, 'error');
  }
}

function selectProject(id, force = false) {
  if (!id || !state.projects.has(id)) return;
  if (!force && state.selectedId === id) return;
  state.selectedId = id;
  writeStorage(SELECTION_KEY, id);
  renderSidebar();
  renderSelected();
  resetLogsFor(id);
}

function setProjectState(project) {
  if (!project || !project.id) return;
  state.projects.set(project.id, project);
  renderSidebar();
  if (project.id === state.selectedId) renderSelected();
}

function setAllStates(states) {
  for (const project of states || []) {
    if (project && project.id) state.projects.set(project.id, project);
  }
  renderSidebar();
  if (state.selectedId) renderSelected();
}

function loadingIcon() {
  const icon = element('span', 'meta-loading');
  icon.setAttribute('aria-hidden', 'true');
  icon.innerHTML = '<svg class="icon"><use href="#i-loader"></use></svg>';
  return icon;
}

function buildSidebarItem(project) {
  const item = element('div', 'project-item');
  item.dataset.id = project.id;
  item.setAttribute('role', 'button');
  item.tabIndex = 0;

  const dot = element('span', 'status-dot');
  dot.dataset.role = 'dot';

  const name = element('span', 'project-item-name');
  name.dataset.role = 'name';
  const meta = element('span', 'project-item-meta');
  meta.dataset.role = 'meta';

  const top = element('div', 'project-item-top');
  top.append(name);
  const body = element('div', 'project-item-body');
  body.append(top, meta);

  const actions = element('div', 'project-item-actions');
  const actionDefs = [
    ['start', 'i-play-fill', 'row.start', 'btn btn-sm btn-primary mini-action', 'icon icon-fill'],
    ['stop', 'i-stop-fill', 'row.stop', 'btn btn-sm btn-primary mini-action', 'icon icon-fill'],
    ['restart', 'i-restart', 'row.restart', 'icon-btn mini-action', 'icon']
  ];
  for (const [action, icon, labelKey, className, iconClass] of actionDefs) {
    const button = element('button', className);
    const label = t(labelKey);
    button.type = 'button';
    button.dataset.action = action;
    button.title = label;
    button.setAttribute('aria-label', label);
    button.innerHTML = `<svg class="${iconClass}" aria-hidden="true"><use href="#${icon}"></use></svg>`;
    actions.append(button);
  }

  item.append(dot, body, actions);
  updateSidebarItem(item, project);
  return item;
}

function updateSidebarItem(item, project) {
  item.dataset.status = project.status;
  item.classList.toggle('active', project.id === state.selectedId);

  const busy = state.busyProjects.has(project.id);
  item.dataset.busy = busy ? 'true' : 'false';

  const dot = item.querySelector('[data-role="dot"]');
  dot.className = `status-dot ${busy ? 'starting' : project.status}`;
  const name = item.querySelector('[data-role="name"]');
  name.textContent = project.name;
  name.title = project.name;

  const meta = item.querySelector('[data-role="meta"]');
  const cpu = (project.metrics?.cpu || 0).toFixed(1);
  const memory = formatMemoryShort(project.metrics?.memoryMB || 0);
  const exitCode = project.lastExit?.code ?? project.lastExit?.signal;

  meta.replaceChildren();
  if (busy || project.status === 'starting' || project.status === 'stopping') {
    meta.append(loadingIcon());
  } else if (project.status === 'running') {
    meta.textContent = `${cpu}% · ${memory}`;
  } else if (project.status === 'crashed' && project.nextRestartAt) {
    meta.append(loadingIcon());
  } else if (exitCode != null) {
    meta.append(element('span', 'exit-code', `exit ${exitCode}`));
  } else {
    meta.textContent = '—';
  }
  meta.title = meta.textContent || '';

  const startBtn = item.querySelector('[data-action="start"]');
  const stopBtn = item.querySelector('[data-action="stop"]');
  const restartBtn = item.querySelector('[data-action="restart"]');

  const actionLabelKeys = {
    start: 'row.start',
    stop: 'row.stop',
    restart: 'row.restart'
  };
  for (const button of [startBtn, stopBtn, restartBtn]) {
    const label = t(actionLabelKeys[button.dataset.action]);
    button.title = label;
    button.setAttribute('aria-label', label);
  }

  startBtn.disabled =
    busy || project.status === 'running' || project.status === 'starting' || project.status === 'stopping';
  stopBtn.disabled =
    busy ||
    project.status === 'stopped' ||
    (project.status === 'crashed' && !project.nextRestartAt);
  const canRestart =
    project.status === 'running' ||
    project.status === 'starting' ||
    (project.status === 'crashed' && !!project.nextRestartAt);
  restartBtn.disabled = busy || !canRestart;
}

function renderSidebar() {
  const projects = [...state.projects.values()];
  if (state.projectSort === 'memory') {
    projects.sort((a, b) => (Number(b.metrics?.memoryMB) || 0) - (Number(a.metrics?.memoryMB) || 0));
  } else if (state.projectSort === 'cpu') {
    projects.sort((a, b) => (Number(b.metrics?.cpu) || 0) - (Number(a.metrics?.cpu) || 0));
  }
  dom.projectCount.textContent = String(projects.length);
  dom.runningCount.textContent = String(
    projects.filter((project) => project.status === 'running' || project.status === 'starting').length
  );

  if (projects.length === 0) {
    const empty = element('div', 'sidebar-empty');
    empty.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-inbox"></use></svg>';
    empty.append(element('span', null, t('sidebar.empty')));
    dom.projectList.replaceChildren(empty);
    return;
  }

  const currentIds = [...dom.projectList.children]
    .map((item) => item.dataset.id)
    .filter(Boolean);
  const nextIds = projects.map((project) => project.id);
  const sameOrder =
    currentIds.length === nextIds.length && currentIds.every((id, index) => id === nextIds[index]);

  if (!sameOrder) {
    const fragment = document.createDocumentFragment();
    projects.forEach((project, index) => {
      const item = buildSidebarItem(project);
      if (!sidebarIntroDone) {
        item.classList.add('enter');
        item.style.setProperty('--enter-index', String(index));
      }
      fragment.append(item);
    });
    dom.projectList.replaceChildren(fragment);
    sidebarIntroDone = true;
  } else {
    const items = new Map([...dom.projectList.children].map((item) => [item.dataset.id, item]));
    for (const project of projects) {
      const item = items.get(project.id);
      if (item) updateSidebarItem(item, project);
    }
  }
}

let sidebarIntroDone = false;

function renderSelected() {
  const project = selectedProject();
  if (!project) {
    dom.projectView.hidden = true;
    dom.emptyState.hidden = false;
    return;
  }

  dom.emptyState.hidden = true;
  dom.projectView.hidden = false;
  positionStreamPill();

  const stickerName = STATUS_STICKERS[project.status] || 'stopped';
  Stickers.setName(dom.statusSticker, stickerName);
  Stickers.setActive(
    dom.statusSticker,
    project.status === 'running' ||
      project.status === 'starting' ||
      project.status === 'stopping' ||
      project.status === 'crashed'
  );

  dom.statusPill.dataset.status = project.status;
  dom.statusPill.textContent = statusLabel(project.status);
  dom.projectName.textContent = project.name;

  const fullPath = project.resolvedCwd || project.cwd || '—';
  const { head, tail } = splitPathMiddle(fullPath);
  dom.projectPathText.replaceChildren(
    element('span', 'project-path-head', head),
    ...(tail ? [element('span', 'project-path-tail', tail)] : [])
  );
  dom.projectSubtitle.dataset.copyPath = fullPath === '—' ? '' : fullPath;
  dom.projectSubtitle.title = fullPath === '—' ? '' : `${fullPath}\n${t('project.copyPathHint')}`;

  const busy = state.busyProjects.has(project.id);
  dom.startProjectBtn.disabled =
    busy || project.status === 'running' || project.status === 'starting' || project.status === 'stopping';
  dom.stopProjectBtn.disabled =
    busy ||
    project.status === 'stopped' ||
    (project.status === 'crashed' && !project.nextRestartAt);
  dom.restartProjectBtn.disabled = busy || project.status === 'stopping';
  dom.editProjectBtn.disabled = busy;
  dom.deleteProjectBtn.disabled = busy;

  renderStats(project);
  renderAlert(project);
}

const METRIC_HISTORY_LENGTH = 60;
const metricHistory = new Map();

function metricHistoryFor(id) {
  let entry = metricHistory.get(id);
  if (!entry) {
    entry = { cpu: [], mem: [], stamp: null };
    metricHistory.set(id, entry);
  }
  return entry;
}

function recordMetricSample(project) {
  const metrics = project.metrics;
  if (!metrics || metrics.updatedAt == null) return;
  const entry = metricHistoryFor(project.id);
  if (entry.stamp === metrics.updatedAt) return;
  entry.stamp = metrics.updatedAt;
  entry.cpu.push(Math.max(0, Number(metrics.cpu) || 0));
  entry.mem.push(Math.max(0, Number(metrics.memoryMB) || 0));
  if (entry.cpu.length > METRIC_HISTORY_LENGTH) entry.cpu.shift();
  if (entry.mem.length > METRIC_HISTORY_LENGTH) entry.mem.shift();
}

function smoothSparkPath(values, max) {
  if (!values.length) return { line: '', area: '' };
  const peak = Math.max(1, max);
  const pts = values.map((value, index) => {
    const x = values.length === 1 ? 0 : (index / (values.length - 1)) * 100;
    const normalized = Math.min(1, Math.max(0, value / peak));
    const y = 21 - normalized * 18;
    return [x, y];
  });
  if (pts.length === 1) {
    const [x, y] = pts[0];
    const line = `M ${x.toFixed(1)},${y.toFixed(1)} L 100,${y.toFixed(1)}`;
    const area = `${line} L 100,24 L ${x.toFixed(1)},24 Z`;
    return { line, area };
  }
  let line = `M ${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i === 0 ? 0 : i - 1];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2 < pts.length ? i + 2 : pts.length - 1];
    const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
    const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
    const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
    const cp2y = p2[1] - (p3[1] - p1[1]) / 6;
    line += ` C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  const area = `${line} L ${last[0].toFixed(1)},24 L ${pts[0][0].toFixed(1)},24 Z`;
  return { line, area };
}

function renderSparkline(el, values, areaEl) {
  if (!el) return;
  const peak = Math.max(2, ...values) * 1.15;
  const { line, area } = smoothSparkPath(values, peak);
  if (el.getAttribute('d') !== line) el.setAttribute('d', line);
  if (areaEl && areaEl.getAttribute('d') !== area) areaEl.setAttribute('d', area);
}

function renderStats(project) {
  const metrics = project.metrics || {};
  const limits = project.alerts || project.definition?.alerts || {};
  recordMetricSample(project);
  const history = metricHistoryFor(project.id);

  const cpu = Number(metrics.cpu) || 0;
  dom.cpuValue.textContent = `${cpu.toFixed(1)}%`;
  dom.cpuValue.classList.toggle('warn', Boolean(limits.cpuPercent) && cpu > limits.cpuPercent);
  renderSparkline(dom.cpuSpark, history.cpu, dom.cpuSparkArea);
  dom.cpuHint.replaceChildren();
  if (limits.cpuPercent) dom.cpuHint.append(`${t('project.limit')} `, element('bdi', null, `${limits.cpuPercent}%`));
  else dom.cpuHint.textContent = t('project.noLimit');

  const memoryMB = Number(metrics.memoryMB) || 0;
  dom.memValue.textContent = formatMemory(memoryMB);
  dom.memValue.classList.toggle('warn', Boolean(limits.memoryMB) && memoryMB > limits.memoryMB);
  renderSparkline(dom.memSpark, history.mem, dom.memSparkArea);
  dom.memHint.replaceChildren();
  const hardMemoryLimit = Number(project.memoryLimitMB) || 0;
  const memParts = [];
  if (hardMemoryLimit > 0) memParts.push(`${t('project.memoryLimit')} ${hardMemoryLimit} MB`);
  if (limits.memoryMB) memParts.push(`${t('project.limit')} ${limits.memoryMB} MB`);
  dom.memHint.textContent = memParts.length ? memParts.join(' · ') : t('project.noLimit');

  const uptime = project.status === 'running' ? project.uptimeMs : project.lastUptimeMs || 0;
  dom.uptimeValue.textContent = formatDuration(uptime);
  if (project.status === 'running' && project.pid) {
    dom.pidValue.textContent = `PID ${project.pid}`;
  } else if (project.lastExit) {
    const code = project.lastExit.signal || project.lastExit.code;
    dom.pidValue.textContent = code !== undefined && code !== null ? `exit ${code}` : 'PID —';
  } else {
    dom.pidValue.textContent = 'PID —';
  }

  dom.restartsValue.textContent = String(project.restarts || 0);
  const maxAttempts = project.restart?.maxAttempts ?? 0;
  dom.autoRestartsValue.textContent = t('project.autoRestarts', {
    auto: project.autoRestarts || 0,
    attempts: project.restartAttempts || 0,
    max: maxAttempts
  });

  dom.processesValue.textContent = String(metrics.processCount || 0);
  if (metrics.updatedAt) {
    dom.updatedValue.textContent = t('project.measure', { time: formatClock(metrics.updatedAt) });
  } else if (project.status === 'running') {
    dom.updatedValue.textContent = t('project.awaitingMeasure');
  } else {
    dom.updatedValue.textContent = '—';
  }
}

function renderAlert(project) {
  const alert = project.alert;
  const active = Boolean(alert?.active);
  dom.alertBanner.hidden = !active;
  dom.alertText.textContent = active ? alert.message : '';
  Stickers.setActive(dom.alertSticker, active);
}

/* ------------------------------------------------------------------ */
/* Logs                                                                */
/* ------------------------------------------------------------------ */

function createLogRow(line) {
  const row = element('div', `log-line ${line.stream}`);
  row.dataset.stream = line.stream;
  row.setAttribute('dir', 'ltr');
  row._line = line;

  const message = element('span', 'log-msg', line.text);
  message.setAttribute('dir', 'auto');

  row.append(
    element('span', 'log-ts', formatLogTime(line.ts)),
    element('span', 'log-stream', line.stream === 'stdout' ? 'OUT' : line.stream === 'stderr' ? 'ERR' : 'SYS'),
    message
  );
  return row;
}

function lineMatches(line) {
  if (state.filterStream !== 'all' && line.stream !== state.filterStream) return false;
  if (state.search && !String(line.text).toLowerCase().includes(state.search)) return false;
  return true;
}

function applyLogFilters() {
  const activeFilter = state.filterStream !== 'all' || Boolean(state.search);
  let visible = 0;
  for (const row of dom.logLines.children) {
    const line = row._line;
    if (!line) continue;
    const matches = lineMatches(line);
    row.classList.toggle('is-filtered', !matches);
    row.classList.toggle('match', Boolean(state.search) && matches);
    if (matches) visible += 1;
  }

  if (activeFilter) {
    dom.logCount.textContent = `${visible}/${state.logs.length}`;
    dom.logEmptyText.textContent = state.logs.length === 0 ? t('logs.noOutput') : t('logs.noResults');
  } else {
    dom.logCount.textContent = String(state.logs.length);
    dom.logEmptyText.textContent = t('logs.noOutput');
  }
  dom.logEmpty.hidden = visible > 0;
}

function scrollLogsToBottom() {
  if (!dom.autoScroll.checked) return;
  requestAnimationFrame(() => {
    dom.logsViewport.scrollTop = dom.logsViewport.scrollHeight;
  });
}

function renderLogsFull() {
  const fragment = document.createDocumentFragment();
  for (const line of state.logs) fragment.append(createLogRow(line));
  dom.logLines.replaceChildren(fragment);
  applyLogFilters();
  scrollLogsToBottom();
}

function appendLogLines(lines) {
  if (!Array.isArray(lines) || lines.length === 0) return;
  let added = false;
  const fragment = document.createDocumentFragment();
  for (const line of lines) {
    state.logs.push(line);
    const row = createLogRow(line);
    row.classList.add('is-new');
    fragment.append(row);
    added = true;
  }
  dom.logLines.append(fragment);

  while (state.logs.length > state.maxLogs) {
    state.logs.shift();
    dom.logLines.firstElementChild?.remove();
  }

  applyLogFilters();
  if (added && dom.autoScroll.checked) scrollLogsToBottom();
}

async function clearLogs() {
  const id = state.selectedId;
  if (id) {
    try {
      await api(`/api/projects/${encodeURIComponent(id)}/logs`, { method: 'DELETE' });
    } catch (error) {
      toast(error.message, 'error');
      return;
    }
    if (state.selectedId !== id) return;
  }
  state.logs = [];
  dom.logLines.replaceChildren();
  dom.logCount.textContent = '0';
  dom.logEmptyText.textContent = t('logs.noOutput');
  dom.logEmpty.hidden = false;
}

/* ------------------------------------------------------------------ */
/* Actions                                                             */
/* ------------------------------------------------------------------ */

function findProjectName(id) {
  return state.projects.get(id)?.name || id;
}

async function runProjectAction(id, action) {
  if (!id || state.busyProjects.has(id)) return;
  state.busyProjects.add(id);
  renderSidebar();
  if (id === state.selectedId) renderSelected();

  try {
    const data = await api(`/api/projects/${encodeURIComponent(id)}/${action}`, { method: 'POST' });
    if (data.state) setProjectState(data.state);
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    state.busyProjects.delete(id);
    renderSidebar();
    if (id === state.selectedId) renderSelected();
  }
}

async function runGlobalAction(action, confirmed = false) {
  if (state.busyGlobal) return;
  if (action === 'stop-all' && !confirmed) {
    askConfirm(t('shutdown.confirmStopAll'), 'actions.stopAll', () => runGlobalAction('stop-all', true));
    return;
  }

  state.busyGlobal = true;
  const buttons = [$('startAllBtn'), $('stopAllBtn'), $('restartAllBtn')];
  for (const button of buttons) button.disabled = true;

  try {
    const data = await api(`/api/actions/${action}`, { method: 'POST' });
    setAllStates(data.state || []);
    const toastKey = action === 'start-all' ? 'toast.startAll' : action === 'stop-all' ? 'toast.stopAll' : 'toast.restartAll';
    toast(t(toastKey), 'success');
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    state.busyGlobal = false;
    for (const button of buttons) button.disabled = false;
  }
}

/* ------------------------------------------------------------------ */
/* WebSocket                                                           */
/* ------------------------------------------------------------------ */

function connectWebSocket() {
  if (state.shuttingDown) return;
  if (state.ws && (state.ws.readyState === WebSocket.OPEN || state.ws.readyState === WebSocket.CONNECTING)) return;

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
  state.ws = ws;
  setConnection('connecting', 'conn.connecting');

  ws.addEventListener('open', () => {
    state.wsConnected = true;
    state.reconnectAttempts = 0;
    state.reconnectDelay = 1000;
    setConnection('online', 'conn.online');
    hideOffline();
    if (state.selectedId) {
      ws.send(JSON.stringify({ type: 'subscribe', projectId: state.selectedId }));
    }
    scheduleSystemRefresh(300);
    if (state.systemOpen) renderSystemCenter();
  });

  ws.addEventListener('message', (event) => {
    let message;
    try {
      message = JSON.parse(event.data);
    } catch {
      return;
    }
    handleSocketMessage(message);
  });

  ws.addEventListener('close', () => {
    state.wsConnected = false;
    state.ws = null;
    if (state.shuttingDown) return;
    if (state.systemOpen) renderSystemCenter();
    setConnection('offline', 'conn.offline');
    state.reconnectAttempts += 1;
    if (state.reconnectAttempts >= 4) {
      showOffline('offline.connectTitle', 'offline.connectText', true);
    }
    scheduleReconnect();
  });

  ws.addEventListener('error', () => {
    try {
      ws.close();
    } catch {
      // ignore
    }
  });
}

function scheduleReconnect() {
  if (state.shuttingDown || state.reconnectTimer) return;
  state.reconnectTimer = setTimeout(() => {
    state.reconnectTimer = null;
    connectWebSocket();
    state.reconnectDelay = Math.min(10000, Math.round(state.reconnectDelay * 1.6));
  }, state.reconnectDelay);
}

function handleSocketMessage(message) {
  if (!message || typeof message !== 'object') return;

  if (message.type === 'hello') {
    applyBootstrap(message);
    setConnection('online', 'conn.online');
    hideOffline();
    state.bootstrapped = true;
    return;
  }

  if (message.type === 'project' && message.project) {
    setProjectState(message.project);
    scheduleSystemRefresh();
    return;
  }

  if (message.type === 'metrics') {
    setAllStates(message.projects || []);
    return;
  }

  if (message.type === 'config') {
    const previousSelection = state.selectedId;
    state.definitions = new Map((message.config?.projects || []).map((project) => [project.id, project]));
    state.projects = new Map((message.projects || []).map((project) => [project.id, project]));
    state.server = message.config?.server || state.server;
    scheduleSystemRefresh();
    if (!state.selectedId || !state.projects.has(state.selectedId)) {
      const next = state.projects.keys().next().value || null;
      state.selectedId = next;
      if (next) writeStorage(SELECTION_KEY, next);
    }
    renderSidebar();
    renderSelected();
    if (previousSelection !== state.selectedId) resetLogsFor(state.selectedId);
    return;
  }

  if (message.type === 'logs') {
    if (message.projectId !== state.selectedId) return;
    if (message.reset) {
      state.logs = Array.isArray(message.lines) ? message.lines.slice(-state.maxLogs) : [];
      renderLogsFull();
    } else {
      appendLogLines(message.lines || []);
    }
    return;
  }

  if (message.type === 'alert') {
    const name = findProjectName(message.projectId);
    const kind = message.kind === 'cleared' ? 'success' : message.kind === 'crash' ? 'error' : 'warn';
    toast(`${name}: ${message.message}`, kind);
    scheduleSystemRefresh();
    return;
  }

  if (message.type === 'shutdown') {
    state.shuttingDown = true;
    state.wsConnected = false;
    setConnection('offline', 'conn.stopped');
    showOffline('offline.stoppedTitle', 'offline.stoppedText', false);
  }
}

async function loadInitialState() {
  try {
    const data = await api('/api/state');
    applyBootstrap(data);
    state.bootstrapped = true;
    setConnection('connecting', 'conn.connecting');
    connectWebSocket();
  } catch (error) {
    if (error.loginRequired) return;
    showOffline('offline.loadTitle', null, true, {}, error.message);
  }
}

/* ------------------------------------------------------------------ */
/* Project dialog                                                      */
/* ------------------------------------------------------------------ */

function markBusy(disabled) {
  dom.projectSubmitBtn.disabled = disabled;
  dom.projectSubmitBtn.querySelector('span').textContent = disabled ? t('actions.saving') : t('actions.save');
}

const MEMORY_LIMIT_STEP = 256;
const MEMORY_LIMIT_MAX = 1048576;

function memoryLimitValue() {
  const value = Number(dom.fieldMemoryLimit.value);
  return Number.isFinite(value) ? Math.round(value) : 0;
}

function syncMemoryLimitPresets() {
  const value = memoryLimitValue();
  for (const preset of dom.memoryPresets) {
    preset.classList.toggle('active', Number(preset.dataset.memoryPreset) === value);
  }
}

function setMemoryLimit(value, { smooth = true } = {}) {
  const next = Math.min(MEMORY_LIMIT_MAX, Math.max(0, Math.round(Number(value) || 0)));
  dom.fieldMemoryLimit.value = String(next);
  syncMemoryLimitPresets();
  if (!smooth) return;
  dom.fieldMemoryLimit.classList.remove('pop');
  void dom.fieldMemoryLimit.offsetWidth;
  dom.fieldMemoryLimit.classList.add('pop');
}

function currentRuntime() {
  return dom.fieldRuntime && dom.fieldRuntime.value === 'python' ? 'python' : 'node';
}

function runtimeMenuItems() {
  return dom.runtimeMenu ? [...dom.runtimeMenu.querySelectorAll('[data-runtime]')] : [];
}

function closeRuntimeMenu() {
  if (!dom.runtimeMenu || dom.runtimeMenu.hidden) return;
  dom.runtimeMenu.hidden = true;
  dom.runtimeButton.setAttribute('aria-expanded', 'false');
  runtimeMenuIndex = -1;
}

function highlightRuntimeItem() {
  runtimeMenuItems().forEach((item, index) => {
    item.classList.toggle('active', index === runtimeMenuIndex);
  });
}

function openRuntimeMenu() {
  if (!dom.runtimeMenu) return;
  const items = runtimeMenuItems();
  runtimeMenuIndex = Math.max(0, items.findIndex((item) => item.dataset.runtime === currentRuntime()));
  dom.runtimeMenu.hidden = false;
  dom.runtimeButton.setAttribute('aria-expanded', 'true');
  highlightRuntimeItem();
}

function chooseRuntime(value) {
  dom.fieldRuntime.value = value === 'python' ? 'python' : 'node';
  dom.fieldRuntime.dispatchEvent(new Event('change', { bubbles: true }));
  closeRuntimeMenu();
  dom.runtimeButton.focus();
}

let runtimeMenuIndex = -1;

function syncRuntimeUI() {
  const runtime = currentRuntime();
  const python = runtime === 'python';
  if (dom.runtimeLabel) {
    dom.runtimeLabel.textContent = t(python ? 'dialog.runtimePython' : 'dialog.runtimeNode');
  }
  for (const item of runtimeMenuItems()) {
    const selected = item.dataset.runtime === runtime;
    item.classList.toggle('selected', selected);
    item.setAttribute('aria-selected', String(selected));
  }
  dom.fieldScript.placeholder = python ? 'index.py' : 'index.js';
  const script = dom.fieldScript.value.trim();
  // Swap the default entry file when the runtime changes, but keep custom names.
  if (python && (!script || script === 'index.js')) dom.fieldScript.value = 'index.py';
  else if (!python && script === 'index.py') dom.fieldScript.value = 'index.js';
  if (dom.memoryLimitField) dom.memoryLimitField.style.display = python ? 'none' : '';
}

// Recent folders typed in the dialogs, saved in localStorage.
const RECENT_PATHS_KEY = 'node-host-panel:recent-paths';

function readRecentPaths() {
  try {
    const list = JSON.parse(readStorage(RECENT_PATHS_KEY) || '[]');
    return Array.isArray(list) ? list.filter((value) => typeof value === 'string' && value) : [];
  } catch {
    return [];
  }
}

function rememberPath(value) {
  const clean = String(value || '').trim().replace(/^"|"$/g, '');
  if (!clean || clean === '.') return;
  const list = [clean, ...readRecentPaths().filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 8);
  writeStorage(RECENT_PATHS_KEY, JSON.stringify(list));
}

function isAbsoluteFolder(value) {
  return /^[A-Za-z]:[\\/]|^\\\\|^\//.test(value);
}

function localPathChoices(query) {
  const needle = String(query || '').trim().replace(/^"|"$/g, '').toLowerCase();
  const seen = new Set();
  const list = [];
  const sources = [
    ...readRecentPaths(),
    ...Array.from(state.definitions.values()).map((definition) => definition.cwd)
  ];
  for (const source of sources) {
    const clean = String(source || '').trim();
    if (!clean || clean === '.' || !isAbsoluteFolder(clean)) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    if (needle && !key.includes(needle)) continue;
    seen.add(key);
    list.push(clean);
    if (list.length >= 20) break;
  }
  return list;
}

// Custom folder suggestions in the panel style. The native browser popup is
// blocked by the readonly guard that is removed on focus.
function attachPathSuggest(input, menu, onPick) {
  let items = [];
  let activeIndex = -1;

  const close = () => {
    if (!menu || menu.hidden) return;
    menu.hidden = true;
    activeIndex = -1;
    input.setAttribute('aria-expanded', 'false');
  };

  const highlight = () => {
    [...menu.children].forEach((child, index) => {
      child.classList.toggle('active', index === activeIndex);
    });
  };

  const pick = (value) => {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    close();
    rememberPath(value);
    if (onPick) onPick(value);
  };

  const open = () => {
    if (!menu) return;
    items = localPathChoices(input.value);
    activeIndex = -1;
    menu.innerHTML = '';
    if (items.length === 0) {
      close();
      return;
    }
    for (const value of items) {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'path-suggest-item';
      item.setAttribute('role', 'option');
      item.dataset.path = value;
      item.title = value;
      item.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-folder"></use></svg><span></span>';
      item.querySelector('span').textContent = value;
      menu.append(item);
    }
    menu.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  };

  input.addEventListener('focus', () => input.removeAttribute('readonly'));
  input.addEventListener('blur', () => {
    input.setAttribute('readonly', '');
    setTimeout(close, 100);
  });
  input.addEventListener('focus', open);
  input.addEventListener('input', open);
  input.addEventListener('keydown', (event) => {
    if (menu.hidden) {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        open();
      }
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      activeIndex = (activeIndex + 1) % items.length;
      highlight();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      activeIndex = activeIndex <= 0 ? items.length - 1 : activeIndex - 1;
      highlight();
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault();
      pick(items[activeIndex]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  });
  menu.addEventListener('mousedown', (event) => event.preventDefault());
  menu.addEventListener('click', (event) => {
    const item = event.target.closest('.path-suggest-item');
    if (!item) return;
    pick(item.dataset.path);
  });

  return { close };
}

let localPathSuggest = null;

function openProjectDialog(id = null) {
  state.editingId = id;
  state.idTouched = Boolean(id);
  dom.projectFormError.hidden = true;
  dom.scriptUploadHint.hidden = true;
  dom.scriptFileInput.value = '';
  dom.folderFileInput.value = '';
  state.uploadedIndex = false;
  dom.fieldId.disabled = Boolean(id);

  if (id) {
    const definition = state.definitions.get(id);
    const project = state.projects.get(id);
    if (!definition) {
      toast(t('dialog.errorSettings'), 'error');
      return;
    }
    dom.projectDialogTitle.textContent = t('dialog.editTitle', { name: project?.name || definition.name });
    dom.fieldName.value = definition.name;
    dom.fieldId.value = definition.id;
    dom.fieldRuntime.value = definition.runtime === 'python' ? 'python' : 'node';
    dom.fieldScript.value = definition.script;
    dom.fieldCwd.value = definition.cwd;
    dom.fieldLocalPath.value = definition.cwd === '.' ? '' : definition.cwd;
    setMemoryLimit(definition.memoryLimitMB ?? 512, { smooth: false });
  } else {
    dom.projectDialogTitle.textContent = t('dialog.newTitle');
    dom.fieldName.value = '';
    dom.fieldId.value = '';
    dom.fieldRuntime.value = 'node';
    dom.fieldScript.value = 'index.js';
    dom.fieldCwd.value = '.';
    dom.fieldLocalPath.value = '';
    setMemoryLimit(512, { smooth: false });
  }
  if (localPathSuggest) localPathSuggest.close();
  syncRuntimeUI();

  if (dom.projectDialogIcon) {
    dom.projectDialogIcon.setAttribute('href', id ? '#i-pencil' : '#i-add-project');
  }
  markBusy(false);
  dom.projectDialog.showModal();
  setTimeout(() => dom.fieldName.focus(), 30);
}

function closeProjectDialog() {
  if (localPathSuggest) localPathSuggest.close();
  closeRuntimeMenu();
  if (dom.projectDialog.open) dom.projectDialog.close();
  state.editingId = null;
}

async function submitProjectForm(event) {
  event.preventDefault();
  dom.projectFormError.hidden = true;

  try {
    const name = dom.fieldName.value.trim();
    let id = dom.fieldId.value.trim().toLowerCase();
    const script = dom.fieldScript.value.trim();
    const cwd = dom.fieldCwd.value.trim() || '.';
    const memoryRaw = dom.fieldMemoryLimit.value.trim();
    const memoryLimitMB = memoryRaw === '' ? 512 : Number(memoryRaw);
    if (
      !Number.isInteger(memoryLimitMB) ||
      memoryLimitMB < 0 ||
      memoryLimitMB > 1048576
    ) {
      throw new Error(t('dialog.errorMemoryLimit'));
    }
    if (!name) throw new Error(t('dialog.errorName'));
    if (!script) throw new Error(t('dialog.errorScript'));
    if (!state.editingId) {
      if (!id) id = `p-${Date.now().toString(36)}${Math.floor(Math.random() * 90 + 10)}`;
      if (!/^[a-z0-9][a-z0-9_-]{0,47}$/.test(id)) {
        throw new Error(t('dialog.errorId'));
      }
    }

    // Extra settings stay out of the dialog. Keep them when editing.
    const existing = state.editingId ? state.definitions.get(state.editingId) : null;
    const payload = {
      name,
      id: state.editingId || id,
      runtime: currentRuntime(),
      script,
      cwd,
      memoryLimitMB,
      args: existing?.args || [],
      env: existing?.env || {},
      autoStart: existing ? Boolean(existing.autoStart) : state.uploadedIndex,
      restart: existing?.restart || {
        enabled: true,
        maxAttempts: 8,
        initialDelayMs: 1000,
        maxDelayMs: 30000,
        resetAfterMs: 60000
      },
      alerts: existing?.alerts || {
        memoryMB: 0,
        cpuPercent: 0,
        autoRestart: false,
        cooldownMs: 120000
      }
    };

    const wasEditing = Boolean(state.editingId);
    markBusy(true);
    let data;
    if (wasEditing) {
      data = await api(`/api/projects/${encodeURIComponent(state.editingId)}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
    } else {
      data = await api('/api/projects', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
    }

    if (data.project) state.definitions.set(data.project.id, data.project);
    if (data.state) state.projects.set(data.state.id, data.state);
    const targetId = data.state?.id || data.project?.id || state.editingId;

    // An uploaded index file runs right away, without waiting for a restart.
    if (!wasEditing && state.uploadedIndex && targetId) {
      try {
        const started = await api(`/api/projects/${encodeURIComponent(targetId)}/start`, { method: 'POST' });
        if (started.state) state.projects.set(started.state.id, started.state);
      } catch {
        // The panel shows the real state if the start failed.
      }
    }

    rememberPath(cwd);
    closeProjectDialog();
    if (targetId) selectProject(targetId, true);
    renderSidebar();
    toast(wasEditing ? t('dialog.saved') : t('dialog.added'), 'success');
  } catch (error) {
    dom.projectFormError.textContent = error.message;
    dom.projectFormError.hidden = false;
  } finally {
    markBusy(false);
  }
}

function readFileBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      resolve(result.slice(result.indexOf(',') + 1));
    };
    reader.onerror = () => reject(reader.error || new Error(t('dialog.uploadType')));
    reader.readAsDataURL(file);
  });
}

function slugify(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function setUploadBusy(busy) {
  dom.pickScriptBtn.disabled = busy;
  dom.pickFolderBtn.disabled = busy;
}

// Points the form at the uploaded file and its folder.
function applyUpload(result) {
  const fileName = String(result.file || '').split('/').pop();
  dom.fieldScript.value = result.file;
  dom.fieldCwd.value = result.cwd;
  dom.fieldLocalPath.value = '';
  const runtime = result.runtime === 'python' || /\.py$/i.test(fileName) ? 'python' : 'node';
  dom.fieldRuntime.value = runtime;
  syncRuntimeUI();
  if (!dom.fieldName.value.trim()) {
    dom.fieldName.value = fileName.replace(SCRIPT_NAME_EXT, '');
  }
  if (!state.editingId && !state.idTouched) {
    const slug = slugify(dom.fieldName.value);
    if (slug) dom.fieldId.value = slug;
  }

  const isIndex = /^index\.(?:(?:c|m)?js|py)$/i.test(fileName);
  state.uploadedIndex = isIndex;
  return isIndex;
}

// Runs a folder that already exists on this PC, like "node index" inside it.
function applyLocalFolder(folder, syncInput = true) {
  const clean = String(folder || '').trim().replace(/[\\/]+$/, '');
  if (!clean) return;
  dom.fieldCwd.value = clean;
  if (syncInput) dom.fieldLocalPath.value = clean === '.' ? '' : clean;
  const base = clean.split(/[\\/]/).pop() || '';
  if (!dom.fieldName.value.trim()) dom.fieldName.value = base;
  if (!state.editingId && !state.idTouched) {
    const slug = slugify(base);
    if (slug) dom.fieldId.value = slug;
  }
  if (!dom.fieldScript.value.trim()) dom.fieldScript.value = 'index.js';
  const scriptValue = dom.fieldScript.value.trim();
  if (/\.py$/i.test(scriptValue)) {
    dom.fieldRuntime.value = 'python';
    syncRuntimeUI();
  }
  state.uploadedIndex = /^index\.(?:(?:c|m)?js|py)$/i.test(scriptValue);
  dom.projectFormError.hidden = true;
  dom.scriptUploadHint.hidden = false;
  dom.scriptUploadHint.textContent = t('dialog.localFolderDone', { path: clean });
}

// The desktop window sends the picked folder; a browser tab falls back to a prompt.
function handleHostMessage(event) {
  let data = event.data;
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      return;
    }
  }
  if (data && data.type === 'folderPicked' && data.path) applyLocalFolder(data.path);
}

const FOLDER_SKIP = /(^|\/)(node_modules|\.git|dist|build|\.next|\.cache|logs|uploads)(\/|$)/i;
const SCRIPT_NAME_EXT = /\.(?:(?:c|m)?js|py)$/i;

// Uploads a whole project folder, then uses its index file when there is one.
async function uploadFolder(picked) {
  const files = picked
    .filter((file) => {
      const relative = (file.webkitRelativePath || file.name).replace(/\\/g, '/');
      return !FOLDER_SKIP.test(relative) && file.size <= 2 * 1024 * 1024;
    })
    .slice(0, 80);

  if (files.length === 0) {
    toast(t('dialog.uploadEmptyFolder'), 'error');
    return;
  }

  dom.projectFormError.hidden = true;
  dom.scriptUploadHint.hidden = false;
  dom.scriptUploadHint.textContent = t('dialog.uploadingFolder', { count: files.length });
  setUploadBusy(true);

  try {
    const rootName = (files[0].webkitRelativePath || '').split('/')[0] || 'project';
    const payload = [];
    for (const file of files) {
      const relative = (file.webkitRelativePath || file.name).replace(/\\/g, '/');
      const inside = relative.split('/').slice(1).join('/') || file.name;
      payload.push({ path: inside, data: await readFileBase64(file) });
    }

    const result = await api('/api/uploads', {
      method: 'POST',
      body: JSON.stringify({ name: rootName, files: payload })
    });

    const isIndex = applyUpload(result);
    dom.scriptUploadHint.textContent = isIndex
      ? t('dialog.uploadFolderIndex', { count: result.count, file: result.file })
      : t('dialog.uploadedFolder', { count: result.count, file: result.file });
    toast(t('dialog.uploadedFolder', { count: result.count, file: result.file }), 'success');
  } catch (error) {
    dom.scriptUploadHint.hidden = true;
    dom.projectFormError.textContent = error.message;
    dom.projectFormError.hidden = false;
  } finally {
    setUploadBusy(false);
  }
}

// One picker for one file or several files of the same project.
async function uploadFiles(picked) {
  const list = picked
    .filter((file) => file.size <= 2 * 1024 * 1024)
    .slice(0, 80);

  if (list.length === 0) {
    toast(t('dialog.uploadEmptyFolder'), 'error');
    return;
  }
  if (list.length === 1) {
    await uploadScript(list[0]);
    return;
  }

  const scripts = list.filter((file) => SCRIPT_NAME_EXT.test(file.name));
  if (scripts.length === 0) {
    toast(t('dialog.uploadType'), 'error');
    return;
  }

  dom.projectFormError.hidden = true;
  dom.scriptUploadHint.hidden = false;
  dom.scriptUploadHint.textContent = t('dialog.uploadingFolder', { count: list.length });
  setUploadBusy(true);

  try {
    const payload = [];
    for (const file of list) {
      payload.push({ path: file.name, data: await readFileBase64(file) });
    }

    const rootName = scripts[0].name.replace(SCRIPT_NAME_EXT, '') || 'project';
    const result = await api('/api/uploads', {
      method: 'POST',
      body: JSON.stringify({ name: rootName, files: payload })
    });

    const isIndex = applyUpload(result);
    dom.scriptUploadHint.textContent = isIndex
      ? t('dialog.uploadFolderIndex', { count: result.count, file: result.file })
      : t('dialog.uploadedFolder', { count: result.count, file: result.file });
    toast(t('dialog.uploadedFolder', { count: result.count, file: result.file }), 'success');
  } catch (error) {
    showUploadError(error);
  } finally {
    setUploadBusy(false);
  }
}

// The running manager may be older than this page. Say what to do.
function showUploadError(error) {
  dom.scriptUploadHint.hidden = true;
  dom.projectFormError.textContent =
    error.status === 404 ? t('dialog.uploadNeedsRestart') : error.message;
  dom.projectFormError.hidden = false;
}

// Uploads one script and points the form at its folder.
// An index file is marked for automatic start.
async function uploadScript(file) {
  if (!SCRIPT_NAME_EXT.test(file.name)) {
    toast(t('dialog.uploadType'), 'error');
    return;
  }

  dom.projectFormError.hidden = true;
  dom.scriptUploadHint.hidden = false;
  dom.scriptUploadHint.textContent = t('dialog.uploading', { file: file.name });
  setUploadBusy(true);

  try {
    const data = await readFileBase64(file);
    const result = await api('/api/uploads', {
      method: 'POST',
      body: JSON.stringify({ name: file.name, data })
    });

    const isIndex = applyUpload(result);
    dom.scriptUploadHint.textContent = isIndex
      ? t('dialog.uploadIndex', { file: result.file })
      : t('dialog.uploadDone', { file: result.file });
    toast(t('dialog.uploadDone', { file: result.file }), 'success');
  } catch (error) {
    showUploadError(error);
  } finally {
    setUploadBusy(false);
  }
}

function deleteSelectedProject() {
  const project = selectedProject();
  if (!project) return;
  askConfirm(t('dialog.confirmDelete', { name: project.name }), 'actions.delete', () => deleteProject(project));
}

async function deleteProject(project) {
  state.busyProjects.add(project.id);
  renderSidebar();
  renderSelected();
  try {
    await api(`/api/projects/${encodeURIComponent(project.id)}`, { method: 'DELETE' });
    state.projects.delete(project.id);
    state.definitions.delete(project.id);
    const next = state.projects.keys().next().value || null;
    state.selectedId = next;
    if (next) writeStorage(SELECTION_KEY, next);
    renderSidebar();
    renderSelected();
    resetLogsFor(next);
    toast(t('dialog.deleted'), 'success');
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    state.busyProjects.delete(project.id);
    renderSidebar();
    renderSelected();
  }
}

/* ------------------------------------------------------------------ */
/* In-app confirm dialog (no browser popups)                           */
/* ------------------------------------------------------------------ */

let confirmCallback = null;

function askConfirm(message, okKey, onConfirm) {
  dom.confirmText.textContent = message;
  dom.confirmOkLabel.textContent = t(okKey);
  confirmCallback = onConfirm;
  dom.confirmDialog.showModal();
}

function closeConfirm(result) {
  const callback = confirmCallback;
  confirmCallback = null;
  if (dom.confirmDialog.open) dom.confirmDialog.close();
  if (result && typeof callback === 'function') callback();
}

/* ------------------------------------------------------------------ */
/* Run from a path on this PC                                          */
/* ------------------------------------------------------------------ */

function openRunPathDialog() {
  dom.runPathError.hidden = true;
  dom.runPathInput.value = '';
  dom.runPathInput.setAttribute('readonly', '');
  dom.runPathDialog.showModal();
  setTimeout(() => dom.runPathInput.focus(), 30);
}

function closeRunPathDialog() {
  if (dom.runPathDialog.open) dom.runPathDialog.close();
}

async function submitRunPath(event) {
  event.preventDefault();
  dom.runPathError.hidden = true;
  const value = dom.runPathInput.value.trim();
  if (!value) {
    dom.runPathError.textContent = t('runPath.needPath');
    dom.runPathError.hidden = false;
    return;
  }

  dom.runPathSubmitBtn.disabled = true;
  try {
    const data = await api('/api/run-folder', {
      method: 'POST',
      body: JSON.stringify({ path: value })
    });
    rememberPath(value);
    if (data.project) state.definitions.set(data.project.id, data.project);
    if (data.state) state.projects.set(data.state.id, data.state);
    closeRunPathDialog();
    if (data.state?.id) selectProject(data.state.id, true);
    renderSidebar();
    toast(t('runPath.started', { name: data.project?.name || value }), 'success');
  } catch (error) {
    dom.runPathError.textContent = error.message;
    dom.runPathError.hidden = false;
  } finally {
    dom.runPathSubmitBtn.disabled = false;
  }
}

/* ------------------------------------------------------------------ */
/* Shutdown                                                            */
/* ------------------------------------------------------------------ */

function openShutdownDialog() {
  dom.shutdownDialog.showModal();
}

async function handleShutdownChoice(stopAll) {
  if (stopAll) {
    dom.shutdownStopBtn.disabled = true;
    dom.shutdownKeepBtn.disabled = true;
    try {
      await api('/api/shutdown', {
        method: 'POST',
        body: JSON.stringify({ stopAll: true })
      });
      state.shuttingDown = true;
      dom.shutdownDialog.close();
      setConnection('offline', 'conn.stopping');
      showOffline('offline.stoppingTitle', 'offline.stoppingText', false);
    } catch (error) {
      toast(error.message, 'error');
      dom.shutdownStopBtn.disabled = false;
      dom.shutdownKeepBtn.disabled = false;
    }
    return;
  }

  try {
    await api('/api/shutdown', {
      method: 'POST',
      body: JSON.stringify({ stopAll: false })
    });
    dom.shutdownDialog.close();
    toast(t('shutdown.keepMessage'), 'success');
    setTimeout(() => {
      window.close();
    }, 250);
  } catch (error) {
    toast(error.message, 'error');
  }
}

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */

// Moves the green pill under the active log tab (الكل، مخرجات، أخطاء، نظام).
let pillGeo = '';
function positionStreamPill(instant = false) {
  const pill = dom.streamFilter.querySelector('.segmented-pill');
  if (!pill) return;
  const active = dom.streamFilter.querySelector('button.active');
  const wrap = dom.streamFilter.getBoundingClientRect();
  const rect = active ? active.getBoundingClientRect() : null;
  if (!rect || !rect.width || !wrap.width) {
    pill.classList.remove('ready');
    pillGeo = '';
    return;
  }
  const x = rect.left - wrap.left - dom.streamFilter.clientLeft;
  const y = rect.top - wrap.top - dom.streamFilter.clientTop;
  // Exact pixel position, so the pill never sits 1px off the tab.
  const geo = `${x.toFixed(2)},${y.toFixed(2)},${rect.width.toFixed(2)},${rect.height.toFixed(2)}`;
  const first = !pill.classList.contains('ready');
  if (!instant && !first && geo === pillGeo) return;
  pillGeo = geo;
  if (instant || first) pill.classList.add('instant');
  pill.style.width = `${rect.width}px`;
  pill.style.height = `${rect.height}px`;
  pill.style.transform = `translate(${x}px, ${y}px)`;
  if (instant || first) {
    void pill.offsetWidth;
    pill.classList.remove('instant');
  }
  pill.classList.add('ready');
}

/* ------------------------------------------------------------------ */
/* System Center                                                       */
/* ------------------------------------------------------------------ */

const SYS_LEVEL_ICONS = {
  ok: 'i-check-circle',
  warning: 'i-alert',
  critical: 'i-octagon-alert'
};
const SYS_MEMORY_WARN = 85;
const SYS_MEMORY_CRITICAL = 95;
const SYS_CPU_WARN = 80;
const SYS_CPU_CRITICAL = 95;

function sysIcon(name, className = 'icon') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#${name}`);
  svg.append(use);
  return svg;
}

function sysTech(text) {
  const node = element('bdi', 'sys-tech', text == null ? '' : String(text));
  node.setAttribute('dir', 'ltr');
  return node;
}

function formatBytesCompact(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  return `${mb.toFixed(mb >= 100 ? 0 : 1)} MB`;
}

function memoryPair(usedBytes, totalBytes, percent) {
  const usedMb = Math.max(0, Number(usedBytes) || 0) / (1024 * 1024);
  const totalMb = Math.max(0, Number(totalBytes) || 0) / (1024 * 1024);
  const value = Math.round(Number(percent) || 0);
  if (totalMb >= 1024) {
    return {
      used: (usedMb / 1024).toFixed(1),
      total: (totalMb / 1024).toFixed(1),
      unit: 'GB',
      percent: value
    };
  }
  return {
    used: usedMb.toFixed(usedMb >= 100 ? 0 : 1),
    total: totalMb.toFixed(totalMb >= 100 ? 0 : 1),
    unit: 'MB',
    percent: value
  };
}

function formatDateTime(timestamp) {
  if (!timestamp) return '—';
  const date = new Date(timestamp);
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function systemWarnings(system) {
  return Array.isArray(system?.warnings) ? system.warnings : [];
}

function systemSecurityState(system) {
  const server = system?.server || {};
  const warnings = systemWarnings(system);
  const apiOpen = !server.passwordRequired;
  const networkExposed = warnings.some((warning) => warning.code === 'NETWORK_EXPOSED');
  const runFolderOpen =
    warnings.some((warning) => warning.code === 'RUN_FOLDER_OPEN') || server.runFolderOpen === true;
  const warningCount = (apiOpen ? 1 : 0) + (networkExposed ? 1 : 0) + (runFolderOpen ? 1 : 0);
  return { apiOpen, networkExposed, runFolderOpen, warningCount };
}

function attentionItem(def) {
  return {
    key: def.key,
    severity: def.severity === 'critical' ? 'critical' : 'warning',
    title: def.title || '',
    reason: def.reason || def.title || '',
    desc: def.desc || '',
    descKind: def.descKind || '',
    descParams: def.descParams || null,
    lines: def.lines || null,
    time: Number.isFinite(def.time) ? def.time : null,
    exitText: def.exitText || '',
    weight: def.weight || 1,
    actions: def.actions || []
  };
}

function collectSystemAttention(system) {
  const items = [];
  if (!system) return items;
  const projects = [...state.projects.values()];
  const events = Array.isArray(system.events) ? system.events : [];
  const sys = system.system || {};
  const server = system.server || {};
  const warnings = systemWarnings(system);
  const security = systemSecurityState(system);

  for (const project of projects) {
    if (project.status !== 'crashed') continue;
    const crashEvent = events
      .slice()
      .reverse()
      .find((entry) => entry.kind === 'crash' && entry.projectId === project.id);
    const exit = project.lastExit || {};
    let exitText = '';
    if (exit.signal) exitText = t('sys.attn.signal', { name: exit.signal });
    else if (exit.code !== undefined && exit.code !== null) exitText = t('sys.attn.exit', { code: exit.code });
    const name = project.name || project.id;
    const crashTitle = t('sys.attn.crashTitle', { name });
    items.push(
      attentionItem({
        key: `crash:${project.id}`,
        severity: 'critical',
        title: crashTitle,
        reason: crashTitle,
        desc: project.lastError || crashEvent?.message || t('sys.attn.crashDesc'),
        time: crashEvent?.time || exit.at || null,
        exitText,
        actions: [
          {
            action: 'restart',
            projectId: project.id,
            label: t('sys.attn.restart'),
            ariaLabel: t('sys.attn.restartAria', { name }),
            primary: true,
            icon: 'i-restart'
          },
          {
            action: 'open-logs',
            projectId: project.id,
            label: t('sys.attn.viewLog'),
            ariaLabel: t('sys.attn.viewLogAria', { name })
          }
        ]
      })
    );
  }

  for (const project of projects) {
    if (project.status === 'crashed' || !(project.alert && project.alert.active)) continue;
    const name = project.name || project.id;
    items.push(
      attentionItem({
        key: `alert:${project.id}`,
        severity: 'warning',
        title: t('sys.attn.alertTitle', { name }),
        reason: t('sys.attn.alertTitle', { name }),
        desc: project.alert?.message || project.lastError || t('sys.attn.alertDesc'),
        time: project.alert?.at || project.alert?.since || null,
        actions: [
          {
            action: 'open-logs',
            projectId: project.id,
            label: t('sys.attn.viewLog'),
            ariaLabel: t('sys.attn.viewLogAria', { name })
          }
        ]
      })
    );
  }

  const memory = sys.memory || {};
  const memoryPercent = Number(memory.percent) || 0;
  if (memoryPercent >= SYS_MEMORY_WARN) {
    const pair = memoryPair(memory.usedBytes, memory.totalBytes, memoryPercent);
    items.push(
      attentionItem({
        key: 'memory',
        severity: memoryPercent >= SYS_MEMORY_CRITICAL ? 'critical' : 'warning',
        title: t('sys.attn.ramTitle'),
        reason: t('sys.attn.ramTitle'),
        descKind: 'memory',
        descParams: pair,
        desc: t('sys.status.memoryDesc', pair),
        actions: [
          {
            action: 'sort-projects',
            sort: 'memory',
            label: t('sys.attn.mostUsage'),
            ariaLabel: t('sys.attn.mostUsageMemoryAria')
          }
        ]
      })
    );
  }

  const cpu = sys.cpu || {};
  const cpuUsage = Number.isFinite(cpu.usagePercent) ? Number(cpu.usagePercent) : null;
  if (cpuUsage !== null && cpuUsage >= SYS_CPU_WARN) {
    items.push(
      attentionItem({
        key: 'cpu',
        severity: cpuUsage >= SYS_CPU_CRITICAL ? 'critical' : 'warning',
        title: t('sys.attn.cpuTitle'),
        reason: t('sys.attn.cpuTitle'),
        descKind: 'cpu',
        descParams: { usage: cpuUsage },
        desc: `${cpuUsage}% — ${t('sys.attn.cpuSlow')}`,
        actions: [
          {
            action: 'sort-projects',
            sort: 'cpu',
            label: t('sys.attn.mostUsage'),
            ariaLabel: t('sys.attn.mostUsageCpuAria')
          }
        ]
      })
    );
  }

  if (!server.passwordRequired) {
    items.push(
      attentionItem({
        key: 'password',
        severity: 'warning',
        title: t('sys.attn.passwordTitle'),
        reason: t('sys.attn.passwordTitle'),
        desc: t('sys.attn.passwordDesc'),
        actions: [
          {
            action: 'open-setting',
            anchor: 'configuration-reference',
            label: t('sys.attn.setPassword'),
            ariaLabel: t('sys.attn.setPasswordAria'),
            primary: true
          }
        ]
      })
    );
  }

  const networkWarning = warnings.find((warning) => warning.code === 'NETWORK_EXPOSED');
  if (networkWarning) {
    const host = networkWarning.host || server.host || '';
    items.push(
      attentionItem({
        key: 'network',
        severity: networkWarning.level === 'critical' ? 'critical' : 'warning',
        title: t('sys.attn.networkTitle'),
        reason: t('sys.attn.networkTitle'),
        descKind: 'network',
        descParams: { host },
        desc: t('sys.attn.networkDesc', { host }),
        actions: [
          {
            action: 'open-setting',
            anchor: 'configuration-reference',
            label: t('sys.attn.openSettings'),
            ariaLabel: t('sys.attn.openSettingsAria')
          }
        ]
      })
    );
  }

  const securityLines = [];
  if (security.apiOpen) securityLines.push({ key: 'api', text: t('sys.attn.apiOpen') });
  if (security.runFolderOpen) securityLines.push({ key: 'folder', text: t('sys.attn.runFolderOpen') });
  if (securityLines.length > 0) {
    const count = securityLines.length;
    const title = count > 1 ? t('sys.attn.securityMany', { count }) : t('sys.attn.securityOne');
    items.push(
      attentionItem({
        key: 'security',
        severity: 'warning',
        title,
        reason: title,
        lines: securityLines,
        desc: securityLines.map((line) => line.text).join(' '),
        weight: count,
        actions: [
          {
            action: 'open-setting',
            anchor: 'configuration-reference',
            label: t('sys.attn.openSettings'),
            ariaLabel: t('sys.attn.openSettingsAria')
          }
        ]
      })
    );
  }

  return items.sort((a, b) => {
    if (a.severity === b.severity) return 0;
    return a.severity === 'critical' ? -1 : 1;
  });
}

function systemAttentionCount(system) {
  return collectSystemAttention(system).reduce((total, item) => total + (item.weight || 1), 0);
}

function updateSystemBadge() {
  const count = systemAttentionCount(state.system);
  for (const badge of [dom.sysCenterBadge, dom.sysTitleBadge]) {
    if (!badge) continue;
    badge.hidden = count === 0;
    badge.textContent = count > 9 ? '9+' : String(count);
  }
}

function scheduleSystemRefresh(delay = 1200) {
  if (state.systemRefreshTimer || state.shuttingDown) return;
  state.systemRefreshTimer = setTimeout(() => {
    state.systemRefreshTimer = null;
    loadSystemInfo({ silent: true });
  }, delay);
}

async function loadSystemInfo(options = {}) {
  const silent = Boolean(options.silent);
  if (!silent && dom.sysRefreshBtn) dom.sysRefreshBtn.disabled = true;
  try {
    const data = await api('/api/system');
    state.system = data;
    state.systemUpdatedAt = data.generatedAt || Date.now();
    state.systemError = false;
  } catch (error) {
    if (error.loginRequired) return;
    state.systemError = true;
    if (!silent) toast(t('sys.loadError'), 'error');
  } finally {
    if (dom.sysRefreshBtn) dom.sysRefreshBtn.disabled = false;
    updateSystemBadge();
    if (state.systemOpen) renderSystemCenter();
  }
}

function sysRow(label, value, options = {}) {
  const row = element('div', 'sys-row');
  const labelNode = element('span', 'sys-row-label', label);
  labelNode.title = label;
  const classes = ['sys-row-value'];
  if (options.tone) classes.push(`tone-${options.tone}`);
  if (options.mono) classes.push('sys-mono');
  const valueNode = element('span', classes.join(' '));
  if (options.mono) valueNode.setAttribute('dir', 'ltr');
  if (value instanceof Node) {
    valueNode.append(value);
    if (options.title) valueNode.title = options.title;
  } else {
    const text = value == null ? '' : String(value);
    valueNode.textContent = text;
    valueNode.title = options.title || text;
  }
  row.append(labelNode, valueNode);
  return row;
}

function sysStatusRow(label, active, activeKey, inactiveKey) {
  const row = element('div', 'sys-row');
  const labelNode = element('span', 'sys-row-label', label);
  labelNode.title = label;
  const valueNode = element('span', `sys-row-value sys-service ${active ? 'is-on' : 'is-off'}`);
  const dot = element('span', 'sys-dot');
  dot.setAttribute('aria-hidden', 'true');
  valueNode.append(dot, element('span', '', t(active ? activeKey : inactiveKey)));
  row.append(labelNode, valueNode);
  return row;
}

function sysEventRow(event) {
  const card = element('div', 'sys-event');
  const head = element('div', 'sys-event-head');
  const kindKey = `sys.diag.kind.${event.kind}`;
  const kindText = t(kindKey);
  const level = event.kind === 'crash' ? 'critical' : 'warning';
  const chip = element('span', `sys-chip sys-chip-${level}`, kindText === kindKey ? event.kind : kindText);
  const title = element('span', 'sys-event-title', event.title || event.projectId || 'EarthHost');
  title.title = title.textContent;
  head.append(chip, title);
  if (event.time) {
    const time = element('span', 'sys-event-time sys-tech', formatLogTime(event.time));
    time.setAttribute('dir', 'ltr');
    time.title = formatDateTime(event.time);
    head.append(time);
  }
  card.append(head);
  if (event.message) card.append(element('p', 'sys-event-message', event.message));
  return card;
}

function sysLink(href, label) {
  const link = element('a', 'btn btn-sm sys-link', label);
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function sysDocsUrl(anchor) {
  const app = state.system?.app || {};
  const base = String(app.readme || app.repository || 'https://github.com/ar5594/EarthHost').replace(/#.*$/, '');
  return `${base}#${anchor || 'configuration-reference'}`;
}

function sysCopyChip(text) {
  const chip = element('button', 'sys-copy-chip');
  chip.type = 'button';
  chip.dataset.sysCopy = text;
  chip.title = `${text}\n${t('sys.fact.copyListen')}`;
  chip.setAttribute('aria-label', `${t('sys.fact.copyListen')}: ${text}`);
  const label = element('span', 'sys-copy-chip-text', text);
  label.setAttribute('dir', 'ltr');
  chip.append(sysIcon('i-copy', 'icon'), label);
  return chip;
}

function sysListenValue(server) {
  const wrap = element('span', 'sys-listen');
  wrap.append(
    element('span', '', t(server.localOnly ? 'sys.fact.listenLocal' : 'sys.fact.listenNetwork')),
    document.createTextNode(' · '),
    sysCopyChip(`${server.host || '127.0.0.1'}:${server.port || ''}`)
  );
  return wrap;
}

function sysStatTile(def) {
  const card = element('div', `sys-stat is-${def.level}`);
  card.dataset.key = def.key;
  const head = element('div', 'sys-stat-head');
  const label = element('span', 'sys-stat-label');
  label.append(sysIcon(def.icon, 'icon'), element('span', '', def.label));
  const status = element('span', 'sys-stat-status');
  status.setAttribute('aria-hidden', 'true');
  status.append(sysIcon(SYS_LEVEL_ICONS[def.level], 'icon'));
  head.append(label, status);
  const value = element('div', 'sys-stat-value', def.value);
  value.title = def.value;
  if (def.valueLtr) {
    value.classList.add('sys-tech');
    value.setAttribute('dir', 'ltr');
  }
  card.append(head, value);
  if (Number.isFinite(def.percent)) {
    const valuePercent = Math.max(0, Math.min(100, Number(def.percent) || 0));
    const meter = element('div', 'sys-meter');
    meter.setAttribute('role', 'progressbar');
    meter.setAttribute('aria-label', def.label);
    meter.setAttribute('aria-valuemin', '0');
    meter.setAttribute('aria-valuemax', '100');
    meter.setAttribute('aria-valuenow', String(Math.round(valuePercent)));
    const fill = element('span', `sys-meter-fill is-${def.level}`);
    fill.style.width = `${valuePercent}%`;
    meter.append(fill);
    card.append(meter);
  }
  if (def.extra) {
    const extra = element('span', 'sys-stat-extra', def.extra);
    extra.title = def.extra;
    if (def.extraLtr) extra.setAttribute('dir', 'ltr');
    card.append(extra);
  }
  return card;
}

function sysDescBlock(item) {
  const wrap = element('div', 'sys-attn-desc-wrap');
  if (item.lines && item.lines.length) {
    for (const line of item.lines) wrap.append(element('p', 'sys-attn-desc', line.text));
    return wrap;
  }
  const desc = element('p', 'sys-attn-desc');
  if (item.descKind === 'memory' && item.descParams) {
    const pair = item.descParams;
    desc.append(
      sysTech(pair.used),
      document.createTextNode(` ${t('sys.attn.memOf')} `),
      sysTech(`${pair.total} ${pair.unit} (${pair.percent}%)`),
      document.createTextNode(` — ${t('sys.attn.memSlow')}`)
    );
  } else if (item.descKind === 'cpu' && item.descParams) {
    desc.append(sysTech(`${item.descParams.usage}%`), document.createTextNode(` — ${t('sys.attn.cpuSlow')}`));
  } else if (item.descKind === 'network' && item.descParams) {
    desc.append(
      document.createTextNode(t('sys.attn.networkPrefix')),
      sysTech(item.descParams.host),
      document.createTextNode(` ${t('sys.attn.networkSuffix')}`)
    );
  } else if (item.desc) {
    desc.textContent = item.desc;
  }
  wrap.append(desc);
  return wrap;
}

function sysActionButton(action) {
  const className = `btn btn-sm sys-action-btn${action.primary ? ' btn-primary' : ''}`;
  let node;
  if (action.action === 'open-setting') {
    node = element('a', className);
    node.href = sysDocsUrl(action.anchor);
    node.target = '_blank';
    node.rel = 'noopener noreferrer';
  } else {
    node = element('button', className);
    node.type = 'button';
    node.dataset.sysAction = action.action;
    if (action.projectId) node.dataset.projectId = action.projectId;
    if (action.sort) node.dataset.sort = action.sort;
  }
  if (action.icon) node.append(sysIcon(action.icon, 'icon'));
  node.append(element('span', '', action.label));
  node.setAttribute('aria-label', action.ariaLabel || action.label);
  node.title = action.ariaLabel || action.label;
  return node;
}

function sysAttentionCard(item) {
  const card = element('article', `sys-attn-card is-${item.severity}`);
  card.dataset.key = `attn:${item.key}`;
  const head = element('div', 'sys-attn-head');
  const icon = element('span', 'sys-attn-icon');
  icon.setAttribute('aria-hidden', 'true');
  icon.append(sysIcon(SYS_LEVEL_ICONS[item.severity], 'icon'));
  const main = element('div', 'sys-attn-main');
  const title = element('h4', 'sys-attn-title', item.title);
  title.title = item.title;
  main.append(title);
  if (item.time || item.exitText) {
    const meta = element('div', 'sys-attn-meta');
    if (item.time) {
      const time = element('span', 'sys-attn-time sys-tech', formatLogTime(item.time));
      time.setAttribute('dir', 'ltr');
      time.title = formatDateTime(item.time);
      meta.append(time);
    }
    if (item.exitText) {
      if (meta.childNodes.length) meta.append(document.createTextNode(' · '));
      const exit = element('span', 'sys-attn-exit sys-tech', item.exitText);
      exit.setAttribute('dir', 'ltr');
      meta.append(exit);
    }
    main.append(meta);
  }
  main.append(sysDescBlock(item));
  head.append(icon, main);
  card.append(head);
  if (item.actions && item.actions.length) {
    const actions = element('div', 'sys-attn-actions');
    for (const action of item.actions) actions.append(sysActionButton(action));
    card.append(actions);
  }
  return card;
}

function sysAccordion(def) {
  const open = Boolean(state.systemSections[def.key]);
  const item = element('div', `sys-acc-item${open ? ' is-open' : ''}`);
  item.dataset.key = `sec:${def.key}`;
  const head = element('button', 'sys-acc-head');
  head.type = 'button';
  head.dataset.section = def.key;
  head.id = `sys-sec-head-${def.key}`;
  head.setAttribute('aria-expanded', open ? 'true' : 'false');
  head.setAttribute('aria-controls', `sys-sec-${def.key}`);
  const dot = element('span', `sys-dot is-${def.level}`);
  dot.setAttribute('aria-hidden', 'true');
  const title = element('span', 'sys-acc-title', def.title);
  const summary = element('span', 'sys-acc-summary', def.summary);
  summary.title = def.summary;
  head.append(dot, title, summary, sysIcon('i-chevron-down', 'icon sys-acc-chevron'));
  const panel = element('div', 'sys-acc-panel');
  panel.id = `sys-sec-${def.key}`;
  panel.setAttribute('role', 'region');
  panel.setAttribute('aria-labelledby', head.id);
  if (!open) panel.setAttribute('inert', '');
  const inner = element('div', 'sys-acc-inner');
  const content = element('div', 'sys-acc-content');
  content.append(...def.content);
  inner.append(content);
  panel.append(inner);
  item.append(head, panel);
  return item;
}

function toggleSystemSection(key) {
  if (!key || !dom.sysCenterBody) return;
  state.systemSections[key] = !state.systemSections[key];
  const item = dom.sysCenterBody.querySelector(`.sys-acc-item[data-key="sec:${key}"]`);
  if (!item) return;
  const open = Boolean(state.systemSections[key]);
  item.classList.toggle('is-open', open);
  const head = item.querySelector('.sys-acc-head');
  if (head) head.setAttribute('aria-expanded', open ? 'true' : 'false');
  const panel = item.querySelector('.sys-acc-panel');
  if (panel) {
    if (open) panel.removeAttribute('inert');
    else panel.setAttribute('inert', '');
  }
}

function animateSystemLeave(node) {
  if (!(node instanceof HTMLElement)) return;
  const height = node.offsetHeight;
  node.style.height = `${height}px`;
  node.style.overflow = 'hidden';
  node.style.transition = 'height 0.16s ease, opacity 0.16s ease, margin 0.16s ease, padding 0.16s ease';
  requestAnimationFrame(() => {
    node.classList.add('is-leaving');
    node.style.height = '0px';
    node.style.opacity = '0';
    node.style.marginTop = '0';
    node.style.marginBottom = '0';
    node.style.paddingTop = '0';
    node.style.paddingBottom = '0';
  });
  setTimeout(() => node.remove(), 180);
}

function morphNode(oldNode, newNode) {
  if (!oldNode) return newNode;
  if (oldNode.nodeType !== newNode.nodeType) return newNode;
  if (oldNode.nodeType === Node.TEXT_NODE || oldNode.nodeType === Node.COMMENT_NODE) {
    if (oldNode.nodeValue !== newNode.nodeValue) oldNode.nodeValue = newNode.nodeValue;
    return oldNode;
  }
  if (oldNode.nodeType !== Node.ELEMENT_NODE) return oldNode;
  if (oldNode.tagName !== newNode.tagName) return newNode;
  for (const attr of Array.from(oldNode.attributes)) {
    if (!newNode.hasAttribute(attr.name)) oldNode.removeAttribute(attr.name);
  }
  for (const attr of Array.from(newNode.attributes)) {
    if (oldNode.getAttribute(attr.name) !== attr.value) oldNode.setAttribute(attr.name, attr.value);
  }
  morphChildren(oldNode, newNode);
  return oldNode;
}

function morphChildren(parent, nextParent) {
  const nextNodes = Array.from(nextParent.childNodes);
  const oldNodes = Array.from(parent.childNodes);
  const oldByKey = new Map();
  for (const node of oldNodes) {
    if (node.nodeType === Node.ELEMENT_NODE && node.dataset && node.dataset.key) {
      oldByKey.set(node.dataset.key, node);
    }
  }
  const used = new Set();
  const ordered = [];
  for (const nextNode of nextNodes) {
    const key = nextNode.nodeType === Node.ELEMENT_NODE && nextNode.dataset ? nextNode.dataset.key : '';
    let matched = null;
    if (key) {
      const candidate = oldByKey.get(key);
      if (candidate && !used.has(candidate)) matched = candidate;
    } else {
      for (const candidate of oldNodes) {
        if (used.has(candidate)) continue;
        if (candidate.nodeType === Node.ELEMENT_NODE && candidate.dataset && candidate.dataset.key) continue;
        if (candidate.nodeType !== nextNode.nodeType) continue;
        if (nextNode.nodeType === Node.ELEMENT_NODE && candidate.tagName !== nextNode.tagName) continue;
        matched = candidate;
        break;
      }
    }
    if (matched) {
      used.add(matched);
      ordered.push(morphNode(matched, nextNode));
    } else {
      ordered.push(nextNode);
    }
  }
  for (const node of oldNodes) {
    if (used.has(node)) continue;
    if (node.nodeType === Node.ELEMENT_NODE) {
      if (node.classList.contains('is-leaving')) continue;
      if (node.classList.contains('sys-attn-card')) {
        animateSystemLeave(node);
        continue;
      }
    }
    node.remove();
  }
  let ref = parent.firstChild;
  for (const node of ordered) {
    if (node === ref) {
      ref = ref.nextSibling;
    } else {
      parent.insertBefore(node, ref || null);
    }
  }
}

function renderSystemCenter() {
  if (!dom.sysCenterBody) return;
  const body = dom.sysCenterBody;
  if (!state.system) {
    body.replaceChildren(
      element('div', 'sys-placeholder', state.systemError ? t('sys.loadError') : t('sys.loading'))
    );
    dom.sysUpdated.textContent = '';
    updateSystemBadge();
    return;
  }

  const system = state.system;
  const app = system.app || {};
  const runtime = system.runtime || {};
  const server = system.server || {};
  const sys = system.system || {};
  const manager = system.manager || {};
  const cpu = sys.cpu || {};
  const memory = sys.memory || {};
  const processInfo = sys.process || {};
  const projects = manager.projects || { total: 0, running: 0, stopped: 0, crashed: 0 };
  const warnings = systemWarnings(system);
  const attention = collectSystemAttention(system);
  const criticalCount = attention.filter((item) => item.severity === 'critical').length;
  const warningWeight = attention
    .filter((item) => item.severity === 'warning')
    .reduce((total, item) => total + (item.weight || 1), 0);
  const security = systemSecurityState(system);
  const blocks = [];

  // Overall status banner
  const bannerLevel = criticalCount > 0 ? 'critical' : warningWeight > 0 ? 'warning' : 'ok';
  const banner = element('div', `sys-banner is-${bannerLevel}`);
  banner.dataset.key = 'banner';
  banner.setAttribute('role', 'status');
  const bannerIcon = element('span', 'sys-banner-icon');
  bannerIcon.setAttribute('aria-hidden', 'true');
  bannerIcon.append(sysIcon(SYS_LEVEL_ICONS[bannerLevel], 'icon'));
  const bannerBody = element('div', 'sys-banner-body');
  let bannerTitleText;
  if (bannerLevel === 'critical') bannerTitleText = t('sys.banner.critical');
  else if (bannerLevel === 'warning') {
    bannerTitleText =
      warningWeight === 1 ? t('sys.banner.warnOne') : t('sys.banner.warnMany', { count: warningWeight });
  } else bannerTitleText = t('sys.banner.ok');
  const bannerTitle = element('div', 'sys-banner-title', bannerTitleText);
  let reasonText;
  if (bannerLevel === 'ok') {
    reasonText = t('sys.banner.okReason');
  } else {
    const reasons = [];
    for (const item of attention) {
      if (!item.reason || reasons.includes(item.reason)) continue;
      reasons.push(item.reason);
      if (reasons.length >= 3) break;
    }
    reasonText = reasons.join(' · ');
    if (attention.length > 3) reasonText += ' …';
  }
  const bannerReason = element('div', 'sys-banner-reason', reasonText);
  bannerReason.title = reasonText;
  bannerBody.append(bannerTitle, bannerReason);
  banner.append(bannerIcon, bannerBody);
  blocks.push(banner);

  // Four stat tiles
  const memoryPercent = Number.isFinite(memory.percent) ? Number(memory.percent) : 0;
  const memoryLevel =
    memoryPercent >= SYS_MEMORY_CRITICAL ? 'critical' : memoryPercent >= SYS_MEMORY_WARN ? 'warning' : 'ok';
  const cpuUsage = Number.isFinite(cpu.usagePercent) ? Number(cpu.usagePercent) : null;
  const cpuLevel =
    cpuUsage === null
      ? 'ok'
      : cpuUsage >= SYS_CPU_CRITICAL
        ? 'critical'
        : cpuUsage >= SYS_CPU_WARN
          ? 'warning'
          : 'ok';
  const projectsCrashed = Number(projects.crashed) || 0;
  const projectsLevel = projectsCrashed > 0 ? 'critical' : 'ok';
  const pair = memoryPair(memory.usedBytes, memory.totalBytes, memoryPercent);
  const heapValue = formatBytesCompact(processInfo.heapUsedBytes);
  const stats = element('div', 'sys-stats');
  stats.dataset.key = 'stats';
  stats.append(
    sysStatTile({
      key: 'tile-cpu',
      label: t('sys.tile.cpu'),
      icon: 'i-cpu',
      level: cpuLevel,
      value:
        cpuUsage === null ? '—' : t('sys.status.cpuValue', { usage: cpuUsage, cores: cpu.cores || 0 }),
      valueLtr: cpuUsage !== null,
      percent: cpuUsage === null ? undefined : cpuUsage
    }),
    sysStatTile({
      key: 'tile-memory',
      label: t('sys.tile.memory'),
      icon: 'i-memory',
      level: memoryLevel,
      value: t('sys.status.memoryValue', pair),
      valueLtr: true,
      percent: memoryPercent
    }),
    sysStatTile({
      key: 'tile-panel',
      label: t('sys.tile.panelMemory'),
      icon: 'i-server',
      level: 'ok',
      value: formatBytesCompact(processInfo.rssBytes),
      valueLtr: true,
      extra: t('sys.tile.heap', { value: heapValue }),
      extraLtr: true
    }),
    sysStatTile({
      key: 'tile-projects',
      label: t('sys.tile.projects'),
      icon: 'i-folder',
      level: projectsLevel,
      value: t('sys.status.projectsValue', {
        running: projects.running || 0,
        total: projects.total || 0,
        stopped: projects.stopped || 0
      })
    })
  );
  blocks.push(stats);

  // Needs attention
  const attentionSection = element('section', 'sys-section');
  attentionSection.dataset.key = 'attention';
  if (attention.length === 0) {
    const empty = element('div', 'sys-attn-empty');
    empty.append(sysIcon('i-check-circle', 'icon'), element('span', '', t('sys.status.noIssues')));
    attentionSection.append(empty);
  } else {
    const heading = element('h3', 'sys-section-title');
    const headingIcon = element('span', 'sys-section-icon');
    headingIcon.setAttribute('aria-hidden', 'true');
    headingIcon.append(sysIcon('i-alert', 'icon'));
    heading.append(headingIcon, element('span', '', t('sys.sec.attention')));
    const list = element('div', 'sys-attn-list');
    for (const item of attention) list.append(sysAttentionCard(item));
    attentionSection.append(heading, list);
  }
  blocks.push(attentionSection);

  // Collapsible sections
  const accordion = element('div', 'sys-acc');
  accordion.dataset.key = 'accordion';

  const securityRows = [];
  securityRows.push(
    sysRow(
      t('sys.fact.password'),
      t(server.passwordRequired ? 'sys.fact.passwordOn' : 'sys.fact.passwordOff'),
      { tone: server.passwordRequired ? 'ok' : 'warn' }
    ),
    sysRow(t('sys.fact.listen'), sysListenValue(server), {
      tone: server.localOnly ? 'ok' : 'warn',
      title: `${server.host || '127.0.0.1'}:${server.port || ''}`
    })
  );
  const hostList = Array.isArray(server.allowedHosts) ? server.allowedHosts : [];
  if (hostList.length > 0) {
    const joined = hostList.join(', ');
    securityRows.push(sysRow(t('sys.fact.allowedHosts'), joined, { mono: true, title: joined }));
  } else {
    const none = document.createDocumentFragment();
    none.append(
      document.createTextNode(`${t('sys.fact.allowedHostsNone')} (`),
      sysTech('127.0.0.1'),
      document.createTextNode(` ${t('sys.fact.only')})`)
    );
    securityRows.push(sysRow(t('sys.fact.allowedHosts'), none));
  }
  securityRows.push(
    sysRow(
      t('sys.fact.apiAccess'),
      t(security.apiOpen ? 'sys.fact.apiOpen' : 'sys.fact.apiLocked'),
      { tone: security.apiOpen ? 'warn' : 'ok' }
    ),
    sysRow(
      t('sys.fact.runFolder'),
      t(security.runFolderOpen ? 'sys.fact.runFolderOpen' : 'sys.fact.runFolderRestricted'),
      { tone: security.runFolderOpen ? 'warn' : 'ok' }
    ),
    sysRow(t('sys.fact.events'), t('sys.fact.eventsValue'))
  );
  const securitySummary =
    security.warningCount === 0
      ? t('sys.sec.securityOk')
      : security.warningCount === 1
        ? t('sys.sec.securityWarnOne')
        : t('sys.sec.securityWarnMany', { count: security.warningCount });
  accordion.append(
    sysAccordion({
      key: 'security',
      title: t('sys.sec.security'),
      summary: securitySummary,
      level: security.warningCount === 0 ? 'ok' : 'warn',
      content: securityRows
    })
  );

  const httpOn = Boolean(server.listening);
  const managerOn = !manager.shuttingDown;
  const liveOn = Boolean(state.wsConnected);
  const servicesDown = [!httpOn, !managerOn, !liveOn].filter(Boolean).length;
  const servicesSummary =
    servicesDown === 0
      ? t('sys.sec.servicesOk')
      : servicesDown === 1
        ? t('sys.sec.servicesDownOne')
        : t('sys.sec.servicesDownMany', { count: servicesDown });
  accordion.append(
    sysAccordion({
      key: 'services',
      title: t('sys.sec.services'),
      summary: servicesSummary,
      level: servicesDown === 0 ? 'ok' : 'danger',
      content: [
        sysStatusRow(t('sys.status.svc.http'), httpOn, 'sys.status.active', 'sys.status.inactive'),
        sysStatusRow(t('sys.status.svc.manager'), managerOn, 'sys.status.active', 'sys.status.inactive'),
        sysStatusRow(t('sys.status.live'), liveOn, 'sys.status.wsConnected', 'sys.status.wsDisconnected')
      ]
    })
  );

  const events = Array.isArray(system.events) ? system.events.slice().reverse() : [];
  const problems = [...state.projects.values()].filter(
    (project) => project.status === 'crashed' || (project.alert && project.alert.active)
  );
  const crashedProblems = problems.filter((project) => project.status === 'crashed').length;
  const diagSummary =
    problems.length === 0
      ? t('sys.sec.diagOk')
      : problems.length === 1
        ? t('sys.sec.diagErrorsOne')
        : t('sys.sec.diagErrorsMany', { count: problems.length });
  const diagContent = [element('h4', 'sys-subtitle', t('sys.diag.events'))];
  if (events.length === 0) {
    diagContent.push(element('p', 'sys-empty', t('sys.diag.noEvents')));
  } else {
    const eventList = element('div', 'sys-events');
    for (const event of events.slice(0, 12)) eventList.append(sysEventRow(event));
    diagContent.push(eventList);
  }
  diagContent.push(element('h4', 'sys-subtitle', t('sys.diag.projectErrors')));
  if (problems.length === 0) {
    diagContent.push(element('p', 'sys-empty', t('sys.diag.noProjectErrors')));
  } else {
    for (const project of problems) {
      const card = element('div', 'sys-event');
      const head = element('div', 'sys-event-head');
      const chip = element(
        'span',
        `sys-chip sys-chip-${project.status === 'crashed' ? 'critical' : 'warning'}`,
        statusLabel(project.status)
      );
      const title = element('span', 'sys-event-title', project.name || project.id);
      title.title = title.textContent;
      head.append(chip, title);
      if (project.lastExit?.at) {
        const time = element('span', 'sys-event-time sys-tech', formatLogTime(project.lastExit.at));
        time.setAttribute('dir', 'ltr');
        time.title = formatDateTime(project.lastExit.at);
        head.append(time);
      }
      card.append(head);
      const message = project.lastError || (project.alert && project.alert.message) || '';
      if (message) card.append(element('p', 'sys-event-message', String(message)));
      diagContent.push(card);
    }
  }
  accordion.append(
    sysAccordion({
      key: 'diagnostics',
      title: t('sys.sec.diagnostics'),
      summary: diagSummary,
      level: crashedProblems > 0 ? 'danger' : problems.length > 0 ? 'warn' : 'ok',
      content: diagContent
    })
  );

  const osValue = `${runtime.platform || '—'} ${runtime.osRelease || ''}`.trim();
  const envValue = t('sys.app.envValue', {
    arch: runtime.arch || '—',
    platform: runtime.platform || '—',
    release: runtime.osRelease || ''
  });
  const facts = [
    [t('sys.app.name'), app.name || 'EarthHost', false, ''],
    [t('sys.app.version'), app.version || '—', true, ''],
    [t('sys.app.node'), runtime.node || '—', true, ''],
    [t('sys.app.os'), osValue, true, ''],
    [
      t('sys.app.server'),
      server.listening ? t('sys.app.serverRunning') : t('sys.app.serverStopped'),
      false,
      server.listening ? 'ok' : 'danger'
    ],
    [t('sys.app.uptime'), formatDuration((runtime.uptimeSeconds || 0) * 1000), true, ''],
    [t('sys.app.pid'), String(runtime.pid ?? '—'), true, ''],
    [t('sys.app.environment'), envValue, true, ''],
    [t('sys.app.license'), app.license || '—', false, '']
  ];
  const factsGrid = element('dl', 'sys-facts');
  for (const [label, value, mono, tone] of facts) {
    const dt = element('dt', 'sys-fact-label', label);
    dt.title = label;
    const dd = element('dd', `sys-fact-value${tone ? ` tone-${tone}` : ''}${mono ? ' sys-tech' : ''}`, value);
    if (mono) dd.setAttribute('dir', 'ltr');
    dd.title = value;
    factsGrid.append(dt, dd);
  }
  accordion.append(
    sysAccordion({
      key: 'app',
      title: t('sys.sec.app'),
      summary: t('sys.sec.appSummary'),
      level: 'ok',
      content: [factsGrid]
    })
  );

  const aboutContent = [element('p', 'sys-about-desc', t('sys.about.desc'))];
  const links = element('div', 'sys-links');
  if (app.repository) links.append(sysLink(app.repository, t('sys.about.github')));
  if (app.readme) links.append(sysLink(app.readme, t('sys.about.readme')));
  if (links.childNodes.length) aboutContent.push(links);
  accordion.append(
    sysAccordion({
      key: 'about',
      title: t('sys.sec.about'),
      summary: t('sys.sec.aboutSummary'),
      level: 'ok',
      content: aboutContent
    })
  );

  blocks.push(accordion);

  const next = document.createElement('div');
  for (const block of blocks) next.append(block);
  morphChildren(body, next);
  dom.sysUpdated.textContent = state.systemUpdatedAt
    ? t('sys.updated', { time: formatLogTime(state.systemUpdatedAt) })
    : '';
  updateSystemBadge();
}

function buildDiagnosticReport() {
  const system = state.system;
  if (!system) return '';
  const app = system.app || {};
  const runtime = system.runtime || {};
  const server = system.server || {};
  const manager = system.manager || {};
  const warnings = systemWarnings(system);
  const attention = collectSystemAttention(system);
  const security = systemSecurityState(system);
  const criticalCount = attention.filter((item) => item.severity === 'critical').length;
  const warningWeight = attention
    .filter((item) => item.severity === 'warning')
    .reduce((total, item) => total + (item.weight || 1), 0);
  const lines = [];

  lines.push(t('sys.reportTitle'));
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push('');

  const bannerLevel = criticalCount > 0 ? 'critical' : warningWeight > 0 ? 'warning' : 'ok';
  let bannerTitle;
  if (bannerLevel === 'critical') bannerTitle = t('sys.banner.critical');
  else if (bannerLevel === 'warning') {
    bannerTitle =
      warningWeight === 1 ? t('sys.banner.warnOne') : t('sys.banner.warnMany', { count: warningWeight });
  } else bannerTitle = t('sys.banner.ok');
  lines.push(`== ${bannerTitle} ==`);
  if (attention.length === 0) {
    lines.push(t('sys.banner.okReason'));
  } else {
    const reasons = [];
    for (const item of attention) {
      if (!item.reason || reasons.includes(item.reason)) continue;
      reasons.push(item.reason);
    }
    lines.push(reasons.join(' · '));
  }
  lines.push('');
  lines.push(`[${t('sys.sec.attention')}]`);
  if (attention.length === 0) {
    lines.push(t('sys.status.noIssues'));
  } else {
    for (const item of attention) {
      const meta = [];
      if (item.time) meta.push(new Date(item.time).toISOString());
      if (item.exitText) meta.push(item.exitText);
      lines.push(
        `- [${t(`sys.level.${item.severity}`)}] ${item.title}${meta.length ? ` (${meta.join(', ')})` : ''}: ${item.desc || ''}`
      );
    }
  }
  lines.push('');
  lines.push(`[${t('sys.sec.security')}]`);
  lines.push(
    `${t('sys.fact.password')}: ${server.passwordRequired ? t('sys.fact.passwordOn') : t('sys.fact.passwordOff')}`
  );
  lines.push(
    `${t('sys.fact.listen')}: ${server.host}:${server.port} (${server.localOnly ? t('sys.fact.listenLocal') : t('sys.fact.listenNetwork')})`
  );
  lines.push(
    `${t('sys.fact.allowedHosts')}: ${(server.allowedHosts || []).join(', ') || `${t('sys.fact.allowedHostsNone')} (127.0.0.1 ${t('sys.fact.only')})`}`
  );
  lines.push(
    `${t('sys.fact.apiAccess')}: ${security.apiOpen ? t('sys.fact.apiOpen') : t('sys.fact.apiLocked')}`
  );
  lines.push(
    `${t('sys.fact.runFolder')}: ${t(security.runFolderOpen ? 'sys.fact.runFolderOpen' : 'sys.fact.runFolderRestricted')}`
  );
  lines.push(`${t('sys.fact.events')}: ${t('sys.fact.eventsValue')}`);
  for (const warning of warnings) {
    const params = { name: warning.name || '', host: warning.host || '', count: warning.count ?? '' };
    lines.push(
      `- [${t(`sys.level.${warning.level}`)}] ${t(`sys.warn.${warning.code}`, params)}: ${t(`sys.warn.${warning.code}.desc`, params)}`
    );
  }
  lines.push('');
  lines.push(`[${t('sys.sec.services')}]`);
  lines.push(`${t('sys.status.svc.http')}: ${server.listening ? t('sys.status.active') : t('sys.status.inactive')}`);
  lines.push(
    `${t('sys.status.svc.manager')}: ${!manager.shuttingDown ? t('sys.status.active') : t('sys.status.inactive')}`
  );
  lines.push(
    `${t('sys.status.live')}: ${state.wsConnected ? t('sys.status.wsConnected') : t('sys.status.wsDisconnected')}`
  );
  lines.push('');
  lines.push(`[${t('sys.sec.diagnostics')}]`);
  lines.push(t('sys.diag.events'));
  const events = Array.isArray(system.events) ? system.events : [];
  if (events.length === 0) lines.push(t('sys.diag.noEvents'));
  for (const event of events.slice(-15)) {
    lines.push(
      `${new Date(event.time || system.generatedAt || Date.now()).toISOString()} [${event.kind}] ${event.title || event.projectId}: ${event.message || ''}`
    );
  }
  lines.push(t('sys.diag.projectErrors'));
  const problems = [...state.projects.values()].filter(
    (project) => project.status === 'crashed' || (project.alert && project.alert.active)
  );
  if (problems.length === 0) lines.push(t('sys.diag.noProjectErrors'));
  for (const project of problems) {
    const message = project.lastError || (project.alert && project.alert.message) || '';
    lines.push(`${project.name || project.id} [${project.status}] ${message}`.trim());
  }
  lines.push('');
  lines.push(`[${t('sys.sec.app')}]`);
  lines.push(`${t('sys.app.name')}: ${app.name || 'EarthHost'}`);
  lines.push(`${t('sys.app.version')}: ${app.version || '-'}`);
  lines.push(`${t('sys.app.node')}: ${runtime.node || '-'}`);
  lines.push(`${t('sys.app.os')}: ${runtime.platform || '-'} ${runtime.osRelease || ''} (${runtime.arch || '-'})`);
  lines.push(
    `${t('sys.app.environment')}: ${t('sys.app.envValue', {
      arch: runtime.arch || '-',
      platform: runtime.platform || '-',
      release: runtime.osRelease || ''
    })}`
  );
  lines.push(
    `${t('sys.app.server')}: ${server.listening ? t('sys.app.serverRunning') : t('sys.app.serverStopped')} (${server.host}:${server.port})`
  );
  lines.push(`${t('sys.app.uptime')}: ${formatDuration((runtime.uptimeSeconds || 0) * 1000)}`);
  lines.push(`${t('sys.app.pid')}: ${runtime.pid ?? '-'}`);
  lines.push(`${t('sys.app.license')}: ${app.license || '-'}`);
  lines.push('');
  lines.push(`[${t('sys.sec.about')}]`);
  lines.push(t('sys.about.desc'));
  if (app.repository) lines.push(`${t('sys.about.github')}: ${app.repository}`);
  if (app.readme) lines.push(`${t('sys.about.readme')}: ${app.readme}`);
  return lines.join('\n');
}

async function copySystemText(value) {
  if (!value) return;
  let copied = false;
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      copied = true;
    } catch {
      copied = false;
    }
  }
  if (!copied) {
    const helper = document.createElement('textarea');
    helper.value = value;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.append(helper);
    helper.select();
    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
    helper.remove();
  }
  toast(t(copied ? 'sys.copyListenDone' : 'toast.pathCopyFailed'), copied ? 'success' : 'error');
}

async function copyDiagnosticReport() {
  const report = buildDiagnosticReport();
  if (!report) {
    toast(t('sys.loadError'), 'error');
    return;
  }
  let copied = false;
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(report);
      copied = true;
    } catch {
      copied = false;
    }
  }
  if (!copied) {
    const helper = document.createElement('textarea');
    helper.value = report;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.append(helper);
    helper.select();
    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
    helper.remove();
  }
  toast(t(copied ? 'sys.reportCopied' : 'sys.reportCopyFailed'), copied ? 'success' : 'error');
}

function openSystemCenter() {
  if (state.systemOpen || !dom.sysCenterPanel) return;
  state.systemOpen = true;
  state.systemReturnFocus = document.activeElement;
  dom.sysCenterBackdrop.hidden = false;
  dom.sysCenterPanel.hidden = false;
  renderSystemCenter();
  requestAnimationFrame(() => {
    dom.sysCenterBackdrop.classList.add('open');
    dom.sysCenterPanel.classList.add('open');
  });
  dom.sysCenterBtn.setAttribute('aria-expanded', 'true');
  updateSystemBadge();
  loadSystemInfo();
  setTimeout(() => {
    if (dom.sysCloseBtn) dom.sysCloseBtn.focus();
  }, 60);
}

function closeSystemCenter() {
  if (!state.systemOpen || !dom.sysCenterPanel) return;
  state.systemOpen = false;
  dom.sysCenterBtn.setAttribute('aria-expanded', 'false');
  dom.sysCenterPanel.classList.remove('open');
  dom.sysCenterBackdrop.classList.remove('open');
  setTimeout(() => {
    if (state.systemOpen) return;
    dom.sysCenterPanel.hidden = true;
    dom.sysCenterBackdrop.hidden = true;
  }, 260);
  if (state.systemReturnFocus && typeof state.systemReturnFocus.focus === 'function') {
    state.systemReturnFocus.focus();
  }
}

function initSystemCenter() {
  if (!dom.sysCenterBtn || !dom.sysCenterPanel) return;
  dom.sysCenterBtn.addEventListener('click', () => {
    if (state.systemOpen) closeSystemCenter();
    else openSystemCenter();
  });
  dom.sysCloseBtn.addEventListener('click', closeSystemCenter);
  dom.sysCenterBackdrop.addEventListener('click', closeSystemCenter);
  dom.sysRefreshBtn.addEventListener('click', () => loadSystemInfo());
  dom.sysCopyBtn.addEventListener('click', () => copyDiagnosticReport());
  dom.sysCenterBody.addEventListener('click', (event) => {
    const sectionButton = event.target.closest('.sys-acc-head');
    if (sectionButton) {
      toggleSystemSection(sectionButton.dataset.section);
      return;
    }
    const copyButton = event.target.closest('[data-sys-copy]');
    if (copyButton) {
      copySystemText(copyButton.dataset.sysCopy);
      return;
    }
    const actionButton = event.target.closest('[data-sys-action]');
    if (!actionButton) return;
    const action = actionButton.dataset.sysAction;
    if (action === 'restart') {
      const id = actionButton.dataset.projectId;
      if (!id) return;
      Promise.resolve(runProjectAction(id, 'restart')).finally(() => scheduleSystemRefresh(700));
    } else if (action === 'open-logs') {
      const id = actionButton.dataset.projectId;
      if (!id) return;
      selectProject(id, true);
      closeSystemCenter();
      requestAnimationFrame(() => {
        if (dom.logsViewport && typeof dom.logsViewport.focus === 'function') {
          dom.logsViewport.focus({ preventScroll: false });
        }
      });
    } else if (action === 'sort-projects') {
      const sort = actionButton.dataset.sort === 'cpu' ? 'cpu' : 'memory';
      state.projectSort = sort;
      renderSidebar();
      dom.projectList.scrollTop = 0;
      closeSystemCenter();
      toast(t(sort === 'cpu' ? 'sys.sort.cpu' : 'sys.sort.memory'), 'success');
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && state.systemOpen) {
      event.preventDefault();
      closeSystemCenter();
    }
  });
  state.systemInterval = setInterval(() => {
    if (state.shuttingDown || document.hidden || !state.systemOpen) return;
    loadSystemInfo({ silent: true });
  }, 10000);
  loadSystemInfo({ silent: true });
}

function bindEvents() {
  dom.projectList.addEventListener('click', (event) => {
    const actionButton = event.target.closest('[data-action]');
    const item = event.target.closest('.project-item');
    if (!item) return;
    const id = item.dataset.id;
    if (actionButton) {
      event.stopPropagation();
      // A mouse click must not keep the row buttons visible after the pointer leaves.
      if (event.detail > 0) actionButton.blur();
      runProjectAction(id, actionButton.dataset.action);
      return;
    }
    selectProject(id);
  });

  dom.projectList.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    if (event.target.closest('[data-action]')) return;
    const item = event.target.closest('.project-item');
    if (!item) return;
    event.preventDefault();
    selectProject(item.dataset.id);
  });

  $('startAllBtn').addEventListener('click', () => runGlobalAction('start-all'));
  $('stopAllBtn').addEventListener('click', () => runGlobalAction('stop-all'));
  $('restartAllBtn').addEventListener('click', () => runGlobalAction('restart-all'));

  const setActionsMenu = (open) => {
    dom.actionsMenu.hidden = !open;
    dom.actionsBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  };
  dom.actionsBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    setActionsMenu(dom.actionsMenu.hidden);
  });
  dom.actionsMenu.addEventListener('click', (event) => {
    if (event.target.closest('.menu-item')) setActionsMenu(false);
  });
  document.addEventListener('click', (event) => {
    if (dom.actionsMenu.hidden || event.target.closest('#actionsMenuWrap')) return;
    setActionsMenu(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !dom.actionsMenu.hidden) setActionsMenu(false);
  });
  $('addProjectBtn').addEventListener('click', () => openProjectDialog());
  $('emptyAddBtn').addEventListener('click', () => openProjectDialog());
  $('refreshBtn').addEventListener('click', async () => {
    try {
      const data = await api('/api/state');
      applyBootstrap(data);
      toast(t('dialog.refreshed'), 'success');
    } catch (error) {
      toast(error.message, 'error');
    }
  });

  dom.startProjectBtn.addEventListener('click', () => {
    if (state.selectedId) runProjectAction(state.selectedId, 'start');
  });
  dom.stopProjectBtn.addEventListener('click', () => {
    if (state.selectedId) runProjectAction(state.selectedId, 'stop');
  });
  dom.restartProjectBtn.addEventListener('click', () => {
    if (state.selectedId) runProjectAction(state.selectedId, 'restart');
  });
  dom.editProjectBtn.addEventListener('click', () => {
    if (state.selectedId) openProjectDialog(state.selectedId);
  });
  dom.deleteProjectBtn.addEventListener('click', deleteSelectedProject);

  dom.projectSubtitle.addEventListener('click', copyProjectPath);
  dom.projectSubtitle.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    copyProjectPath();
  });

  dom.streamFilter.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-stream]');
    if (!button) return;
    state.filterStream = button.dataset.stream;
    for (const child of dom.streamFilter.querySelectorAll('button')) {
      child.classList.toggle('active', child === button);
    }
    positionStreamPill();
    applyLogFilters();
  });

  window.addEventListener('resize', () => positionStreamPill(true));

  dom.logSearch.addEventListener('input', () => {
    clearTimeout(state.searchTimer);
    state.searchTimer = setTimeout(() => {
      state.search = dom.logSearch.value.trim().toLowerCase();
      applyLogFilters();
    }, 90);
  });

  dom.clearLogsBtn.addEventListener('click', clearLogs);

  dom.closeProjectDialogBtn.addEventListener('click', closeProjectDialog);
  dom.projectCancelBtn.addEventListener('click', closeProjectDialog);
  dom.projectForm.addEventListener('submit', submitProjectForm);

  dom.memoryLimitMinus.addEventListener('click', () => {
    setMemoryLimit(memoryLimitValue() - MEMORY_LIMIT_STEP);
  });
  dom.memoryLimitPlus.addEventListener('click', () => {
    setMemoryLimit(memoryLimitValue() + MEMORY_LIMIT_STEP);
  });
  dom.fieldMemoryLimit.addEventListener('input', syncMemoryLimitPresets);
  dom.fieldMemoryLimit.addEventListener('blur', () => {
    if (dom.fieldMemoryLimit.value.trim() === '') {
      setMemoryLimit(0, { smooth: false });
    } else {
      setMemoryLimit(memoryLimitValue());
    }
  });
  for (const preset of dom.memoryPresets) {
    preset.addEventListener('click', () => {
      setMemoryLimit(Number(preset.dataset.memoryPreset));
    });
  }

  dom.fieldName.addEventListener('input', () => {
    if (state.editingId || state.idTouched) return;
    const slug = dom.fieldName.value
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48);
    if (slug) dom.fieldId.value = slug;
  });
  dom.fieldId.addEventListener('input', () => {
    state.idTouched = Boolean(dom.fieldId.value.trim());
  });

  dom.fieldRuntime.addEventListener('change', syncRuntimeUI);
  dom.runtimeButton.addEventListener('click', (event) => {
    event.stopPropagation();
    if (dom.runtimeMenu.hidden) openRuntimeMenu();
    else closeRuntimeMenu();
  });
  dom.runtimeButton.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (dom.runtimeMenu.hidden) {
        openRuntimeMenu();
        return;
      }
      const items = runtimeMenuItems();
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      runtimeMenuIndex = (runtimeMenuIndex + delta + items.length) % items.length;
      highlightRuntimeItem();
    } else if ((event.key === 'Enter' || event.key === ' ') && !dom.runtimeMenu.hidden) {
      event.preventDefault();
      const item = runtimeMenuItems()[runtimeMenuIndex];
      if (item) chooseRuntime(item.dataset.runtime);
    } else if (event.key === 'Escape' && !dom.runtimeMenu.hidden) {
      event.preventDefault();
      event.stopPropagation();
      closeRuntimeMenu();
    }
  });
  dom.runtimeMenu.addEventListener('click', (event) => {
    const item = event.target.closest('[data-runtime]');
    if (item) chooseRuntime(item.dataset.runtime);
  });
  document.addEventListener('click', (event) => {
    if (dom.runtimeMenu.hidden || event.target.closest('#runtimeSelect')) return;
    closeRuntimeMenu();
  });
  dom.fieldScript.addEventListener('change', () => {
    const value = dom.fieldScript.value.trim();
    if (/\.py$/i.test(value)) {
      dom.fieldRuntime.value = 'python';
      syncRuntimeUI();
    } else if (/\.(?:c|m)?js$/i.test(value)) {
      dom.fieldRuntime.value = 'node';
      syncRuntimeUI();
    }
  });

  dom.pickScriptBtn.addEventListener('click', () => dom.scriptFileInput.click());
  dom.scriptFileInput.addEventListener('change', () => {
    const picked = dom.scriptFileInput.files ? [...dom.scriptFileInput.files] : [];
    dom.scriptFileInput.value = '';
    if (picked.length) uploadFiles(picked);
  });

  dom.pickFolderBtn.addEventListener('click', () => dom.folderFileInput.click());
  dom.folderFileInput.addEventListener('change', () => {
    const files = dom.folderFileInput.files;
    const picked = files ? [...files] : [];
    dom.folderFileInput.value = '';
    if (picked.length) uploadFolder(picked);
  });

  localPathSuggest = attachPathSuggest(dom.fieldLocalPath, dom.localPathSuggest);
  dom.runPathInput.addEventListener('focus', () => dom.runPathInput.removeAttribute('readonly'));
  dom.runPathInput.addEventListener('blur', () => dom.runPathInput.setAttribute('readonly', ''));

  dom.fieldLocalPath.addEventListener('input', () => {
    const value = dom.fieldLocalPath.value.trim();
    if (!value) {
      dom.fieldCwd.value = '.';
      dom.scriptUploadHint.hidden = true;
      return;
    }
    applyLocalFolder(value, false);
  });
  dom.pickLocalFolderBtn.addEventListener('click', () => {
    if (window.chrome && window.chrome.webview) {
      window.chrome.webview.postMessage({ type: 'pickFolder' });
      return;
    }
    dom.fieldLocalPath.focus();
    dom.fieldLocalPath.select();
    dom.scriptUploadHint.hidden = false;
    dom.scriptUploadHint.textContent = t('dialog.localFolderPrompt');
  });
  if (window.chrome && window.chrome.webview) {
    window.chrome.webview.addEventListener('message', handleHostMessage);
  } else {
    window.addEventListener('message', handleHostMessage);
  }

  dom.confirmOkBtn.addEventListener('click', () => closeConfirm(true));
  dom.confirmCancelBtn.addEventListener('click', () => closeConfirm(false));
  dom.confirmCloseBtn.addEventListener('click', () => closeConfirm(false));
  dom.confirmDialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeConfirm(false);
  });

  $('runFolderBtn').addEventListener('click', openRunPathDialog);
  dom.runPathForm.addEventListener('submit', submitRunPath);
  dom.runPathCloseBtn.addEventListener('click', closeRunPathDialog);
  dom.runPathCancelBtn.addEventListener('click', closeRunPathDialog);
  dom.runPathDialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeRunPathDialog();
  });

  $('shutdownBtn').addEventListener('click', openShutdownDialog);
  dom.shutdownCancelBtn.addEventListener('click', () => dom.shutdownDialog.close());
  dom.shutdownCancelX.addEventListener('click', () => dom.shutdownDialog.close());
  dom.shutdownStopBtn.addEventListener('click', () => handleShutdownChoice(true));
  dom.shutdownKeepBtn.addEventListener('click', () => handleShutdownChoice(false));

  dom.reloadBtn.addEventListener('click', () => window.location.reload());

  dom.themeToggleBtn.addEventListener('click', () => {
    applyTheme(currentTheme() === 'light' ? 'dark' : 'light');
  });

  dom.projectDialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeProjectDialog();
  });
}

/* ------------------------------------------------------------------ */
/* Smooth wheel scrolling with a light ease for every scroll area      */
/* ------------------------------------------------------------------ */

function initSmoothScroll() {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const states = new WeakMap();

  // At least one whole pixel per frame while still on the way, rounded toward
  // the target so fractional piles never stall on integer scroll positions.
  function easeStep(delta, fullDiff) {
    if (Math.abs(delta) < 1) return Math.sign(fullDiff);
    return Math.sign(delta) * Math.max(1, Math.floor(Math.abs(delta)));
  }

  function scrollableTarget(node) {
    let el = node instanceof Element ? node : null;
    while (el && el !== document.body && el !== document.documentElement) {
      if (el.tagName === 'TEXTAREA') return null;
      const style = getComputedStyle(el);
      const canY = (style.overflowY === 'auto' || style.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1;
      const canX = (style.overflowX === 'auto' || style.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 1;
      if (canY || canX) return { el, canY, canX };
      el = el.parentElement;
    }
    // The page itself (small screens and the login page).
    const root = document.scrollingElement || document.documentElement;
    if (root && root.scrollHeight > root.clientHeight + 1) return { el: root, canY: true, canX: false };
    return null;
  }

  function getState(el) {
    let st = states.get(el);
    if (st) return st;
    st = {
      raf: 0,
      active: false,
      last: 0,
      prevBehavior: '',
      targetTop: el.scrollTop,
      targetLeft: el.scrollLeft,
      appliedTop: el.scrollTop,
      appliedLeft: el.scrollLeft
    };
    states.set(el, st);
    el.addEventListener(
      'scroll',
      () => {
        if (!st.active) {
          st.targetTop = el.scrollTop;
          st.targetLeft = el.scrollLeft;
          st.appliedTop = el.scrollTop;
          st.appliedLeft = el.scrollLeft;
        }
      },
      { passive: true }
    );
    return st;
  }

  // Stops the ease and restores the element's own scroll behavior.
  function stopEase(el, st) {
    if (!st.active) return;
    if (st.raf) cancelAnimationFrame(st.raf);
    st.raf = 0;
    st.active = false;
    el.style.scrollBehavior = st.prevBehavior;
    st.targetTop = el.scrollTop;
    st.targetLeft = el.scrollLeft;
    st.appliedTop = el.scrollTop;
    st.appliedLeft = el.scrollLeft;
  }

  document.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey || event.defaultPrevented) return;
      if (!(event.target instanceof Element)) return;
      const found = scrollableTarget(event.target);
      if (!found) return;
      const { el } = found;

      let dx = event.deltaX;
      let dy = event.deltaY;
      if (event.deltaMode === 1) {
        dx *= 16;
        dy *= 16;
      } else if (event.deltaMode === 2) {
        dx *= el.clientWidth;
        dy *= el.clientHeight;
      }
      // Horizontal strips (the mobile project list) follow a normal wheel.
      if (!found.canY && found.canX) {
        dx = dy || dx;
        dy = 0;
      }
      if (!found.canX) dx = 0;
      if (!found.canY) dy = 0;
      if (!dx && !dy) return;

      const st = getState(el);
      if (!st.active) {
        // Start from the real position; layout changes or jumps may have moved it.
        st.targetTop = el.scrollTop;
        st.targetLeft = el.scrollLeft;
        st.appliedTop = el.scrollTop;
        st.appliedLeft = el.scrollLeft;
      }
      const maxTop = Math.max(0, el.scrollHeight - el.clientHeight);
      const maxLeft = Math.max(0, el.scrollWidth - el.clientWidth);
      const nextTop = Math.max(0, Math.min(maxTop, st.targetTop + dy));
      const nextLeft = Math.max(0, Math.min(maxLeft, st.targetLeft + dx));
      // At the edge, leave the event alone so the page can chain normally.
      if (nextTop === st.targetTop && nextLeft === st.targetLeft && !st.active) return;

      event.preventDefault();
      st.targetTop = nextTop;
      st.targetLeft = nextLeft;
      if (st.active) return;

      st.active = true;
      st.last = performance.now();
      // CSS smooth scrolling on some panels would fight our frame-by-frame ease.
      st.prevBehavior = el.style.scrollBehavior;
      el.style.scrollBehavior = 'auto';
      const step = (now) => {
        const curTop = el.scrollTop;
        const curLeft = el.scrollLeft;
        // A scrollbar drag or code jump moved the element: let it take over.
        if (Math.abs(curTop - st.appliedTop) > 3 || Math.abs(curLeft - st.appliedLeft) > 3) {
          stopEase(el, st);
          return;
        }
        const dt = Math.min(48, Math.max(1, now - st.last));
        st.last = now;
        // Light exponential ease: fast start, soft landing.
        const ease = 1 - Math.exp(-dt / 110);
        const diffTop = st.targetTop - curTop;
        const diffLeft = st.targetLeft - curLeft;
        if (Math.abs(diffTop) < 0.5 && Math.abs(diffLeft) < 0.5) {
          el.scrollTop = st.targetTop;
          el.scrollLeft = st.targetLeft;
          stopEase(el, st);
          return;
        }
        // scrollTop is whole pixels in some engines. Move at least 1px while
        // far from the target so the last pixels never get stuck.
        const nextTop = Math.abs(diffTop) < 0.5 ? curTop : curTop + easeStep(diffTop * ease, diffTop);
        const nextLeft = Math.abs(diffLeft) < 0.5 ? curLeft : curLeft + easeStep(diffLeft * ease, diffLeft);
        el.scrollTop = nextTop;
        el.scrollLeft = nextLeft;
        st.appliedTop = el.scrollTop;
        st.appliedLeft = el.scrollLeft;
        st.raf = requestAnimationFrame(step);
      };
      st.raf = requestAnimationFrame(step);
    },
    { passive: false }
  );

  // Dragging a scrollbar cancels the running ease.
  document.addEventListener('pointerdown', (event) => {
    if (!(event.target instanceof Element)) return;
    const found = scrollableTarget(event.target);
    if (!found) return;
    const st = states.get(found.el);
    if (st && st.active) stopEase(found.el, st);
  });
}

let uptimeTimer = null;
function startTicker() {
  if (uptimeTimer) clearInterval(uptimeTimer);
  uptimeTimer = setInterval(() => {
    const project = selectedProject();
    if (!project || project.status !== 'running' || !project.startedAt) return;
    dom.uptimeValue.textContent = formatDuration(Date.now() - project.startedAt);
  }, 1000);
}

function refreshLanguageUI() {
  refreshConnection();
  renderSidebar();
  renderSelected();
  positionStreamPill();
  if (!dom.offlineOverlay.hidden) renderOffline();
  if (state.selectedId) applyLogFilters();
  else dom.logEmptyText.textContent = t('logs.selectProject');
  if (state.systemOpen) renderSystemCenter();
  if (dom.projectDialog.open) {
    const definition = state.editingId ? state.definitions.get(state.editingId) : null;
    const project = state.editingId ? state.projects.get(state.editingId) : null;
    dom.projectDialogTitle.textContent = state.editingId
      ? t('dialog.editTitle', { name: project?.name || definition?.name || '' })
      : t('dialog.newTitle');
    markBusy(dom.projectSubmitBtn.disabled);
    syncRuntimeUI();
  }
}

window.HostI18n.apply(document);
window.HostI18n.onChange(refreshLanguageUI);

Stickers.init();
bindEvents();
initCursorGlow();
initSmoothScroll();
initSystemCenter();
positionStreamPill(true);
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => positionStreamPill(true));
}
startTicker();
loadInitialState();
