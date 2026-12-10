/**
 * LiveSysExInspector — Inspector reactivo de tramas MIDI SysEx en vivo (coordinado con WebFrame v2).
 * Strictly < 195 lines. 0 #hex/rgb literals.
 */

import {
  SYSEX_MAX_DATA_BYTE,
  buildSysExByteMeta,
  decodeSysExHeader,
  toHexByte,
  triggerSysExDownload,
  validateSysExByte,
  writeClipboardText,
} from './liveSysExCodec.js';
import { buildSysExInspectorDom } from './liveSysExDom.js';
import { createByteEditorController } from './liveSysExEditor.js';
import { createFloatingInspectorController } from './liveSysExPopout.js';
import { renderSysExBody, renderSysExDiffBadge, renderSysExMeta } from './liveSysExRender.js';

export { SYSEX_MAX_DATA_BYTE, decodeSysExHeader, toHexByte, validateSysExByte };

export class LiveSysExInspector {
  constructor(options = {}) {
    this.options = { title: 'Live SysEx Inspector', subtitle: '', floating: false, bytesPerRow: 16, ...options };
    this.container = options.container || null;
    this.buffer = options.initialBuffer ? new Uint8Array(options.initialBuffer) : new Uint8Array(0);
    this.prevBuffer = options.initialBuffer ? new Uint8Array(options.initialBuffer) : null;
    this.snapshotA = null;
    this.diffMode = false;
    this.mutatedIndices = new Set();
    this.mutationTimeout = null;
    this.feedbackTimeout = null;
    this.isMinimized = false;
    this.isDestroyed = false;
    this.isDetached = false;
    this.externalWindow = null;

    this.byteEditListeners = new Set();
    if (typeof options.onByteEdited === 'function') this.byteEditListeners.add(options.onByteEdited);

    this._editor = createByteEditorController(this);
    this._floating = createFloatingInspectorController(this);

    const dom = buildSysExInspectorDom({
      title: this.options.title,
      floating: Boolean(this.options.floating),
      handlers: {
        onSnapA: () => this.captureSnapshotA(),
        onDiff: () => this.toggleDiff(),
        onCopyHex: () => this.copyHex(),
        onCopyArray: () => this.copyArray(),
        onExport: () => this.exportSyx(),
        onPopout: () => this.togglePopout(),
        onMinimize: () => this.toggleMinimize(),
        onClose: () => this.hide(),
      },
    });
    Object.assign(this, dom || { rootEl: null, headerEl: null, metaEl: null, bodyEl: null, footerEl: null, infoTextEl: null, feedbackEl: null, sizeBadgeEl: null, diffBadgeEl: null, diffBtnEl: null, popoutBtnEl: null });

    this._editor.bindGridEvents(this.bodyEl);
    if (this.container) this.mount(this.container);
    else if (this.options.floating && typeof document !== 'undefined') this.mount(document.body);
    this._floating.attach();
    this.render();
  }

  _isByteEditing() { return this._editor.isEditing(); }
  mount(target) { if (target && this.rootEl) { this.container = target; target.appendChild(this.rootEl); } return this; }
  togglePopout() { return this.isDetached ? this.dock() : this.popout(); }
  popout() { return this._floating.popout(); }
  dock() { return this._floating.dock(); }

  show() {
    if (this.isDestroyed || !this.rootEl) return this;
    this.rootEl.style.display = 'flex';
    this.rootEl.classList.remove('is-hidden');
    if (this.options.floating) { this.rootEl.setAttribute('open', ''); this._floating.bringToFront(); }
    this._floating.clampToViewport();
    this.options.onOpen?.();
    return this;
  }

  hide() {
    if (this.isDestroyed || !this.rootEl) return this;
    if (this.isDetached) this.dock();
    this.rootEl.removeAttribute('open');
    this.rootEl.style.display = 'none';
    this.rootEl.classList.add('is-hidden');
    this.options.onClose?.();
    return this;
  }

  toggle() { return this.isOpen() ? this.hide() : this.show(); }
  isOpen() { return !this.isDestroyed && Boolean(this.rootEl) && this.rootEl.style.display !== 'none' && !this.rootEl.classList.contains('is-hidden'); }
  setBuffer(newBuffer) { this.updateBuffer(newBuffer); return this; }
  getBuffer() { return new Uint8Array(this.buffer); }

  toggleMinimize() {
    this.isMinimized = !this.isMinimized;
    if (this.metaEl) this.metaEl.style.display = this.isMinimized ? 'none' : 'flex';
    if (this.bodyEl) this.bodyEl.style.display = this.isMinimized ? 'none' : 'block';
    if (this.footerEl) this.footerEl.style.display = this.isMinimized ? 'none' : 'flex';
  }

