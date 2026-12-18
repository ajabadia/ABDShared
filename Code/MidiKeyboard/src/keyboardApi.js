import { announce } from './keyboardAccessibility.js';
import { clearTimers, stopPanicFlash, sweep } from './keyboardCore.js';
import { panic } from './keyboardPanic.js';
import { highlightKey, releaseKey } from './keyboardHighlights.js';
import { updateOctaveLEDs } from './keyboardOctave.js';
import { setPitchBend, setModWheel, notesOffVisual } from './keyboardWheels.js';
import { setSustain, toggleSustain, setSostenuto, toggleSostenuto, setSoftPedal, toggleSoftPedal } from './keyboardPedals.js';
import { setHold, toggleHold, latchNote, unlatchNote, getLatchedNotes } from './keyboardHold.js';
import { setRetrig, toggleRetrig, setRetrigInterval, setQwertyLabels, toggleQwertyLabels, stopRetrigLoop } from './keyboardRetrig.js';
import { setScaleFilter, disableScaleFilter, setScaleSnapMode, applyScaleVisuals, applyPlayableNotesVisuals, setPlayableNotes } from './keyboardScale.js';
import { setCollapsed, toggleCollapse } from './keyboardCollapse.js';
import { renderKeybed } from './keyboardLayout.js';
import { saveChord, playChord, releaseChord, getChords, clearChord, clearAllChords } from './keyboardChords.js';
import { setZones, setActiveZone, getZones, getActiveZone } from './keyboardZones.js';

