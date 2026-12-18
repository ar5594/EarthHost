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
    dom.themeColorMeta.setAttribute('content', next === 'light' ? '#e8f3fb' : '#041526');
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
    ['start', 'i-play-fill', 'actions.start', true],
    ['stop', 'i-stop-fill', 'actions.stop', true],
    ['restart', 'i-restart', 'actions.restart', false]
  ];
  for (const [action, icon, labelKey, filled] of actionDefs) {
    const button = element('button', 'mini-action');
    const label = t(labelKey);
    button.type = 'button';
    button.dataset.action = action;
    button.title = label;
    button.setAttribute('aria-label', label);
    button.innerHTML = `<svg class="icon${filled ? ' icon-fill' : ''}"><use href="#${icon}"></use></svg>`;
    actions.append(button);
  }

  item.append(dot, body, actions);
  updateSidebarItem(item, project);
  return item;
}

function updateSidebarItem(item, project) {
  item.dataset.status = project.status;
  item.classList.toggle('active', project.id === state.selectedId);

  const dot = item.querySelector('[data-role="dot"]');
  dot.className = `status-dot ${project.status}`;
  item.querySelector('[data-role="name"]').textContent = project.name;

  const meta = item.querySelector('[data-role="meta"]');
  const busy = state.busyProjects.has(project.id);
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

  const startBtn = item.querySelector('[data-action="start"]');
  const stopBtn = item.querySelector('[data-action="stop"]');
  const restartBtn = item.querySelector('[data-action="restart"]');

  const actionLabelKeys = {
    start: 'actions.start',
    stop: 'actions.stop',
    restart: 'actions.restart'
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
  restartBtn.disabled = busy || project.status === 'stopping';
}

function renderSidebar() {
  const projects = [...state.projects.values()];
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
    dom.fieldScript.value = definition.script;
    dom.fieldCwd.value = definition.cwd;
    dom.fieldLocalPath.value = definition.cwd === '.' ? '' : definition.cwd;
    setMemoryLimit(definition.memoryLimitMB ?? 512, { smooth: false });
  } else {
    dom.projectDialogTitle.textContent = t('dialog.newTitle');
    dom.fieldName.value = '';
    dom.fieldId.value = '';
    dom.fieldScript.value = 'index.js';
    dom.fieldCwd.value = '.';
    dom.fieldLocalPath.value = '';
    setMemoryLimit(512, { smooth: false });
  }

  if (dom.projectDialogIcon) {
    dom.projectDialogIcon.setAttribute('href', id ? '#i-pencil' : '#i-add-project');
  }
  markBusy(false);
  dom.projectDialog.showModal();
  setTimeout(() => dom.fieldName.focus(), 30);
}

