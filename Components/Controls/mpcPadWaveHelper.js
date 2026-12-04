/**
 * ABDShared — Controls/mpcPadWaveHelper.js
 * SVG PCM waveform badge generator & multi-bank pad slicing (A/B/C/D, 64 pads).
 * Strictly < 200 lines.
 */

export function hasAnyPadWavePeaks(wavePeaks) {
  if (!wavePeaks) return false;
  if (Array.isArray(wavePeaks.fallback) && wavePeaks.fallback.length > 0) return true;
  const byNote = wavePeaks.byNote;
  if (!byNote || typeof byNote !== 'object') return false;
  return Object.values(byNote).some((arr) => Array.isArray(arr) && arr.length > 0);
}

export function resolvePadWavePeaks(wavePeaks, midiNote, mode) {
  if (!wavePeaks) return null;
  const notePeaks = wavePeaks.byNote?.[midiNote];
  if (Array.isArray(notePeaks) && notePeaks.length > 0) return notePeaks;
  if (mode !== 'drum' && Array.isArray(wavePeaks.fallback) && wavePeaks.fallback.length > 0) {
    return wavePeaks.fallback;
  }
  return null;
}

export function buildPadWaveSvg(peaks) {
  if (!Array.isArray(peaks) || peaks.length === 0) return '';
  const n = peaks.length;
  const stepX = 100 / n;
  const barW = Math.max(1.8, stepX * 0.72).toFixed(2);
  let rects = '';
  for (let i = 0; i < n; i++) {
    const val = Math.max(4, Math.min(100, Number(peaks[i]) || 0));
    const h = ((val / 100) * 28).toFixed(2);
    const y = (16 - Number(h) * 0.5).toFixed(2);
    const x = (i * stepX + (stepX - Number(barW)) * 0.5).toFixed(2);
    rects += `<rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="0.6"/>`;
  }
  return `<svg class="abd-mpc-pad__wave" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true">${rects}</svg>`;
}

export function countPadBanks(drumKitLength) {
  const len = Number(drumKitLength) || 0;
  return len > 16 ? Math.min(4, Math.ceil(len / 16)) : 1;
}

export function sliceDrumKitForBank(drumKit, bankIdx) {
  const bank = Math.max(0, Math.min(3, Number(bankIdx) || 0));
  const offset = bank * 16;
  const out = [];
  for (let i = 0; i < 16; i++) {
    const src = drumKit?.[offset + i];
    out.push(src || { note: Math.min(127, 36 + offset + i), name: `Pad ${offset + i + 1}` });
  }
  return out;
}

export function renderMpcMatrixHtml(scaleDegrees, noteNames, baseOctave) {
  const scaleOpts = Object.keys(scaleDegrees).map((s) => `<option value="${s}">${s}</option>`).join('');
  const rootOpts = noteNames.map((n, i) => `<option value="${i}">${n}</option>`).join('');
  const bankBtns = ['A', 'B', 'C', 'D'].map((l, i) => `<button type="button" class="abd-mpc-btn" data-pad-bank="${i}">${l}</button>`).join('');
  return `
    <div class="abd-mpc-toolbar">
      <div class="abd-mpc-toolbar__group">
        <button type="button" class="abd-mpc-btn" data-mode="drum">DRUM</button>
        <button type="button" class="abd-mpc-btn" data-mode="chromatic">CHROM</button>
        <button type="button" class="abd-mpc-btn" data-mode="chords">CHORDS</button>
        <button type="button" class="abd-mpc-btn" data-mode="16_levels">16 LVL</button>
        <button type="button" class="abd-mpc-btn" id="mpc-lvl16-type" title="Cycle 16-Levels VEL/TUNE/CUT/DEC/ATT">VEL</button>
      </div>
      <div class="abd-mpc-toolbar__group" id="mpc-bank-group">${bankBtns}</div>
      <div class="abd-mpc-toolbar__group" id="mpc-chrom-controls">
        <select class="abd-mpc-select" id="mpc-root-sel">${rootOpts}</select>
        <select class="abd-mpc-select" id="mpc-scale-sel">${scaleOpts}</select>
        <button type="button" class="abd-mpc-btn" id="mpc-inkey-btn">IN-KEY</button>
      </div>
      <div class="abd-mpc-toolbar__group">
        <button type="button" class="abd-mpc-btn" id="mpc-wave-btn" title="Toggle PCM waveform preview">WAVE</button>
        <button type="button" class="abd-mpc-btn" id="mpc-oct-down">-OCT</button>
        <span class="abd-mpc-pad__num" id="mpc-oct-val">OCT ${baseOctave}</span>
        <button type="button" class="abd-mpc-btn" id="mpc-oct-up">+OCT</button>
        <button type="button" class="abd-mpc-btn is-active" id="mpc-full-btn">FULL VEL</button>
      </div>
    </div>
    <div class="abd-mpc-grid" role="region" aria-label="MPC Pad Grid"></div>
  `;
}