  showFeedback(msg) {
    if (!this.feedbackEl) return;
    this.feedbackEl.textContent = msg;
    this.feedbackEl.classList.add('sysex-inspector__feedback--visible');
    clearTimeout(this.feedbackTimeout);
    this.feedbackTimeout = setTimeout(() => this.feedbackEl?.classList.remove('sysex-inspector__feedback--visible'), 2000);
  }

  getByteMeta(index) { return buildSysExByteMeta(this.buffer, index); }

  onByteEdited(cb) { if (typeof cb !== 'function') return () => false; this.byteEditListeners.add(cb); return () => this.byteEditListeners.delete(cb); }

  setByte(index, value) {
    if (this.isDestroyed) return { ok: false, index, reason: 'destroyed', message: 'El inspector está destruido' };
    const check = validateSysExByte(this.buffer, index, value);
    if (!check.ok) { this.showFeedback(`Byte rechazado: ${check.message}`); return check; }
    const previous = this.buffer[index];
    if (previous === value) return { ok: true, index, value, previous, changed: false };
    this.buffer[index] = value;
    if (this.prevBuffer?.length === this.buffer.length) this.prevBuffer[index] = value;
    this.mutatedIndices.add(index);
    this._scheduleMutationClear();
    this.render();
    const payload = { index, previous, value, buffer: this.getBuffer() };
    this.byteEditListeners.forEach((fn) => { try { fn(payload); } catch (err) { console.error('[LiveSysExInspector] onByteEdited lanzó un error:', err); } });
    return { ok: true, index, value, previous, changed: true };
  }

  _scheduleMutationClear() {
    if (!this.mutatedIndices.size) return;
    clearTimeout(this.mutationTimeout);
    this.mutationTimeout = setTimeout(() => {
      this.mutatedIndices.clear();
      this.bodyEl?.querySelectorAll('.sysex-byte--mutated').forEach((el) => el.classList.remove('sysex-byte--mutated'));
    }, 800);
  }

  updateBuffer(newBuffer) {
    if (this.isDestroyed) return;
    if (this._editor.isEditing()) this._editor.cancel();
    const incoming = new Uint8Array(newBuffer || 0);
    this.mutatedIndices.clear();
    if (this.prevBuffer?.length === incoming.length) {
      for (let i = 0; i < incoming.length; ++i) if (incoming[i] !== this.prevBuffer[i]) this.mutatedIndices.add(i);
    }
    this.prevBuffer = new Uint8Array(incoming);
    this.buffer = incoming;
    this.render();
    this._scheduleMutationClear();
  }

  captureSnapshotA() {
    this.snapshotA = new Uint8Array(this.buffer);
    this.diffMode = true;
    this.diffBtnEl?.classList.add('sysex-inspector__btn--active');
    this.showFeedback('Snapshot A capturado');
    this.render();
  }

  toggleDiff(forcedState) {
    this.diffMode = typeof forcedState === 'boolean' ? forcedState : !this.diffMode;
    this.diffBtnEl?.classList.toggle('sysex-inspector__btn--active', this.diffMode);
    this.render();
  }

  copyHex() { if (this.buffer.length) writeClipboardText(Array.from(this.buffer, toHexByte).join(' '), 'Hex copiado al portapapeles', (m) => this.showFeedback(m)); }
  copyArray() { if (this.buffer.length) writeClipboardText(`[${Array.from(this.buffer, (b) => `0x${toHexByte(b)}`).join(', ')}]`, 'Array literal copiado', (m) => this.showFeedback(m)); }

  exportSyx(filename = 'preset.syx') {
    triggerSysExDownload(this.buffer, filename, this.options.onExport, (m) => this.showFeedback(m));
  }

  render() {
    if (!this.rootEl || typeof document === 'undefined') return;
    if (this.sizeBadgeEl) this.sizeBadgeEl.textContent = `${this.buffer.length} B`;
    renderSysExMeta(this.metaEl, this.buffer);
    renderSysExDiffBadge(this.diffBadgeEl, this.diffMode, this.snapshotA, this.buffer);
    renderSysExBody(this);
  }

  destroy() {
    this.isDestroyed = true;
    this._editor.cancel();
    this.byteEditListeners.clear();
    this._floating.destroy();
    clearTimeout(this.mutationTimeout);
    clearTimeout(this.feedbackTimeout);
    this.rootEl?.parentNode?.removeChild(this.rootEl);
    this.rootEl = null;
  }
}

export function createLiveSysExInspector(options = {}) { return new LiveSysExInspector(options); }
