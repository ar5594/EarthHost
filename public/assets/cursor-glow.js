// Cursor glow: a soft light that follows the pointer above all panels.
// The main circle follows quickly, the halo trails behind it. Colors move
// along the brand gradient (#007342 -> #2BFFF8 -> #B0FCCE -> #007342) based
// on the pointer position, and the glow drifts on its own when the pointer
// stays idle. Everything runs in one requestAnimationFrame loop and only
// touch transform and background.

const GLOW_STOPS = [
  [0, 115, 66],    // #007342 forest green
  [43, 255, 248],  // #2BFFF8 cyan
  [176, 252, 206], // #B0FCCE mint
  [0, 115, 66]     // #007342
];

const IDLE_DELAY = 3500;
const MAIN_EASE = 0.45;
const HALO_EASE = 0.18;
const COLOR_EASE = 0.07;
const FRAME_MS = 16.67;
const MAX_DT = 50;
const MAIN_ALPHA = 0.38;
const HALO_ALPHA = 0.08;
// Light theme uses multiply at low alpha so a soft green circle stays visible.
const LIGHT_MAIN_ALPHA = 0.22;
const LIGHT_HALO_ALPHA = 0.06;

function sampleGradient(position) {
  const p = Math.min(Math.max(position, 0), 1);
  const scaled = p * (GLOW_STOPS.length - 1);
  const index = Math.min(Math.floor(scaled), GLOW_STOPS.length - 2);
  const f = scaled - index;
  const a = GLOW_STOPS[index];
  const b = GLOW_STOPS[index + 1];
  return [
    a[0] + (b[0] - a[0]) * f,
    a[1] + (b[1] - a[1]) * f,
    a[2] + (b[2] - a[2]) * f
  ];
}

function parseColor(value) {
  if (typeof value !== 'string') return null;
  const hex = value.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(hex)) {
    return hex.split('').map((c) => parseInt(c + c, 16));
  }
  if (/^[0-9a-f]{6}$/i.test(hex)) {
    return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  }
  return null;
}

function glowImage(color, alpha, fadeStop = 70) {
  const r = Math.round(color[0]);
  const g = Math.round(color[1]);
  const b = Math.round(color[2]);
  return `radial-gradient(circle, rgba(${r}, ${g}, ${b}, ${alpha}) 0%, rgba(${r}, ${g}, ${b}, 0) ${fadeStop}%)`;
}

