/**
 * ABDShared — Components/LcdDisplay/displayStateBus.js
 * Pure 7-state Display Bus (`idle`, `param`, `note`, `clipboard`, `chord`, `midi_learn`, `sysex`)
 * with sticky priority & configurable auto-revert timer. Zero DOM. Strictly < 150 lines.
 */

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function midiNoteToName(midiNote = 60) {
  const n = Math.max(0, Math.min(127, Math.round(Number(midiNote) || 0)));
  const octave = Math.floor(n / 12) - 1;
  return `${NOTE_NAMES[n % 12]}${octave}`;
}

export function createDisplayStateBus(options = {}) {
  let timeoutMs = options.timeoutMs === null ? null : (Number.isFinite(options.timeoutMs) ? options.timeoutMs : 2000);
  let idleState = {
    kind: 'idle',
    title: String(options.idleTitle || 'INITIAL PATCH'),
    subtitle: String(options.idleSubtitle || ''),
    bankLabel: String(options.bankLabel || ''),
    dirty: Boolean(options.dirty),
  };
  let transient = null;
  let sticky = null;
  let timerId = null;
  const listeners = new Set();

  const clearTimer = () => {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  };

  const getState = () => sticky || transient || idleState;

  const notify = () => {
    const snap = { ...getState() };
    for (const fn of listeners) fn(snap);
    return snap;
  };

  const scheduleRevert = (overrideMs) => {
    clearTimer();
    const ms = overrideMs !== undefined ? overrideMs : timeoutMs;
    if (ms === null || !Number.isFinite(ms) || ms <= 0) return;
    timerId = setTimeout(() => {
      timerId = null;
      transient = null;
      notify();
    }, ms);
  };

  const pushTransient = (next, opts = {}) => {
    transient = next;
    scheduleRevert(opts.timeoutMs);
    return notify();
  };

  return {
    getState,
    setIdle(title, meta = {}) {
      idleState = {
        kind: 'idle',
        title: title !== undefined ? String(title) : idleState.title,
        subtitle: meta.subtitle !== undefined ? String(meta.subtitle) : idleState.subtitle,
        bankLabel: meta.bankLabel !== undefined ? String(meta.bankLabel) : idleState.bankLabel,
        dirty: meta.dirty !== undefined ? Boolean(meta.dirty) : idleState.dirty,
      };
      return notify();
    },
    showParam(section, label, valueText, opts = {}) {
      return pushTransient({
        kind: 'param',
        section: String(section || ''),
        label: String(label || ''),
        valueText: String(valueText ?? ''),
      }, opts);
    },
    showNote(midiNote, velocity = 0.85, opts = {}) {
      const n = Math.max(0, Math.min(127, Math.round(Number(midiNote) || 0)));
      const velPct = Math.max(0, Math.min(100, Math.round((Number(velocity) > 1 ? Number(velocity) / 127 : Number(velocity)) * 100)));
      return pushTransient({ kind: 'note', midiNote: n, noteName: midiNoteToName(n), velocityPct: velPct }, opts);
    },
    showClipboard(action, detail = '', opts = {}) {
      return pushTransient({ kind: 'clipboard', action: String(action || ''), detail: String(detail || '') }, opts);
    },
    showChord(mode = 'CHORD', notes = [], opts = {}) {
      const next = { kind: 'chord', mode: String(mode || 'CHORD'), notes: Array.isArray(notes) ? [...notes] : [], learning: Boolean(opts.learning) };
      if (next.learning) { sticky = next; clearTimer(); return notify(); }
      if (sticky?.kind === 'chord') sticky = null;
      return pushTransient(next, opts);
    },
    setMidiLearn(active, targetLabel = '', status = '') {
      if (active) {
        sticky = { kind: 'midi_learn', active: true, targetLabel: String(targetLabel || ''), status: String(status || 'WAIT CC...') };
        clearTimer();
      } else if (sticky?.kind === 'midi_learn') {
        sticky = null;
      }
      return notify();
    },
    showSysEx(phase = 'SYSEX', detail = '', opts = {}) {
      const next = { kind: 'sysex', phase: String(phase || 'SYSEX'), detail: String(detail || ''), progress: opts.progress ?? null };
      if (opts.sticky) { sticky = next; clearTimer(); return notify(); }
      if (sticky?.kind === 'sysex') sticky = null;
      return pushTransient(next, opts);
    },
    clearSticky(kind) {
      if (!sticky || (kind && sticky.kind !== kind)) return getState();
      sticky = null;
      return notify();
    },
    revertToIdle() {
      clearTimer();
      transient = null;
      return notify();
    },
    setTimeoutMs(msOrNull) {
      timeoutMs = msOrNull === null ? null : (Number.isFinite(msOrNull) ? msOrNull : 2000);
    },
    subscribe(fn) {
      if (typeof fn !== 'function') return () => {};
      listeners.add(fn);
      fn({ ...getState() });
      return () => listeners.delete(fn);
    },
    destroy() {
      clearTimer();
      listeners.clear();
      transient = null;
      sticky = null;
    },
  };
}
