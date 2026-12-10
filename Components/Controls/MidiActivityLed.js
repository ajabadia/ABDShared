/**
 * @file MidiActivityLed.js
 * @brief Indicador accesible de actividad MIDI con auto-apagado tras cada pulso.
 */

/**
 * Crea un LED de actividad MIDI en `container` usando únicamente tokens CSS.
 */
export function createMidiActivityLed(container, options = {}) {
  const doc = options.doc || (typeof document !== 'undefined' ? document : null);
  if (!doc) {
    throw new Error('createMidiActivityLed requires a Document context');
  }

  const labelText = String(options.label ?? 'MIDI');
  const holdMs = Math.max(20, Number(options.holdMs ?? 90));
  const ariaLabel = String(options.ariaLabel ?? 'MIDI activity');

  const root = doc.createElement('span');
  root.className = 'abd-midi-activity-led';
  root.setAttribute('role', 'status');
  root.setAttribute('aria-label', ariaLabel);
  root.setAttribute('data-active', 'false');
  root.setAttribute('data-kind', '');

  const dot = doc.createElement('span');
  dot.className = 'abd-midi-activity-led__dot';
  dot.setAttribute('aria-hidden', 'true');

  const text = doc.createElement('span');
  text.className = 'abd-midi-activity-led__label';
  text.textContent = labelText;

  root.appendChild(dot);
  root.appendChild(text);
  container?.appendChild?.(root);

  let active = false;
  let timerId = null;

  const setActive = (next, kind = '') => {
    active = Boolean(next);
    root.setAttribute('data-active', active ? 'true' : 'false');
    root.setAttribute('data-kind', active ? String(kind || '') : '');
    if (root.classList) {
      root.classList.toggle('is-active', active);
    }
  };

  const pulse = (meta = {}) => {
    const kind = String(meta.kind ?? 'note');
    if (meta.channel !== undefined) {
      root.setAttribute('data-channel', String(meta.channel));
    }
    setActive(true, kind);
    if (timerId !== null) clearTimeout(timerId);
    timerId = setTimeout(() => {
      timerId = null;
      setActive(false, '');
    }, holdMs);
  };

  return {
    element: root,
    pulse,
    setActive,
    isActive: () => active,
    destroy() {
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
      setActive(false, '');
      root.remove?.();
    },
  };
}
