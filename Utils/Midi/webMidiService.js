/**
 * @file webMidiService.js
 * @brief Servicio Web MIDI API unificado (entradas, salidas, NoteOn/Off, CC y envío raw).
 */

export class WebMidiService {
  #midiAccess = null;
  #inputs = [];
  #outputs = [];
  #isInitialized = false;
  #sysex;
  #requestAccess;
  #listeners = new Set();
  #inputListeners = new Set();

  constructor(opts = {}) {
    this.#sysex = Boolean(opts.sysex);
    this.#requestAccess = typeof opts.requestAccess === 'function'
      ? opts.requestAccess
      : (typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function'
        ? (cfg) => navigator.requestMIDIAccess(cfg)
        : null);
  }

  get isSupported() {
    return typeof this.#requestAccess === 'function';
  }

  get initialized() {
    return this.#isInitialized;
  }

  async init() {
    if (!this.isSupported) return false;
    if (this.#isInitialized) return true;
    try {
      this.#midiAccess = await this.#requestAccess({ sysex: this.#sysex });
      if (!this.#midiAccess) return false;
      this.#isInitialized = true;
      this.#refreshDevices();
      this.#midiAccess.onstatechange = () => {
        this.#refreshDevices();
        for (const fn of this.#listeners) fn();
      };
      return true;
    } catch {
      this.#isInitialized = false;
      return false;
    }
  }

  #refreshDevices() {
    if (!this.#midiAccess) return;
    this.#outputs = Array.from(this.#midiAccess.outputs?.values?.() ?? []);
    this.#inputs = [];
    let idx = 1;
    for (const inp of this.#midiAccess.inputs?.values?.() ?? []) {
      const portIdx = idx++;
      inp.onmidimessage = (ev) => {
        const data = ev?.data;
        if (data && data.length > 0) {
          for (const fn of this.#inputListeners) fn(portIdx, data);
        }
      };
      this.#inputs.push(inp);
    }
  }

  getInputs() {
    return this.#inputs.map((inp, idx) => ({
      portIndex: idx + 1,
      id: String(inp.id ?? ''),
      name: String(inp.name ?? 'MIDI Input'),
      manufacturer: String(inp.manufacturer ?? ''),
      state: String(inp.state ?? 'connected'),
    }));
  }

  getOutputs() {
    return this.#outputs.map((out, idx) => ({
      portIndex: idx + 1,
      id: String(out.id ?? ''),
      name: String(out.name ?? 'MIDI Output'),
      manufacturer: String(out.manufacturer ?? ''),
      state: String(out.state ?? 'connected'),
    }));
  }

  onDeviceChange(cb) {
    if (typeof cb !== 'function') return () => {};
    this.#listeners.add(cb);
    return () => this.#listeners.delete(cb);
  }

  onMidiInput(cb) {
    if (typeof cb !== 'function') return () => {};
    this.#inputListeners.add(cb);
    return () => this.#inputListeners.delete(cb);
  }

  #getOutput(portIdx) {
    if (!Number.isInteger(portIdx) || portIdx < 1 || portIdx > this.#outputs.length) return null;
    return this.#outputs[portIdx - 1] ?? null;
  }

  sendRaw(portIdx, bytes) {
    const out = this.#getOutput(portIdx);
    if (!out || !bytes) return false;
    try {
      out.send(bytes instanceof Uint8Array ? bytes : Uint8Array.from(bytes));
      return true;
    } catch {
      return false;
    }
  }

  sendNoteOn(portIdx, ch1to16, note, velocity01 = 0.8) {
    const ch = Math.max(0, Math.min(15, Math.round(Number(ch1to16 || 1) - 1)));
    const n = Math.max(0, Math.min(127, Math.round(Number(note))));
    const v = Math.max(1, Math.min(127, Math.round(Number(velocity01) * 127)));
    return this.sendRaw(portIdx, [0x90 | ch, n, v]);
  }

  sendNoteOff(portIdx, ch1to16, note) {
    const ch = Math.max(0, Math.min(15, Math.round(Number(ch1to16 || 1) - 1)));
    const n = Math.max(0, Math.min(127, Math.round(Number(note))));
    return this.sendRaw(portIdx, [0x80 | ch, n, 0]);
  }

  sendCC(portIdx, ch1to16, cc, value0to127) {
    const ch = Math.max(0, Math.min(15, Math.round(Number(ch1to16 || 1) - 1)));
    const c = Math.max(0, Math.min(127, Math.round(Number(cc))));
    const v = Math.max(0, Math.min(127, Math.round(Number(value0to127))));
    return this.sendRaw(portIdx, [0xb0 | ch, c, v]);
  }

  dispose() {
    for (const inp of this.#inputs) {
      try { inp.onmidimessage = null; } catch { /* ignore */ }
    }
    if (this.#midiAccess) {
      try { this.#midiAccess.onstatechange = null; } catch { /* ignore */ }
    }
    this.#inputs = [];
    this.#outputs = [];
    this.#listeners.clear();
    this.#inputListeners.clear();
    this.#isInitialized = false;
  }
}

export function createWebMidiService(opts = {}) {
  return new WebMidiService(opts);
}