export function initCursorGlow() {
  const root = document.getElementById('cursorGlow');
  const mainEl = document.getElementById('cursorGlowMain');
  const haloEl = document.getElementById('cursorGlowHalo');
  if (!root || !mainEl || !haloEl) return null;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let width = window.innerWidth || 1;
  let height = window.innerHeight || 1;

  // Pointer position, normalized to 0..1.
  let pointerX = 0.5;
  let pointerY = 0.5;
  let lastInput = performance.now();

  // Optional color override from elements that carry their own color.
  let overrideSource = null;
  let overrideColor = null;

  const startColor = sampleGradient(0.5);
  const main = { x: width * 0.5, y: height * 0.5, color: startColor.slice() };
  const halo = { x: width * 0.5, y: height * 0.5, color: startColor.slice() };

  function trackPointer(event) {
    width = window.innerWidth || 1;
    height = window.innerHeight || 1;
    pointerX = Math.min(Math.max(event.clientX / width, 0), 1);
    pointerY = Math.min(Math.max(event.clientY / height, 0), 1);
    lastInput = performance.now();
    root.classList.add('is-visible');
  }

  function hide() {
    root.classList.remove('is-visible');
  }

  function colorOverrideFor(target) {
    const el = target && typeof target.closest === 'function'
      ? target.closest('[data-glow-color]')
      : null;
    if (!el) return null;
    const color = parseColor(el.getAttribute('data-glow-color'));
    return color ? { el, color } : null;
  }

  function setOverride(target) {
    const next = colorOverrideFor(target);
    overrideSource = next ? next.el : null;
    overrideColor = next ? next.color : null;
  }

  function clearOverride(target) {
    if (!overrideSource) return;
    const next = colorOverrideFor(target);
    if (next && next.el === overrideSource) return;
    overrideSource = null;
    overrideColor = null;
  }

  window.addEventListener('pointermove', trackPointer, { passive: true });
  window.addEventListener('pointerdown', trackPointer, { passive: true });
  window.addEventListener('resize', () => {
    width = window.innerWidth || 1;
    height = window.innerHeight || 1;
  }, { passive: true });

  // Fade out when the pointer leaves the window, fade in when it returns.
  document.documentElement.addEventListener('mouseleave', hide);
  document.addEventListener('pointerleave', hide);
  window.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'touch') root.classList.add('is-visible');
  }, { passive: true });

  document.addEventListener('pointerover', (event) => setOverride(event.target), true);
  document.addEventListener('pointerout', (event) => clearOverride(event.relatedTarget), true);
  document.addEventListener('focusin', (event) => setOverride(event.target), true);
  document.addEventListener('focusout', (event) => clearOverride(event.relatedTarget), true);

  function easeColor(current, target, factor) {
    current[0] += (target[0] - current[0]) * factor;
    current[1] += (target[1] - current[1]) * factor;
    current[2] += (target[2] - current[2]) * factor;
  }

  let frameId = 0;
  let lastFrame = 0;
  function frame(now) {
    const dt = lastFrame ? Math.min(now - lastFrame, MAX_DT) : FRAME_MS;
    lastFrame = now;
    // Time-based smoothing: same feel at 60Hz and 144Hz.
    const mainK = 1 - Math.pow(1 - MAIN_EASE, dt / FRAME_MS);
    const haloK = 1 - Math.pow(1 - HALO_EASE, dt / FRAME_MS);
    const t = now / 1000;
    let nx = pointerX;
    let ny = pointerY;

    // Idle drift: the glow wanders slowly after a few seconds without input.
    if (!reducedMotion.matches && now - lastInput > IDLE_DELAY) {
      nx = 0.5 + Math.sin(t * 0.35) * 0.28;
      ny = 0.45 + Math.cos(t * 0.27) * 0.22;
    }

    const targetX = nx * width;
    const targetY = ny * height;

    main.x += (targetX - main.x) * mainK;
    main.y += (targetY - main.y) * mainK;
    halo.x += (targetX - halo.x) * haloK;
    halo.y += (targetY - halo.y) * haloK;

    // Main circle takes its color from the horizontal position,
    // halo takes its color from the vertical position (flipped).
    const mainTarget = overrideColor || sampleGradient(nx);
    const haloColor = overrideColor || sampleGradient(1 - ny);
    easeColor(main.color, mainTarget, COLOR_EASE);
    easeColor(halo.color, haloColor, COLOR_EASE);

    const light = document.documentElement.dataset.theme === 'light';
    mainEl.style.transform = `translate3d(${main.x.toFixed(2)}px, ${main.y.toFixed(2)}px, 0)`;
    haloEl.style.transform = `translate3d(${halo.x.toFixed(2)}px, ${halo.y.toFixed(2)}px, 0)`;
    mainEl.style.background = glowImage(main.color, light ? LIGHT_MAIN_ALPHA : MAIN_ALPHA, 65);
    haloEl.style.background = glowImage(halo.color, light ? LIGHT_HALO_ALPHA : HALO_ALPHA);

    frameId = window.requestAnimationFrame(frame);
  }

  function stop() {
    if (frameId) window.cancelAnimationFrame(frameId);
    frameId = 0;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stop();
    } else if (!frameId) {
      lastInput = performance.now();
      lastFrame = 0;
      frameId = window.requestAnimationFrame(frame);
    }
  });

  root.classList.add('is-visible');
  frameId = window.requestAnimationFrame(frame);
  return { stop };
}
