import { renderKeybed, calculateResponsiveLayout } from './keyboardLayout.js';
import { setupWheel, updatePressureDisplay } from './keyboardWheels.js';
import { createActionControls } from './keyboardControls.js';
import { handleKeydown, handleKeyup } from './keyboardQwerty.js';
import { handleGlobalPointerUp } from './keyboardPointer.js';
import { updateOctaveLEDs, shiftOctave } from './keyboardOctave.js';
import { setupAccessibility } from './keyboardAccessibility.js';
import { applyScaleVisuals, applyPlayableNotesVisuals } from './keyboardScale.js';
import { applyZoneVisuals } from './keyboardZones.js';

export function initKeyboard(ctx) {
  const { cfg, container, state: st } = ctx;
  renderKeybed(ctx);
  if (cfg.enableWheels) {
    st.pitchWheel = setupWheel(ctx, ctx.wheelPitchId, true);
    st.modWheel = setupWheel(ctx, ctx.wheelModId, false);
  }

  const octUp = document.getElementById(ctx.octUpId);
  const octDown = document.getElementById(ctx.octDownId);
  if (octUp) octUp.addEventListener('click', () => shiftOctave(ctx, 1));
  if (octDown) octDown.addEventListener('click', () => shiftOctave(ctx, -1));

  createActionControls(ctx);

  if (cfg.enableQwerty) {
    ctx.handlers.keydown = (e) => handleKeydown(ctx, e);
    ctx.handlers.keyup = (e) => handleKeyup(ctx, e);
    window.addEventListener('keydown', ctx.handlers.keydown);
    window.addEventListener('keyup', ctx.handlers.keyup);
  }

  // Always listen to global pointerup/pointercancel so dragging outside the keybed releases cleanly
  ctx.handlers.pointerUp = (e) => handleGlobalPointerUp(ctx, e);
  window.addEventListener('pointerup', ctx.handlers.pointerUp);
  window.addEventListener('pointercancel', ctx.handlers.pointerUp);

  updateOctaveLEDs(ctx);

  if (cfg.enablePressureDisplay && (cfg.getPressureState || cfg.enableAftertouch)) {
    st.pressureRafId = requestAnimationFrame(() => updatePressureDisplay(ctx));
  }

  setupAccessibility(ctx);
  applyScaleVisuals(ctx);
  applyPlayableNotesVisuals(ctx);

  // ResizeObserver
  let lastWidth = 0, lastHeight = 0;
  if (cfg.enableResizeObserver && typeof ResizeObserver !== 'undefined') {
    st.resizeObserver = new ResizeObserver((entries) => {
      if (st.destroyed || st.collapsed) return;
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (Math.abs(width - lastWidth) < 6 && Math.abs(height - lastHeight) < 6) continue;
        lastWidth = width; lastHeight = height;
        const availW = (st.keysWrapper && st.keysWrapper.clientWidth) || width;
        if (availW > 120 && !cfg.fixedOctaves) {
          const resp = calculateResponsiveLayout(cfg, availW);
          if (resp.octaves !== cfg.numOctaves || resp.startNote !== cfg.startNote) {
            cfg.numOctaves = resp.octaves;
            cfg.startNote = resp.startNote;
            renderKeybed(ctx);
            if (cfg.enableAccessibility) setupAccessibility(ctx);
            applyScaleVisuals(ctx);
            applyZoneVisuals(ctx);
            applyPlayableNotesVisuals(ctx);
          }
        }
      }
    });
    st.resizeObserver.observe(container);
  }
}
