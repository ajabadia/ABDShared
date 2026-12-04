import { describe, expect, it, vi } from 'vitest';
import { hasAnyWavePeaks, resolveNoteWavePeaks, drawNoteWaveform } from './pianoRollWaveHelper.js';
import { PianoRollModal } from './pianoRollModal.js';

describe('PianoRoll PCM waveform helpers & modal toggle', () => {
  it('resolves per-note peaks in drum mode and fallback peaks in chromatic mode', () => {
    const wp = { byNote: { 36: [10, 80, 40] }, fallback: [25, 50, 75] };
    expect(hasAnyWavePeaks(wp)).toBe(true);
    expect(resolveNoteWavePeaks(wp, 36, 'drum')).toEqual([10, 80, 40]);
    expect(resolveNoteWavePeaks(wp, 38, 'drum')).toBeNull();
    expect(resolveNoteWavePeaks(wp, 60, 'chromatic')).toEqual([25, 50, 75]);
    expect(hasAnyWavePeaks({ byNote: {}, fallback: null })).toBe(false);
  });

  it('draws waveform bars onto canvas context when note box is wide enough', () => {
    const fillRect = vi.fn();
    const ctx = { save: vi.fn(), restore: vi.fn(), beginPath: vi.fn(), rect: vi.fn(), clip: vi.fn(), fillRect, fillStyle: '', globalAlpha: 1 };
    drawNoteWaveform(ctx, 10, 2, 40, 14, [20, 90, 50], '#fff');
    expect(ctx.save).toHaveBeenCalledTimes(1);
    expect(ctx.clip).toHaveBeenCalledTimes(1);
    expect(fillRect).toHaveBeenCalledTimes(3);
    expect(ctx.restore).toHaveBeenCalledTimes(1);
  });

  it('toggles WAVE button visibility via setWavePeaks and toggles active state on click', () => {
    const modal = new PianoRollModal({ bridge: {}, mode: 'drum', bars: 1, ppq: 96 });
    const btn = modal.el.querySelector('[data-act="toggle-wave"]');
    expect(btn).not.toBeNull();
    expect(btn.hidden).toBe(true);

    modal.setWavePeaks({ byNote: { 36: [30, 90, 50] }, fallback: null });
    expect(btn.hidden).toBe(false);
    expect(btn.classList.contains('is-active')).toBe(true);

    btn.click();
    expect(btn.classList.contains('is-active')).toBe(false);
    expect(modal.showWaveforms).toBe(false);
    modal.destroy();
  });
});
