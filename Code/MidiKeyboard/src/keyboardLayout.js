import { OCTAVE_PATTERN } from './utils.js';
import { createKeyElement } from './keyboardKeyElement.js';
import { applyZoneVisuals } from './keyboardZones.js';
import { applyPlayableNotesVisuals } from './keyboardScale.js';

export function calculateResponsiveLayout(cfg, width) {
  const minKeyW = cfg.minKeyWidth ?? 26;
  const maxKeyW = cfg.maxKeyWidth ?? 44;
  const targetW = cfg.targetKeyWidth ?? 34;
  const candidates = [
    { octaves: 4, startNote: 36 }, // 49 keys, 29 white
    { octaves: 3, startNote: 48 }, // 37 keys, 22 white
    { octaves: 2, startNote: 48 }, // 25 keys, 15 white
    { octaves: 5, startNote: 24 }, // 61 keys, 36 white
  ];
  let best = candidates[0];
  let bestDiff = 9999;
  for (const c of candidates) {
    const whiteCount = c.octaves * 7 + 1;
    const keyW = width / whiteCount;
    if (keyW >= minKeyW && keyW <= maxKeyW) {
      const diff = Math.abs(keyW - targetW);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = c;
      }
    }
  }
  if (width > 1250 && (1250 / 36) >= minKeyW) return { octaves: 5, startNote: 24 };
  if (bestDiff < 9999) return best;
  if (width < 450) return { octaves: 2, startNote: 48 };
  if (width < 680) return { octaves: 3, startNote: 48 };
  return { octaves: 4, startNote: 36 };
}

export function renderKeybed(ctx) {
  const { cfg, container, state: st } = ctx;
  container.classList.add('kbd-piano-keys');
  if (cfg.minKeyWidth) {
    container.style.setProperty('--kbd-key-min-width', `${cfg.minKeyWidth}px`);
  }
  container.classList.toggle('kbd-hide-qwerty-labels', !st.showQwertyLabels || !cfg.enableQwerty);
  if (!st.keysWrapper) {
    st.keysWrapper = container.querySelector('.kbd-keys-wrapper');
    if (!st.keysWrapper) {
      st.keysWrapper = document.createElement('div');
      st.keysWrapper.className = 'kbd-keys-wrapper';
      container.prepend(st.keysWrapper);
    }
  }
  const availW = st.keysWrapper.clientWidth || container.clientWidth;
  if (availW > 120 && !cfg.fixedOctaves) {
    const resp = calculateResponsiveLayout(cfg, availW);
    cfg.numOctaves = resp.octaves;
    cfg.startNote = resp.startNote;
  }
  st.keysWrapper.innerHTML = '';
  for (let oct = 0; oct < cfg.numOctaves; oct++) {
    const base = cfg.startNote + oct * 12;
    for (const p of OCTAVE_PATTERN) {
      const whiteNote = base + p.offset;
      const whiteKey = createKeyElement(ctx, whiteNote, false);
      if (p.sharp !== null) {
        const blackKey = createKeyElement(ctx, base + p.sharp, true);
        whiteKey.appendChild(blackKey);
      }
      st.keysWrapper.appendChild(whiteKey);
    }
  }
  st.keysWrapper.appendChild(createKeyElement(ctx, cfg.startNote + cfg.numOctaves * 12, false));
  applyZoneVisuals(ctx);
  applyPlayableNotesVisuals(ctx);
}
