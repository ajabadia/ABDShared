import { announce } from './keyboardAccessibility.js';
import { highlightKey, releaseKey } from './keyboardHighlights.js';

export function saveChord(ctx, slot, notes) {
  const { cfg, chords } = ctx;
  if (!cfg.enableChordMemory) return;
  const s = Math.max(0, Math.min(chords.length - 1, slot));
  if (notes && Array.isArray(notes)) {
    chords[s] = notes.slice().sort((a, b) => a - b);
  } else {
    chords[s] = Array.from(ctx.activeKeys.values()).map((n) => n.actualNote).sort((a, b) => a - b);
  }
  if (cfg.enableAccessibility) announce(ctx, `Chord ${s + 1} saved: ${chords[s].length} notes`);
}

export function playChord(ctx, slot) {
  const { cfg, chords } = ctx;
  if (!cfg.enableChordMemory) return;
  const s = Math.max(0, Math.min(chords.length - 1, slot));
  const notes = chords[s];
  if (!notes || notes.length === 0) return;
  for (const note of notes) {
    const vel = cfg.fixedVelocity;
    highlightKey(ctx, note, vel);
    ctx.onNoteOn(note, vel);
    if (ctx.onVelocityChange) ctx.onVelocityChange(note, vel);
  }
  if (cfg.enableAccessibility) announce(ctx, `Chord ${s + 1} played: ${notes.length} notes`);
}

export function releaseChord(ctx, slot) {
  const { cfg, chords } = ctx;
  if (!cfg.enableChordMemory) return;
  const s = Math.max(0, Math.min(chords.length - 1, slot));
  const notes = chords[s];
  if (!notes) return;
  for (const note of notes) { releaseKey(ctx, note); ctx.onNoteOff(note); }
  if (cfg.enableAccessibility) announce(ctx, `Chord ${s + 1} released`);
}

export function getChords(ctx) {
  return ctx.chords.map((chord) => chord ? [...chord] : null);
}

export function clearChord(ctx, slot) {
  const { cfg, chords } = ctx;
  if (!cfg.enableChordMemory) return;
  const s = Math.max(0, Math.min(chords.length - 1, slot));
  chords[s] = null;
}

export function clearAllChords(ctx) {
  const { cfg, chords } = ctx;
  if (!cfg.enableChordMemory) return;
  for (let i = 0; i < chords.length; i++) chords[i] = null;
}