function closeProjectDialog() {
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
  if (!dom.fieldName.value.trim()) {
    dom.fieldName.value = fileName.replace(/\.(c|m)?js$/i, '');
  }
  if (!state.editingId && !state.idTouched) {
    const slug = slugify(dom.fieldName.value);
    if (slug) dom.fieldId.value = slug;
  }

  const isIndex = /^index\.(c|m)?js$/i.test(fileName);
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
  state.uploadedIndex = /^index\.(c|m)?js$/i.test(dom.fieldScript.value.trim());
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

  const scripts = list.filter((file) => /\.(c|m)?js$/i.test(file.name));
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

    const rootName = scripts[0].name.replace(/\.(c|m)?js$/i, '') || 'project';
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
  if (!/\.(c|m)?js$/i.test(file.name)) {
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

const SYS_LEVEL_ICONS = { info: 'i-info', warning: 'i-alert', critical: 'i-x-circle' };

function formatBytesCompact(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  return formatMemory(bytes / (1024 * 1024));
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

function systemAlertCount(system) {
  return systemWarnings(system).filter((warning) => warning.level === 'warning' || warning.level === 'critical').length;
}

function updateSystemBadge() {
  if (!dom.sysCenterBadge) return;
  const count = systemAlertCount(state.system);
  dom.sysCenterBadge.hidden = count === 0;
  dom.sysCenterBadge.textContent = count > 9 ? '9+' : String(count);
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

function sysSection(titleKey, iconId) {
  const section = element('section', 'sys-section');
  const head = element('h3', 'sys-section-title');
  const icon = element('span', 'sys-section-icon');
  icon.setAttribute('aria-hidden', 'true');
  icon.innerHTML = `<svg class="icon"><use href="#${iconId}"></use></svg>`;
  head.append(icon, element('span', '', t(titleKey)));
  const body = element('div', 'sys-list');
  section.append(head, body);
  return { section, body };
}

function sysRow(label, value, options = {}) {
  const row = element('div', 'sys-row');
  const labelNode = element('span', 'sys-row-label', label);
  const classes = ['sys-row-value'];
  if (options.mono) classes.push('sys-mono');
  if (options.tone) classes.push(`tone-${options.tone}`);
  const valueNode = element('span', classes.join(' '), value);
  row.append(labelNode, valueNode);
  return row;
}

function sysMeter(percent) {
  const meter = element('div', 'sys-meter');
  const fill = element('span', 'sys-meter-fill');
  const value = Math.max(0, Math.min(100, Number(percent) || 0));
  fill.style.width = `${value}%`;
  if (value >= 85) fill.classList.add('is-high');
  meter.append(fill);
  return meter;
}

function sysStatCard(label, value, percent, extra) {
  const card = element('div', 'sys-stat');
  const head = element('div', 'sys-stat-head');
  head.append(element('span', 'sys-stat-label', label), element('span', 'sys-stat-value', value));
  card.append(head);
  if (Number.isFinite(percent)) card.append(sysMeter(percent));
  if (extra) card.append(element('span', 'sys-stat-extra', extra));
  return card;
}

function sysStatusRow(label, active, activeKey, inactiveKey) {
  const row = element('div', 'sys-row');
  const labelNode = element('span', 'sys-row-label', label);
  const valueNode = element('span', `sys-row-value sys-service ${active ? 'is-on' : 'is-off'}`);
  const dot = element('span', 'sys-dot');
  dot.setAttribute('aria-hidden', 'true');
  valueNode.append(dot, element('span', '', t(active ? activeKey : inactiveKey)));
  row.append(labelNode, valueNode);
  return row;
}

function sysAlertCard(warning) {
  const level = ['info', 'warning', 'critical'].includes(warning.level) ? warning.level : 'info';
  const params = { name: warning.name || '', host: warning.host || '', count: warning.count ?? '' };
  const card = element('div', `sys-alert sys-alert-${level}`);
  const icon = element('span', 'sys-alert-icon');
  icon.setAttribute('aria-hidden', 'true');
  icon.innerHTML = `<svg class="icon"><use href="#${SYS_LEVEL_ICONS[level]}"></use></svg>`;
  const content = element('div', 'sys-alert-content');
  const head = element('div', 'sys-alert-head');
  head.append(
    element('span', 'sys-alert-title', t(`sys.warn.${warning.code}`, params)),
    element('span', `sys-chip sys-chip-${level}`, t(`sys.level.${level}`))
  );
  content.append(head, element('p', 'sys-alert-desc', t(`sys.warn.${warning.code}.desc`, params)));
  card.append(icon, content);
  return card;
}

function sysEventRow(event) {
  const card = element('div', 'sys-event');
  const head = element('div', 'sys-event-head');
  const kindKey = `sys.diag.kind.${event.kind}`;
  const kindText = t(kindKey);
  const level = event.kind === 'crash' ? 'critical' : 'warning';
  head.append(
    element('span', `sys-chip sys-chip-${level}`, kindText === kindKey ? event.kind : kindText),
    element('span', 'sys-event-title', event.title || event.projectId || 'EarthHost'),
    element('span', 'sys-event-time sys-mono', event.time ? formatDateTime(event.time) : '')
  );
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

function renderSystemCenter() {
  if (!dom.sysCenterBody) return;
  const body = dom.sysCenterBody;
  const scrollTop = body.scrollTop;
  body.replaceChildren();
  const system = state.system;

  if (!system) {
    body.append(element('div', 'sys-placeholder', state.systemError ? t('sys.loadError') : t('sys.loading')));
    dom.sysUpdated.textContent = '';
    return;
  }

  const app = system.app || {};
  const runtime = system.runtime || {};
  const server = system.server || {};
  const sys = system.system || {};
  const manager = system.manager || {};
  const warnings = systemWarnings(system);
  const alertCount = systemAlertCount(system);

  const security = sysSection('sys.sec.security', 'i-shield-check');
  for (const warning of warnings) security.body.append(sysAlertCard(warning));
  security.body.append(
    sysRow(
      t('sys.fact.password'),
      t(server.passwordRequired ? 'sys.fact.passwordOn' : 'sys.fact.passwordOff'),
      { tone: server.passwordRequired ? 'ok' : 'warn' }
    ),
    sysRow(
      t('sys.fact.listen'),
      t(server.localOnly ? 'sys.fact.listenLocal' : 'sys.fact.listenNetwork', {
        host: server.host,
        port: server.port
      }),
      { mono: true, tone: server.localOnly ? 'ok' : 'warn' }
    ),
    sysRow(
      t('sys.fact.allowedHosts'),
      server.allowedHosts && server.allowedHosts.length
        ? server.allowedHosts.join(', ')
        : t('sys.fact.allowedHostsNone'),
      { mono: Boolean(server.allowedHosts && server.allowedHosts.length) }
    ),
    sysRow(
      t('sys.fact.apiAccess'),
      server.passwordRequired ? t('sys.fact.apiLocked') : t('sys.fact.apiOpen'),
      { tone: server.passwordRequired ? 'ok' : 'warn' }
    ),
    sysRow(t('sys.fact.runFolder'), t('sys.fact.runFolderOpen'), { tone: 'warn' }),
    sysRow(t('sys.fact.events'), t('sys.fact.eventsValue'))
  );
  body.append(security.section);

  const info = sysSection('sys.sec.app', 'i-info');
  info.body.append(
    sysRow(t('sys.app.name'), `${app.name || 'EarthHost'}${app.version ? ` ${app.version}` : ''}`),
    sysRow(t('sys.app.version'), app.version || '—', { mono: true }),
    sysRow(t('sys.app.node'), runtime.node || '—', { mono: true }),
    sysRow(
      t('sys.app.os'),
      `${runtime.platform || '—'} ${runtime.osRelease || ''}${runtime.arch ? ` (${runtime.arch})` : ''}`.trim(),
      { mono: true }
    ),
    sysRow(t('sys.app.server'), server.listening ? t('sys.app.serverRunning') : t('sys.app.serverStopped'), {
      tone: server.listening ? 'ok' : 'danger'
    }),
    sysRow(t('sys.app.uptime'), formatDuration((runtime.uptimeSeconds || 0) * 1000), { mono: true }),
    sysRow(t('sys.app.pid'), String(runtime.pid ?? '—'), { mono: true }),
    sysRow(
      t('sys.app.environment'),
      t('sys.app.envValue', {
        arch: runtime.arch || '—',
        platform: runtime.platform || '—',
        release: runtime.osRelease || ''
      })
    ),
    sysRow(t('sys.app.license'), app.license || '—')
  );
  body.append(info.section);

  const status = sysSection('sys.sec.status', 'i-cpu');
  const cpu = sys.cpu || {};
  const memory = sys.memory || {};
  const processInfo = sys.process || {};
  const projects = manager.projects || { total: 0, running: 0, stopped: 0, crashed: 0 };
  const cpuUsage = Number.isFinite(cpu.usagePercent) ? cpu.usagePercent : null;
  status.body.append(
    sysStatCard(
      t('sys.status.cpu'),
      cpuUsage === null ? '—' : t('sys.status.cpuValue', { usage: cpuUsage, cores: cpu.cores || 0 }),
      cpuUsage
    ),
    sysStatCard(
      t('sys.status.memory'),
      t('sys.status.memoryValue', {
        used: formatBytesCompact(memory.usedBytes),
        total: formatBytesCompact(memory.totalBytes),
        percent: memory.percent || 0
      }),
      memory.percent
    ),
    sysStatCard(
      t('sys.status.panelMemory'),
      formatBytesCompact(processInfo.rssBytes),
      null,
      `${t('sys.status.heap')}: ${formatBytesCompact(processInfo.heapUsedBytes)}`
    ),
    sysRow(
      t('sys.status.projects'),
      t('sys.status.projectsValue', {
        running: projects.running || 0,
        total: projects.total || 0,
        stopped: projects.stopped || 0
      }),
      { tone: projects.crashed ? 'danger' : 'ok' }
    ),
    sysStatusRow(
      t('sys.status.websocket'),
      Boolean(state.wsConnected),
      'sys.status.wsConnected',
      'sys.status.wsDisconnected'
    ),
    sysStatusRow(t('sys.status.svc.http'), Boolean(server.listening), 'sys.status.active', 'sys.status.inactive'),
    sysStatusRow(t('sys.status.svc.manager'), !manager.shuttingDown, 'sys.status.active', 'sys.status.inactive'),
    sysStatusRow(
      t('sys.status.svc.websocket'),
      Boolean(state.wsConnected),
      'sys.status.active',
      'sys.status.inactive'
    ),
    sysRow(
      t('sys.status.issues'),
      alertCount > 0 ? t('sys.status.issuesCount', { count: alertCount }) : t('sys.status.noIssues'),
      { tone: alertCount > 0 ? 'warn' : 'ok' }
    )
  );
  body.append(status.section);

  const diag = sysSection('sys.sec.diagnostics', 'i-clock');
  diag.body.append(element('h4', 'sys-subtitle', t('sys.diag.events')));
  const events = Array.isArray(system.events) ? system.events.slice().reverse() : [];
  if (events.length === 0) {
    diag.body.append(element('p', 'sys-empty', t('sys.diag.noEvents')));
  } else {
    const list = element('div', 'sys-events');
    for (const event of events.slice(0, 12)) list.append(sysEventRow(event));
    diag.body.append(list);
  }
  diag.body.append(element('h4', 'sys-subtitle', t('sys.diag.projectErrors')));
  const problems = [...state.projects.values()].filter(
    (project) => project.status === 'crashed' || (project.alert && project.alert.active)
  );
  if (problems.length === 0) {
    diag.body.append(element('p', 'sys-empty', t('sys.diag.noProjectErrors')));
  } else {
    for (const project of problems) {
      const card = element('div', 'sys-event');
      const head = element('div', 'sys-event-head');
      head.append(
        element(
          'span',
          `sys-chip sys-chip-${project.status === 'crashed' ? 'critical' : 'warning'}`,
          statusLabel(project.status)
        ),
        element('span', 'sys-event-title', project.name || project.id)
      );
      card.append(head);
      const message = project.lastError || (project.alert && project.alert.message) || '';
      if (message) card.append(element('p', 'sys-event-message', String(message)));
      diag.body.append(card);
    }
  }
  body.append(diag.section);

  const about = sysSection('sys.sec.about', 'i-shield-check');
  about.body.append(
    element('p', 'sys-about-desc', t('sys.about.desc')),
    sysRow(t('sys.app.version'), app.version || '—', { mono: true }),
    sysRow(t('sys.about.developer'), app.author || 'EarthHost contributors')
  );
  if (app.repository || app.readme) {
    const links = element('div', 'sys-links');
    if (app.repository) links.append(sysLink(app.repository, t('sys.about.github')));
    if (app.readme) links.append(sysLink(app.readme, t('sys.about.readme')));
    about.body.append(links);
  }
  body.append(about.section);

  body.scrollTop = scrollTop;
  dom.sysUpdated.textContent = state.systemUpdatedAt
    ? t('sys.updated', { time: formatLogTime(state.systemUpdatedAt) })
    : '';
}

function buildDiagnosticReport() {
  const system = state.system;
  if (!system) return '';
  const app = system.app || {};
  const runtime = system.runtime || {};
  const server = system.server || {};
  const sys = system.system || {};
  const manager = system.manager || {};
  const cpu = sys.cpu || {};
  const memory = sys.memory || {};
  const processInfo = sys.process || {};
  const projects = manager.projects || { total: 0, running: 0, stopped: 0, crashed: 0 };
  const lines = [];

  lines.push(t('sys.reportTitle'));
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push('');
  lines.push(`[${t('sys.sec.app')}]`);
  lines.push(`${t('sys.app.name')}: ${app.name || 'EarthHost'} ${app.version || ''}`.trim());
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
  lines.push(`${t('sys.app.server')}: ${server.listening ? t('sys.app.serverRunning') : t('sys.app.serverStopped')} (${server.host}:${server.port})`);
  lines.push(`${t('sys.app.uptime')}: ${formatDuration((runtime.uptimeSeconds || 0) * 1000)}`);
  lines.push(`${t('sys.app.pid')}: ${runtime.pid ?? '-'}`);
  lines.push(`${t('sys.app.license')}: ${app.license || '-'}`);
  lines.push('');
  lines.push(`[${t('sys.sec.security')}]`);
  lines.push(`${t('sys.fact.password')}: ${server.passwordRequired ? t('sys.fact.passwordOn') : t('sys.fact.passwordOff')}`);
  lines.push(`${t('sys.fact.listen')}: ${server.host}:${server.port} (${server.localOnly ? 'local' : 'network'})`);
  lines.push(`${t('sys.fact.allowedHosts')}: ${(server.allowedHosts || []).join(', ') || '-'}`);
  lines.push(`${t('sys.fact.apiAccess')}: ${server.passwordRequired ? t('sys.fact.apiLocked') : t('sys.fact.apiOpen')}`);
  lines.push(`${t('sys.fact.runFolder')}: ${t('sys.fact.runFolderOpen')}`);
  lines.push(`${t('sys.fact.events')}: ${t('sys.fact.eventsValue')}`);
  const warnings = systemWarnings(system);
  for (const warning of warnings) {
    const params = { name: warning.name || '', host: warning.host || '', count: warning.count ?? '' };
    lines.push(
      `- [${t(`sys.level.${warning.level}`)}] ${t(`sys.warn.${warning.code}`, params)}: ${t(`sys.warn.${warning.code}.desc`, params)}`
    );
  }
  lines.push('');
  lines.push(`[${t('sys.sec.status')}]`);
  lines.push(
    `${t('sys.status.cpu')}: ${Number.isFinite(cpu.usagePercent) ? `${cpu.usagePercent}%` : '-'} (${cpu.cores || 0} cores)`
  );
  lines.push(
    `${t('sys.status.memory')}: ${formatBytesCompact(memory.usedBytes)} / ${formatBytesCompact(memory.totalBytes)} (${memory.percent || 0}%)`
  );
  lines.push(`${t('sys.status.panelMemory')}: ${formatBytesCompact(processInfo.rssBytes)}`);
  lines.push(
    `${t('sys.status.projects')}: ${t('sys.status.projectsValue', {
      running: projects.running || 0,
      total: projects.total || 0,
      stopped: projects.stopped || 0
    })}`
  );
  lines.push(`${t('sys.status.websocket')}: ${state.wsConnected ? t('sys.status.wsConnected') : t('sys.status.wsDisconnected')}`);
  lines.push('');
  lines.push(`[${t('sys.sec.diagnostics')}]`);
  const events = Array.isArray(system.events) ? system.events : [];
  if (events.length === 0) lines.push(t('sys.diag.noEvents'));
  for (const event of events.slice(-15)) {
    lines.push(
      `${new Date(event.time || system.generatedAt || Date.now()).toISOString()} [${event.kind}] ${event.title || event.projectId}: ${event.message || ''}`
    );
  }
  const problems = [...state.projects.values()].filter(
    (project) => project.status === 'crashed' || (project.alert && project.alert.active)
  );
  for (const project of problems) {
    const message = project.lastError || (project.alert && project.alert.message) || '';
    lines.push(`${t('sys.diag.projectErrors')}: ${project.name || project.id} [${project.status}] ${message}`.trim());
  }
  return lines.join('\n');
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
  if (!state.system) renderSystemCenter();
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
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && state.systemOpen) {
      event.preventDefault();
      closeSystemCenter();
    }
  });
  state.systemInterval = setInterval(() => {
    if (state.shuttingDown || document.hidden) return;
    if (!state.wsConnected && !state.systemOpen) return;
    loadSystemInfo({ silent: true });
  }, 6000);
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
      runProjectAction(id, actionButton.dataset.action);
      return;
    }
    selectProject(id);
  });

  dom.projectList.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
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
  }
}

window.HostI18n.apply(document);
window.HostI18n.onChange(refreshLanguageUI);

Stickers.init();
bindEvents();
initSystemCenter();
positionStreamPill(true);
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => positionStreamPill(true));
}
startTicker();
loadInitialState();
