/**
 * ABDShared — Components/LcdDisplay/displayStateBus.js
 * Universal 7-state Display Arbitration Bus (P0..P4, anti-echo filter, P3 notice lock,
 * host forwarding, configurable auto-revert timer). Zero DOM. Strictly < 190 lines.
 */

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function midiNoteToName(midiNote = 60) {
  const n = Math.max(0, Math.min(127, Math.round(Number(midiNote) || 0)));
  return `${NOTE_NAMES[n % 12]}${Math.floor(n / 12) - 1}`;
}

export function formatDisplayLines(s = {}) {
  if (s.kind === 'param') return { top: s.section || 'SYNTH', mid: s.label, bot: s.valueText, line1: `${s.section ? `${s.section}: ` : ''}${s.label}`.trim(), line2: s.valueText, compact: `${s.label}: ${s.valueText}`, seg: s.numericValue !== null && s.numericValue !== undefined ? String(Math.round(s.numericValue)) : String(s.valueText).slice(0, 3) };
  if (s.kind === 'note') return { top: 'NOTE IN', mid: `${s.noteName} (MIDI ${s.midiNote})`, bot: `Vel ${s.velocityPct}%`, line1: `NOTE ${s.noteName}`, line2: `VEL ${s.velocityPct}%`, compact: `${s.noteName} (${s.velocityPct}%)`, seg: s.noteName };
  if (s.kind === 'clipboard') {
    const compact = s.detail ? `${s.action}: ${s.detail}` : s.action;
    return { top: 'MEMORY', mid: s.action, bot: s.detail, line1: s.action || 'NOTICE', line2: s.detail || '', compact, seg: 'MEM' };
  }
  if (s.kind === 'chord') {
    const list = s.notes?.length ? s.notes.join(' ') : 'EMPTY';
    return { top: s.learning ? 'CHORD LEARN' : 'CHORD MEM', mid: s.mode, bot: list, line1: s.mode || 'CHORD', line2: list, compact: `${s.mode}: ${list}`, seg: 'CHD' };
  }
  if (s.kind === 'midi_learn') return { top: 'MIDI LEARN', mid: s.targetLabel || 'SELECT CTRL', bot: s.status || 'WAIT CC...', line1: 'MIDI LEARN', line2: s.targetLabel || s.status || '', compact: `LEARN: ${s.targetLabel || s.status}`, seg: 'LRN' };
  if (s.kind === 'sysex') {
    const pct = s.progress !== null && s.progress !== undefined ? ` ${Math.round(Number(s.progress) * 100)}%` : '';
    const sub = `${s.detail}${pct}`.trim();
    return { top: 'SYSEX', mid: s.phase, bot: sub, line1: s.phase || 'SYSEX', line2: sub, compact: `${s.phase}: ${sub}`.trim(), seg: 'SYX' };
  }
  if (s.kind === 'menu') {
    const cur = s.menuState === 'edit' ? (s.editing?.label || 'EDIT') : (s.item?.label || 'MENU');
    const sub = s.menuState === 'edit' ? (s.editValue || '') : (s.breadcrumb?.join(' / ') || '');
    return { top: 'MENU', mid: cur, bot: sub, line1: (s.breadcrumb?.[s.breadcrumb.length - 1] || 'MENU'), line2: sub || `>${cur}`, compact: `${cur}${sub ? `: ${sub}` : ''}`, seg: 'MNU' };
  }
  const l1 = s.lines?.[0] ?? (s.dirty ? `${s.title} *` : s.title) ?? 'INITIAL PATCH';
  const l2 = s.lines?.[1] ?? (s.subtitle || s.bankLabel || '');
  const baseCompact = s.dirty ? `${s.title} *` : s.title;
  return { top: s.bankLabel || '', mid: s.title || 'INITIAL PATCH', bot: s.subtitle || '', line1: l1, line2: l2, compact: s.compare ? `[CMP] ${baseCompact}` : baseCompact, seg: '' };
}

