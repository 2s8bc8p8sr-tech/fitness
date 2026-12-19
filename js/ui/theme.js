// Theme colors and appearance settings (spec §4.1–§4.3, §17 appearance).

import { LIGHT_COLORS } from '../core/state.js';
import { readable, onColor } from '../core/color.js';
import { dur } from './motion.js';

export const PRESETS = Object.freeze({
  'light': LIGHT_COLORS,
  'dark': {
    bg: '#1E1E1E', panel: '#252525', details: '#BDBDBD', text: '#EDEDED',
    disabled: '#6B6B6B', destructive: '#FF6B6B', primary: '#4CAF50', outside: '#161616',
  },
  'light & blue': {
    bg: '#FFFFFF', panel: '#FFFFFF', details: '#1F5FBF', text: '#0B1A33',
    disabled: '#9AA6B8', destructive: '#D32F2F', primary: '#1F5FBF', outside: '#EEF3FB',
  },
  'dark & orange': {
    bg: '#1C1C1C', panel: '#242424', details: '#F08A24', text: '#EDEDED',
    disabled: '#6B6B6B', destructive: '#FF6B6B', primary: '#F08A24', outside: '#151515',
  },
});

export const TEXT_CONTRAST = 5.3;

export const THEMES = ['follow system', 'light', 'dark', 'light & blue', 'dark & orange', 'custom'];

/** [key, label] in settings order. */
export const COLOR_KEYS = [
  ['bg', 'background'],
  ['panel', 'panel background'],
  ['details', 'details'],
  ['text', 'text'],
  ['disabled', 'disabled text'],
  ['destructive', 'destructive'],
  ['primary', 'primary'],
  ['outside', 'outside'],
];

const darkQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

export function systemDark() {
  return darkQuery?.matches ?? false;
}

export function onSystemThemeChange(fn) {
  darkQuery?.addEventListener('change', fn);
}

/** The colors in effect for these settings. */
export function resolveColors(settings, dark = systemDark()) {
  const theme = settings.theme;
  if (theme === 'follow system') return { ...PRESETS[dark ? 'dark' : 'light'] };
  if (theme === 'custom') return { ...LIGHT_COLORS, ...settings.colors };
  return { ...(PRESETS[theme] ?? LIGHT_COLORS) };
}

export function isHex(value) {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
}

function rgba(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function isDarkColor(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128;
}

let lastKey = null;
let fadeTimer = null;

/** Write all appearance settings onto :root. Crossfades when the colors change. */
export function apply(settings) {
  const c = resolveColors(settings);
  const root = document.documentElement;
  const s = root.style;
  const shadows = settings.shadows !== false;

  const key = JSON.stringify(c);
  if (lastKey !== null && key !== lastKey && dur('theme') > 0) {
    root.classList.add('theme-fading');
    clearTimeout(fadeTimer);
    fadeTimer = setTimeout(() => root.classList.remove('theme-fading'), dur('theme') + 50);
  }
  lastKey = key;

  s.setProperty('--c-bg', c.bg);
  s.setProperty('--c-panel', c.panel);
  s.setProperty('--c-details', c.details);
  s.setProperty('--c-text', c.text);
  s.setProperty('--c-disabled', c.disabled);
  s.setProperty('--c-destructive', c.destructive);
  s.setProperty('--c-primary', c.primary);
  s.setProperty('--c-outside', c.outside);
  // Small text needs more contrast than the fills have (js/core/color.js). The
  // target is above 4.5 because the day-progress color tints the cards a bit.
  s.setProperty('--c-secondary', readable(c.disabled, c.text, c.panel, TEXT_CONTRAST));
  s.setProperty('--c-primary-text', readable(c.primary, c.text, c.panel, TEXT_CONTRAST));
  s.setProperty('--c-destructive-text', readable(c.destructive, c.text, c.panel, TEXT_CONTRAST));
  s.setProperty('--c-on-primary', onColor(c.primary));
  s.setProperty('--c-on-destructive', onColor(c.destructive));
  s.setProperty('--c-press', rgba(c.details, 0.12));
  s.setProperty('--c-press-destructive', rgba(c.destructive, 0.12));
  s.setProperty('--c-selection', rgba(c.details, 0.25));
  s.setProperty('--c-strip', rgba(c.details, 0.06));

  s.setProperty('--shadow-panel', shadows ? '0 2px 8px 0 rgba(0, 0, 0, 0.22)' : 'none');
  s.setProperty('--shadow-lifted', shadows ? '0 8px 22px 0 rgba(0, 0, 0, 0.33)' : 'none');
  s.setProperty('--glow-primary', shadows ? `0 0 10px 0 ${rgba(c.primary, 0.45)}` : 'none');
  s.setProperty('--glow-destructive', shadows ? `0 0 10px 0 ${rgba(c.destructive, 0.45)}` : 'none');
  s.setProperty('--glow-details', shadows ? `0 0 10px 0 ${rgba(c.details, 0.45)}` : 'none');

  const radius = Math.min(16, Math.max(0, Number(settings.radius) || 0));
  s.setProperty('--r', `${radius}px`);
  const scale = Math.min(200, Math.max(75, Number(settings.uiScale) || 100)) / 100;
  s.setProperty('--u', `${scale}px`);
  root.classList.toggle('large-ui', scale >= 1.3);

  // Status bar, theme-color and native controls follow the background (§4.2).
  const scheme = isDarkColor(c.bg) ? 'dark' : 'light';
  s.colorScheme = scheme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', c.bg);
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', scheme);
}
