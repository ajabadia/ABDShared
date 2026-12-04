/**
 * ABDShared — PianoRoll/pianoRollWaveHelper.js
 * Lightweight PCM peak envelope renderer inside Piano Roll note bars.
 * Strictly < 200 lines.
 */

export function hasAnyWavePeaks(wavePeaks) {
  if (!wavePeaks) return false;
  if (Array.isArray(wavePeaks.fallback) && wavePeaks.fallback.length > 0) return true;
  const byNote = wavePeaks.byNote;
  if (!byNote || typeof byNote !== 'object') return false;
  return Object.values(byNote).some((arr) => Array.isArray(arr) && arr.length > 0);
}

export function resolveNoteWavePeaks(wavePeaks, midiNote, mode) {
  if (!wavePeaks) return null;
  const notePeaks = wavePeaks.byNote?.[midiNote];
  if (Array.isArray(notePeaks) && notePeaks.length > 0) return notePeaks;
  if (mode === 'chromatic' && Array.isArray(wavePeaks.fallback) && wavePeaks.fallback.length > 0) {
    return wavePeaks.fallback;
  }
  return null;
}

export function drawNoteWaveform(ctx, x, y, w, h, peaks, color) {
  if (!ctx || !Array.isArray(peaks) || peaks.length === 0 || w < 12 || h < 6) return;
  const innerX = x + 1.5;
  const innerY = y + 1;
  const innerW = Math.max(1, w - 3);
  const innerH = Math.max(2, h - 2);
  const midY = innerY + innerH * 0.5;
  const count = peaks.length;
  const stepX = innerW / count;
  const barW = Math.max(1, stepX * 0.72);
  ctx.save();
  ctx.beginPath();
  ctx.rect(innerX, innerY, innerW, innerH);
  ctx.clip();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.34;
  for (let i = 0; i < count; i++) {
    const norm = Math.max(0.06, Math.min(1, (Number(peaks[i]) || 0) / 100));
    const bh = Math.max(1.5, norm * innerH * 0.9);
    const bx = innerX + i * stepX + (stepX - barW) * 0.5;
    ctx.fillRect(bx, midY - bh * 0.5, barW, bh);
  }
  ctx.restore();
}