export function createKeyboardApi(ctx) {
  const { cfg, container, state: st } = ctx;
  return {
    panic: () => panic(ctx),
    sweep: (direction, speedMs) => sweep(ctx, direction, speedMs),
    getOctave: () => st.octaveShift / 12,
    setOctave: (oct) => {
      st.octaveShift = Math.max(-cfg.maxOctaveShift * 12, Math.min(cfg.maxOctaveShift * 12, oct * 12));
      updateOctaveLEDs(ctx);
      applyPlayableNotesVisuals(ctx);
      applyScaleVisuals(ctx);
      if (cfg.enableAccessibility) announce(ctx, `Octave shift ${oct > 0 ? '+' : ''}${oct}`);
      if (ctx.onOctaveChange) ctx.onOctaveChange(oct);
    },
    releaseNote: (midiNote) => { releaseKey(ctx, midiNote); ctx.onNoteOff(midiNote); },
    highlightNote: (midiNote, velocity) => { highlightKey(ctx, midiNote, velocity); },
    // Host-driven feedback API (v0.2)
    setPitchBend: (v) => setPitchBend(ctx, v),
    setModWheel: (v) => setModWheel(ctx, v),
    notesOffVisual: (notes) => notesOffVisual(ctx, notes),
    setSustain: (on) => setSustain(ctx, on),
    getSustain: () => st.sustainOn,
    toggleSustain: () => toggleSustain(ctx),
    // Hold / Latch API (UX2.4)
    setHold: (on) => setHold(ctx, on),
    getHold: () => st.holdOn,
    toggleHold: () => toggleHold(ctx),
    latchNote: (note, velocity) => latchNote(ctx, note, velocity),
    unlatchNote: (note) => unlatchNote(ctx, note),
    getLatchedNotes: () => getLatchedNotes(ctx),
    // Retrig / Auto-Repeat API (UX2.4)
    setRetrig: (on) => setRetrig(ctx, on),
    getRetrig: () => st.retrigOn,
    toggleRetrig: () => toggleRetrig(ctx),
    setRetrigInterval: (ms) => setRetrigInterval(ctx, ms),
    getRetrigInterval: () => st.retrigIntervalMs,
    // QWERTY Labels API (UX2.4)
    setQwertyLabels: (show) => setQwertyLabels(ctx, show),
    getQwertyLabels: () => st.showQwertyLabels,
    toggleQwertyLabels: () => toggleQwertyLabels(ctx),
    // Sostenuto API (CC#66)
    setSostenuto: (on) => setSostenuto(ctx, on),
    getSostenuto: () => st.sostenutoOn,
    toggleSostenuto: () => toggleSostenuto(ctx),
    // Soft Pedal API (CC#67)
    setSoftPedal: (on) => setSoftPedal(ctx, on),
    getSoftPedal: () => st.softPedalOn,
    toggleSoftPedal: () => toggleSoftPedal(ctx),
    // Scale Filter API
    setScaleFilter: (type, root) => setScaleFilter(ctx, type, root),
    getScaleFilter: () => st.scaleEnabled ? { type: st.scaleType, root: st.scaleRoot, snapMode: st.scaleSnapMode } : null,
    setScaleSnapMode: (mode) => setScaleSnapMode(ctx, mode),
    disableScaleFilter: () => disableScaleFilter(ctx),
    // Collapse API
    collapse: () => setCollapsed(ctx, true),
    expand: () => setCollapsed(ctx, false),
    toggleCollapse: () => toggleCollapse(ctx),
    isCollapsed: () => st.collapsed,
    // Chord Memory API
    saveChord: (slot, notes) => saveChord(ctx, slot, notes),
    playChord: (slot) => playChord(ctx, slot),
    releaseChord: (slot) => releaseChord(ctx, slot),
    getChords: () => getChords(ctx),
    clearChord: (slot) => clearChord(ctx, slot),
    clearAllChords: () => clearAllChords(ctx),
    // Aftertouch API
    setAftertouch: (note, pressure) => {
      const p = Math.max(0, Math.min(1, pressure));
      if (note === -1 || note === null) {
        if (p === st.channelAftertouch) return;
        st.channelAftertouch = p;
        if (ctx.onAftertouch) ctx.onAftertouch(-1, p);
      } else {
        if (ctx.onAftertouch) ctx.onAftertouch(note, p);
      }
    },
    releaseAftertouch: (note) => {
      if (note === -1 || note === null) { st.channelAftertouch = 0; if (ctx.onAftertouch) ctx.onAftertouch(-1, 0); }
      else { if (ctx.onAftertouch) ctx.onAftertouch(note, 0); }
    },
    getAftertouch: () => st.channelAftertouch,
    // Visual / config API
    setLedColor: (color) => { cfg.ledColor = color; },
    setOctaveCount: (numOctaves, startNote) => {
      cfg.numOctaves = numOctaves;
      if (startNote !== undefined) cfg.startNote = startNote;
      renderKeybed(ctx);
      applyScaleVisuals(ctx);
      applyPlayableNotesVisuals(ctx);
    },
    // Playable notes API (disable/dim unassigned MIDI notes)
    setPlayableNotes: (notes) => setPlayableNotes(ctx, notes),
    getPlayableNotes: () => (st.playableNotes ? Array.from(st.playableNotes).sort((a, b) => a - b) : null),
    clearPlayableNotes: () => setPlayableNotes(ctx, null),
    // Multizone mapping API
    setZones: (zones, activeIndex) => setZones(ctx, zones, activeIndex),
    setActiveZone: (indexOrId) => setActiveZone(ctx, indexOrId),
    getZones: () => getZones(ctx),
    getActiveZone: () => getActiveZone(ctx),
    getActiveNotes: () => Array.from(ctx.activeKeys.values()).map((n) => n.actualNote),
    // Live Transpose API (MC-303 Hold/Latch + Reset)
    setTranspose: (transpose, emit = false) => ctx.liveTranspose.setTranspose(transpose, emit),
    getTranspose: () => ctx.liveTranspose.getTranspose(),
    toggleTransposeArm: () => ctx.liveTranspose.toggleArmed(),
    isTransposeArmed: () => ctx.liveTranspose.isArmed(),
    interceptTransposeNoteOn: (midiNote) => ctx.liveTranspose.interceptNoteOn(midiNote),
    destroy: () => {
      st.destroyed = true;
      stopPanicFlash(ctx);
      clearTimers(ctx);
      ctx.liveTranspose.destroy();
      stopRetrigLoop(ctx);
      if (st.pressureRafId) { cancelAnimationFrame(st.pressureRafId); st.pressureRafId = null; }
      if (st.resizeObserver) { st.resizeObserver.disconnect(); st.resizeObserver = null; }
      if (cfg.enableQwerty) {
        window.removeEventListener('keydown', ctx.handlers.keydown);
        window.removeEventListener('keyup', ctx.handlers.keyup);
      }
      window.removeEventListener('pointerup', ctx.handlers.pointerUp);
      window.removeEventListener('pointercancel', ctx.handlers.pointerUp);
      if (cfg.enableAccessibility && ctx.handlers.a11yKeyNav) container.removeEventListener('keydown', ctx.handlers.a11yKeyNav);
      for (const wheel of st.wheels) wheel.destroy();
      container.innerHTML = '';
      ctx.activeKeys.clear();
      ctx.latchedNotes.clear();
      ctx.qwertyActive.clear();
    }
  };
}
