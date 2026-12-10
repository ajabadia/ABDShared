/**
 * @file webMidiDiscovery.js
 * @brief Descubrimiento Web MIDI por Universal Identity Inquiry (F0 7E 7F 06 01 F7)
 *        y fallback por nombres de puerto, aceptando contratos inyectados por el anfitrión.
 */

import {
  createHardwareIdentityMatcher,
  hexBytes,
} from '../../Contracts/hardwareIdentityMatcher.js';

export const IDENTITY_INQUIRY_HEX = 'F0 7E 7F 06 01 F7';

const asHex = (bytes) => Array.from(bytes, (b) => Number(b).toString(16).toUpperCase().padStart(2, '0')).join(' ');

export class WebMidiDiscovery {
  #opts;
  #access = null;
  #inputs = [];
  #outputs = [];
  #pendingOut = 0;
  #results = new Map();
  #disposed = false;
  #matcher = null;

  constructor(opts = {}) {
    this.#opts = opts;
    if (Array.isArray(opts.contracts) && opts.contracts.length > 0) {
      this.#matcher = createHardwareIdentityMatcher(opts.contracts);
    }
  }

  async #ensureMatcher() {
    if (this.#matcher) return this.#matcher;
    const mod = await import('../../Contracts/hardwareIdentityCatalog.js');
    this.#matcher = mod.getFullIdentityMatcher();
    return this.#matcher;
  }

  getResults() {
    return [...this.#results.values()];
  }

  async ensureAccess() {
    if (this.#access) return true;
    try {
      this.#access = typeof this.#opts.requestAccess === 'function'
        ? await this.#opts.requestAccess({ sysex: true })
        : await navigator.requestMIDIAccess({ sysex: true });
      if (!this.#access) return false;
      this.#inputs = Array.from(this.#access.inputs?.values?.() ?? []);
      this.#outputs = Array.from(this.#access.outputs?.values?.() ?? []);
      return true;
    } catch {
      return false;
    }
  }

  async scan(timeoutMs = 320) {
    if (!(await this.ensureAccess())) return [];
    const matcher = await this.#ensureMatcher();
    this.#results.clear();
    this.#disposed = false;

    this.#inputs.forEach((input, idx) => {
      input.onmidimessage = (ev) => this.#onInput(idx + 1, ev?.data, matcher);
    });

    const queries = matcher.buildQueries().map((q) => hexBytes(q)).filter((arr) => arr.length > 0);
    const frames = queries.length ? queries : [hexBytes(IDENTITY_INQUIRY_HEX)];
    const delayMs = Math.max(4, Math.floor(timeoutMs / Math.max(1, this.#outputs.length)));
    for (let i = 0; i < this.#outputs.length; ++i) {
      this.#pendingOut = i + 1;
      for (const frame of frames) this.sendRaw(i + 1, frame);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }

    for (const fallback of this.#portNameFallbacks(matcher)) {
      if (!this.#results.has(fallback.hardwareId)) {
        this.#addResult(fallback);
      }
    }
    return this.getResults();
  }

  sendRaw(portIndex, bytes) {
    const out = this.#outputs[portIndex - 1];
    if (!out || !bytes) return false;
    const src = Array.from(bytes, Number);
    const raw = src.map((b, i) => (
      (i === 0 && b >= 0x80 && b <= 0xff) || (i === src.length - 1 && b === 0xf7)
        ? b & 0xff
        : Math.max(0, Math.min(0x7f, Math.round(b)))
    ));
    try {
      out.send(new Uint8Array(raw));
      this.#opts.onTrace?.('out', portIndex, asHex(raw));
      return true;
    } catch {
      return false;
    }
  }

  sendIdentityRequest(portIndex = this.#pendingOut || 1) {
    return this.sendRaw(portIndex, hexBytes(IDENTITY_INQUIRY_HEX));
  }

  #onInput(portIndex, data, matcher) {
    if (!data || this.#disposed || data[0] !== 0xf0 || !matcher) return;
    const bytes = Array.from(data, Number);
    this.#opts.onTrace?.('in', portIndex, asHex(bytes));
    const match = matcher.matchReply(bytes, this.#opts.preferredIds ?? []);
    if (!match) return;
    this.#addResult({
      hardwareId: match.hardwareId,
      displayName: match.displayName,
      portName: String(this.#inputs[portIndex - 1]?.name ?? ''),
      inPortIndex: portIndex,
      outPortIndex: this.#pendingOut || portIndex,
      deviceId: match.deviceId,
      midiChannel: match.midiChannel || 0,
      confidence: match.confidence,
      isSysExVerified: match.isSysExVerified,
      bytesHex: asHex(bytes),
    });
  }

  #portNameFallbacks(matcher) {
    if (!matcher) return [];
    const ids = this.#opts.preferredIds ?? [];
    const found = [];
    this.#inputs.forEach((input, idx) => {
      const hardwareId = matcher.matchPortName(String(input.name ?? ''), ids);
      const entry = hardwareId ? matcher.getEntry(hardwareId) : null;
      if (hardwareId && entry) {
        found.push({
          hardwareId,
          displayName: entry.displayName,
          portName: String(input.name ?? ''),
          inPortIndex: idx + 1,
          outPortIndex: idx + 1,
          deviceId: 0,
          midiChannel: 0,
          confidence: 1,
          isSysExVerified: false,
          bytesHex: '',
        });
      }
    });
    return found;
  }

  #addResult(res) {
    this.#results.set(res.hardwareId, res);
    this.#opts.onResult?.(res);
  }

  dispose() {
    this.#disposed = true;
    for (const inp of this.#inputs) {
      try { inp.onmidimessage = null; } catch { /* ignore */ }
    }
  }
}

export function createWebMidiDiscovery(opts = {}) {
  return new WebMidiDiscovery(opts);
}