export function createDisplayStateBus(options = {}) {
  let timeoutMs = options.timeoutMs === null ? null : (Number.isFinite(options.timeoutMs) ? options.timeoutMs : 2000);
  const enablePerformance = options.enablePerformance !== false;
  const onHostForward = typeof options.onHostForward === 'function' ? options.onHostForward : null;

  let idleState = {
    kind: 'idle', priority: 0,
    title: String(options.idleTitle || 'INITIAL PATCH'),
    subtitle: String(options.idleSubtitle || ''),
    bankLabel: String(options.bankLabel || ''),
    modeBadge: String(options.modeBadge || ''),
    dirty: Boolean(options.dirty), compare: Boolean(options.compare),
    lines: Array.isArray(options.idleLines) ? [...options.idleLines] : null,
  };
  let transient = null, noticeLock = null, sticky = null;
  let timerId = null, noticeTimerId = null;
  const listeners = new Set();
  const clearTimer = () => { if (timerId !== null) { clearTimeout(timerId); timerId = null; } };
  const clearNoticeTimer = () => { if (noticeTimerId !== null) { clearTimeout(noticeTimerId); noticeTimerId = null; } };
  const getState = () => sticky || noticeLock || transient || idleState;
  const notify = () => { const snap = { ...getState() }; for (const fn of listeners) fn(snap); return snap; };

  const scheduleRevert = (overrideMs) => {
    clearTimer();
    const ms = overrideMs !== undefined ? overrideMs : timeoutMs;
    if (ms === null || !Number.isFinite(ms) || ms <= 0) return;
    timerId = setTimeout(() => { timerId = null; transient = null; notify(); }, ms);
  };

  const pushTransient = (next, opts = {}) => {
    transient = next;
    scheduleRevert(opts.timeoutMs);
    return notify();
  };

  const flashNotice = (action, detail = '', opts = {}) => {
    clearNoticeTimer();
    clearTimer();
    transient = null;
    const ms = opts.timeoutMs !== undefined ? opts.timeoutMs : timeoutMs;
    noticeLock = { kind: 'clipboard', priority: 3, action: String(action || ''), detail: String(detail || '') };
    if (ms !== null && Number.isFinite(ms) && ms > 0) {
      noticeTimerId = setTimeout(() => { noticeTimerId = null; noticeLock = null; notify(); }, ms);
    }
    const snap = notify();
    onHostForward?.(snap);
    return snap;
  };

  return {
    getState,
    setIdle(title, meta = {}) {
      idleState = {
        kind: 'idle', priority: 0,
        title: title !== undefined ? String(title) : idleState.title,
        subtitle: meta.subtitle !== undefined ? String(meta.subtitle) : idleState.subtitle,
        bankLabel: meta.bankLabel !== undefined ? String(meta.bankLabel) : idleState.bankLabel,
        modeBadge: meta.modeBadge !== undefined ? String(meta.modeBadge) : idleState.modeBadge,
        dirty: meta.dirty !== undefined ? Boolean(meta.dirty) : idleState.dirty,
        compare: meta.compare !== undefined ? Boolean(meta.compare) : idleState.compare,
        lines: meta.lines !== undefined ? (Array.isArray(meta.lines) ? [...meta.lines] : null) : idleState.lines,
      };
      return notify();
    },
    setIdleLines(lines = []) {
      const clean = Array.isArray(lines) ? lines.map((l) => String(l ?? '')) : [];
      return this.setIdle(clean[0] ?? idleState.title, { subtitle: clean[1] ?? '', lines: clean });
    },
    showParam(section, label, valueText, opts = {}) {
      if (opts.origin === 'engine_echo' || opts.echo === true || noticeLock) return getState();
      const next = {
        kind: 'param', priority: 1,
        section: String(section || ''), label: String(label || ''),
        valueText: String(valueText ?? ''),
        numericValue: opts.numericValue !== undefined ? opts.numericValue : null,
      };
      const snap = pushTransient(next, opts);
      onHostForward?.(snap);
      return snap;
    },
    showNote(midiNote, velocity = 0.85, opts = {}) {
      if (!enablePerformance || noticeLock) return getState();
      const n = Math.max(0, Math.min(127, Math.round(Number(midiNote) || 0)));
      const velPct = Math.max(0, Math.min(100, Math.round((Number(velocity) > 1 ? Number(velocity) / 127 : Number(velocity)) * 100)));
      return pushTransient({ kind: 'note', priority: 2, midiNote: n, noteName: midiNoteToName(n), velocityPct: velPct }, opts);
    },
    flashNotice,
    showClipboard: flashNotice,
    showChord(mode = 'CHORD', notes = [], opts = {}) {
      const next = { kind: 'chord', priority: opts.learning ? 4 : 2, mode: String(mode || 'CHORD'), notes: Array.isArray(notes) ? [...notes] : [], learning: Boolean(opts.learning) };
      if (next.learning) { sticky = next; clearTimer(); return notify(); }
      if (sticky?.kind === 'chord') sticky = null;
      if (!enablePerformance || noticeLock) return getState();
      return pushTransient(next, opts);
    },
    setMidiLearn(active, targetLabel = '', status = '') {
      if (active) {
        sticky = { kind: 'midi_learn', priority: 4, active: true, targetLabel: String(targetLabel || ''), status: String(status || 'WAIT CC...') };
        clearTimer();
      } else if (sticky?.kind === 'midi_learn') {
        sticky = null;
      }
      return notify();
    },
    showSysEx(phase = 'SYSEX', detail = '', opts = {}) {
      const next = { kind: 'sysex', priority: opts.sticky ? 4 : 2, phase: String(phase || 'SYSEX'), detail: String(detail || ''), progress: opts.progress ?? null };
      if (opts.sticky) { sticky = next; clearTimer(); return notify(); }
      if (sticky?.kind === 'sysex') sticky = null;
      if (noticeLock) return getState();
      return pushTransient(next, opts);
    },
    syncMenuState(menuSnap, editValue = '') {
      if (!menuSnap || menuSnap.state === 'idle') {
        if (sticky?.kind === 'menu') { sticky = null; return notify(); }
        return getState();
      }
      sticky = {
        kind: 'menu', priority: 4, menuState: menuSnap.state,
        item: menuSnap.item || null, editing: menuSnap.editing || null,
        breadcrumb: Array.isArray(menuSnap.breadcrumb) ? [...menuSnap.breadcrumb] : [],
        editValue: String(editValue ?? ''),
      };
      clearTimer();
      return notify();
    },
    clearSticky(kind) {
      if (!sticky || (kind && sticky.kind !== kind)) return getState();
      sticky = null;
      return notify();
    },
    revertToIdle() {
      clearTimer();
      clearNoticeTimer();
      transient = null;
      noticeLock = null;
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
      clearNoticeTimer();
      listeners.clear();
      transient = null; noticeLock = null; sticky = null;
    },
  };
}
