import { MIDI_SOURCE_TYPES } from './midiLearnStore.js';
import { createMidiLearnDrawerContent } from './midiLearnDrawer.js';

export const DEFAULT_CONTROLLER_PROFILE = 'Generic';

export function midiLearnProfileSlug(profileName) {
  return String(profileName || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function midiLearnStorageKey(prefix, profileName) {
  const slug = midiLearnProfileSlug(profileName) || midiLearnProfileSlug(DEFAULT_CONTROLLER_PROFILE);
  return `${prefix}${slug}`;
}

export function midiMessageToLearnInput(data) {
  if (!data || data.length < 2) return null;
  const status = data[0] & 0xf0;
  const channel = (data[0] & 0x0f) + 1;
  if (status === 0xb0) {
    const number = data[1] & 0x7f;
    const rawValue = (data[2] ?? 0) & 0x7f;
    if (number === 6 || number === 38 || number === 98 || number === 99 || number === 100 || number === 101) return null;
    return { sourceType: MIDI_SOURCE_TYPES.CC, channel, number, rawValue };
  }
  if (status === 0xd0) return { sourceType: MIDI_SOURCE_TYPES.AFTERTOUCH, channel, number: 0, rawValue: data[1] & 0x7f };
  if (status === 0xe0 && data.length >= 3) {
    const raw14 = (((data[2] & 0x7f) << 7) | (data[1] & 0x7f)) - 8192;
    const norm = Math.min(1, Math.max(0, (raw14 / 8192 + 1) / 2));
    return { sourceType: MIDI_SOURCE_TYPES.PITCH_BEND, channel, number: 0, rawValue: Math.round(norm * 127), normalizedValue: norm };
  }
  return null;
}

export function paramValueFromNorm(spec, norm, { round = false } = {}) {
  if (!spec) return 0;
  const lo = Number(spec.min ?? 0);
  const hi = Number(spec.max ?? 127);
  const n = Math.min(1, Math.max(0, Number(norm) || 0));
  const raw = lo + n * (hi - lo);
  const discrete = Boolean(round || spec.isDiscrete || spec.type === 'integer' || spec.type === 'choice' || spec.type === 'boolean');
  return Math.max(lo, Math.min(hi, discrete ? Math.round(raw) : raw));
}

export function onContextMenuCapture(e) {
  const target = e.target;
  if (!target || typeof HTMLElement === 'undefined' || target instanceof HTMLElement) return;
  const node = target.closest?.('[data-param-index], [data-param-x], [data-midi-learn-index]');
  if (!node || !(node instanceof HTMLElement)) return;
  e.preventDefault();
  e.stopPropagation();
  node.dispatchEvent(new MouseEvent('contextmenu', {
    bubbles: true, cancelable: true, button: 2, clientX: e.clientX, clientY: e.clientY,
  }));
}

function profileBarTexts(locale) {
  return locale === 'es'
    ? { label: 'Perfil de controlador', apply: 'Aplicar', hint: 'Mapa guardado por perfil' }
    : { label: 'Controller profile', apply: 'Apply', hint: 'Map saved per profile' };
}

export function createStandaloneMidiLearnDrawer(doc, {
  store, parameters, synthName, getLocale, getProfile, onProfileChange,
}) {
  let overlay = null;
  let drawerEl = null;
  const isOpen = () => Boolean(overlay && overlay.style.display !== 'none');

  function closeDrawer() {
    if (!doc || !overlay) return;
    drawerEl?._destroyMidiLearnDrawer?.();
    overlay.innerHTML = '';
    overlay.style.display = 'none';
    drawerEl = null;
    doc.removeEventListener('keydown', onKeyDown, true);
  }

  function onKeyDown(e) {
    if (e.key === 'Escape' && isOpen()) { e.preventDefault(); closeDrawer(); }
  }

  function buildProfileBar() {
    const txt = profileBarTexts(getLocale?.() || 'es');
    const bar = doc.createElement('div');
    bar.className = 'abd-midi-profile-bar';
    bar.style.cssText = 'display:flex;align-items:center;gap:8px;padding:0 4px 10px;flex-wrap:wrap;';
    const label = doc.createElement('label');
    label.className = 'hud-label';
    label.textContent = `${txt.label}:`;
    const input = doc.createElement('input');
    input.type = 'text';
    input.className = 'abd-select__field';
    input.setAttribute('data-ml-profile-input', '');
    input.setAttribute('aria-label', txt.label);
    input.value = getProfile?.() || '';
    input.style.cssText = 'min-width:180px;';
    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-xs btn-outline';
    btn.setAttribute('data-ml-profile-apply', '');
    btn.textContent = txt.apply;
    const hint = doc.createElement('span');
    hint.className = 'hud-label';
    hint.style.opacity = '0.75';
    hint.textContent = txt.hint;
    const apply = () => {
      const name = input.value.trim();
      if (!name) return;
      onProfileChange?.(name);
      input.value = getProfile?.() || name;
    };
    btn.addEventListener('click', apply);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); apply(); } });
    bar.append(label, input, btn, hint);
    return bar;
  }

  function openDrawer(focusParamIndex = -1) {
    if (!doc?.body) return;
    if (!overlay) {
      overlay = doc.createElement('div');
      overlay.className = 'abd-midi-drawer-overlay';
      overlay.style.cssText = [
        'position:fixed', 'inset:0', 'z-index:9000', 'display:none', 'padding:24px',
        'background:var(--color-overlay, var(--abd-overlay-bg, transparent))', 'align-items:center', 'justify-content:center',
      ].join(';');
      doc.body.appendChild(overlay);
    }
    overlay.innerHTML = '';
    const panel = doc.createElement('div');
    panel.className = 'synth-panel-card abd-midi-drawer__panel';
    panel.style.cssText = [
      'display:flex', 'flex-direction:column', 'width:min(1180px, 100%)', 'height:100%',
      'padding:12px', 'overflow:hidden', 'background:var(--color-bg-panel, var(--color-bg, transparent))',
      'border:1px solid var(--color-border, transparent)', 'border-radius:10px',
    ].join(';');
    panel.appendChild(buildProfileBar());
    drawerEl = createMidiLearnDrawerContent({
      store, parameters, focusParamIndex, synthName, locale: getLocale?.() || 'es', onClose: closeDrawer,
    });
    panel.appendChild(drawerEl);
    overlay.appendChild(panel);
    overlay.style.display = 'flex';
    doc.addEventListener('keydown', onKeyDown, true);
  }

  return {
    openDrawer, closeDrawer,
    toggleDrawer: () => (isOpen() ? closeDrawer() : openDrawer()),
    isOpen,
    destroy: () => { closeDrawer(); overlay?.remove?.(); overlay = null; },
  };
}
