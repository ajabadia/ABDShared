/**
 * @file sysExAssembler.js
 * @brief FSM de 5 estados (waiting -> collecting -> complete | malformed | timeout) para tramas SysEx.
 */

export const ASSEMBLER_STATES = Object.freeze(['waiting', 'collecting', 'complete', 'malformed', 'timeout']);

const SYSEX_START = 0xf0;
const SYSEX_END = 0xf7;

export class SysExAssembler {
  #state = 'waiting';
  #buffer = [];
  #timer = null;
  #listeners = new Set();

  constructor(opts = {}) {
    this.timeoutMs = opts.timeoutMs !== undefined ? Number(opts.timeoutMs) : 0;
    this.maxMessageLength = opts.maxMessageLength !== undefined ? Math.max(4, Number(opts.maxMessageLength)) : 1024;
    this._onComplete = typeof opts.onComplete === 'function' ? opts.onComplete : null;
    this._onMalformed = typeof opts.onMalformed === 'function' ? opts.onMalformed : null;
    this._onTimeout = typeof opts.onTimeout === 'function' ? opts.onTimeout : null;
    this._now = typeof opts.now === 'function' ? opts.now : () => Date.now();
    this._setTimerFn = typeof opts.setTimer === 'function' ? opts.setTimer : (fn, ms) => setTimeout(fn, ms);
    this._clearTimerFn = typeof opts.clearTimer === 'function' ? opts.clearTimer : (t) => clearTimeout(t);
  }

  getState() {
    return this.#state;
  }

  onStateChange(cb) {
    if (typeof cb !== 'function') return () => {};
    this.#listeners.add(cb);
    return () => this.#listeners.delete(cb);
  }

  #setState(to, reason = null) {
    const from = this.#state;
    this.#state = to;
    const evt = { from, to, reason, ts: this._now() };
    for (const cb of this.#listeners) {
      try { cb(evt); } catch { /* noop */ }
    }
  }

  #clearTimer() {
    if (this.#timer !== null) {
      this._clearTimerFn(this.#timer);
      this.#timer = null;
    }
  }

  #armTimeout() {
    this.#clearTimer();
    if (!this.timeoutMs || this.timeoutMs <= 0) return;
    this.#timer = this._setTimerFn(() => {
      this.#timer = null;
      if (this.#state !== 'collecting') return;
      this.#setState('timeout', 'no_eox');
      this._onTimeout?.(this);
    }, this.timeoutMs);
  }

  reset() {
    this.#clearTimer();
    this.#buffer = [];
    this.#setState('waiting');
  }

  feed(data) {
    if (data === null || data === undefined) return this.#state;
    const bytes = typeof data === 'number' ? [data] : Array.from(data);
    for (const raw of bytes) {
      const byte = raw & 0xff;
      this.#feedByte(byte);
      if (this.#state === 'complete' || this.#state === 'malformed') {
        break;
      }
    }
    return this.#state;
  }

  #feedByte(byte) {
    if (this.#state === 'complete' || this.#state === 'malformed' || this.#state === 'timeout') {
      if (byte === SYSEX_START) {
        this.reset();
      } else {
        return;
      }
    }

    if (this.#state === 'waiting') {
      if (byte === SYSEX_START) {
        this.#buffer = [byte];
        this.#setState('collecting');
        this.#armTimeout();
      } else if (byte === SYSEX_END) {
        this.#setState('malformed', 'stray_eox');
        this._onMalformed?.('stray_eox', this);
      }
      return;
    }

    if (byte === SYSEX_END) {
      this.#buffer.push(byte);
      this.#clearTimer();
      this.#setState('complete');
      this._onComplete?.(this.#buffer.slice(), this);
      return;
    }

    if (byte === SYSEX_START) {
      this.#buffer = [byte];
      this.#armTimeout();
      return;
    }

    if (this.#buffer.length >= this.maxMessageLength) {
      this.#clearTimer();
      this.#setState('malformed', 'overflow');
      this._onMalformed?.('overflow', this);
      return;
    }

    this.#buffer.push(byte);
  }
}

export function createSysExAssembler(opts = {}) {
  return new SysExAssembler(opts);
}
