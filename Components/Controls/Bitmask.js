/**
 * ABDShared — Components/Controls/Bitmask.js
 * Reusable multi-toggle bitmask control. Strictly < 200 lines.
 */

export class Bitmask {
  constructor(container, options = {}) {
    this.bits = (options.bits || [])
      .map((b) => ({ bit: Number(b.bit) || 0, label: b.label || String(b.bit), labelEs: b.labelEs || b.label || String(b.bit) }))
      .filter((b) => b.bit > 0);
    this.maxMask = this.bits.reduce((m, b) => m | b.bit, 0);
    this.locale = options.locale === "es" ? "es" : "en";
    this.onChange = options.onChange || null;
    this.disabled = Boolean(options.disabled);
    this.value = 0;
    this.buttons = new Map();
    this.el = document.createElement("div");
    this.el.className = `abd-bitmask${options.className ? ` ${options.className}` : ""}`;
    this.el.setAttribute("role", "group");
    if (options.ariaLabel) this.el.setAttribute("aria-label", options.ariaLabel);
    for (const b of this.bits) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "abd-bitmask__btn";
      btn.dataset.bit = String(b.bit);
      btn.textContent = this.locale === "es" ? b.labelEs : b.label;
      btn.setAttribute("aria-pressed", "false");
      btn.disabled = this.disabled;
      btn.addEventListener("click", () => {
        if (this.disabled) return;
        this.setValue(this.value ^ b.bit, true);
      });
      this.el.appendChild(btn);
      this.buttons.set(b.bit, btn);
    }
    if (container) container.appendChild(this.el);
    this.setValue(options.value, false);
  }

  setValue(value, emit = false) {
    const n = Number(value);
    const mask = Number.isFinite(n) ? Math.max(0, Math.min(this.maxMask || 0, Math.round(n))) : 0;
    this.value = mask;
    for (const [bit, btn] of this.buttons) {
      const on = (mask & bit) !== 0;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", String(on));
    }
    if (emit) this.onChange?.(mask);
  }

  setDisabled(disabled) {
    this.disabled = Boolean(disabled);
    for (const btn of this.buttons.values()) btn.disabled = this.disabled;
  }

  destroy() {
    this.el.remove();
    this.buttons.clear();
  }
}
