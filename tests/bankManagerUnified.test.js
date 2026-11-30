import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  BankDataSheetView,
  BankManagerView,
  BankManagerModal,
  mountBankManager,
} from '../Components/BankManager/index.js';

describe('BankManager Unified Suite (Zero-Iframe)', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app-root"></div>';
  });

  describe('BankDataSheetView', () => {
    it('renders correct number of slots and custom MS-2000 labeling', () => {
      const container = document.getElementById('app-root');
      const patches = [
        { name: 'Lead 1', categoryId: 0 },
        { name: 'Bass 1', categoryId: 3 },
      ];

      const view = new BankDataSheetView(container, {
        modelId: 'korg-ms2000',
        slotCapacity: 128,
        patches,
      });

      const rows = container.querySelectorAll('.abd-ds-row');
      expect(rows.length).toBe(128);

      // Check MS-2000 slot labels: Bank A, Group 1, Slot 1 = A11; Slot 2 = A12
      expect(rows[0].querySelector('.abd-ds-num').textContent).toBe('A11');
      expect(rows[0].querySelector('.abd-ds-name').textContent).toBe('Lead 1');
      expect(rows[1].querySelector('.abd-ds-num').textContent).toBe('A12');
      expect(rows[1].querySelector('.abd-ds-name').textContent).toBe('Bass 1');
      expect(rows[2].querySelector('.abd-ds-name').textContent).toBe('(Empty)');

      view.destroy();
    });

    it('handles slot selection, copy and paste', () => {
      const container = document.getElementById('app-root');
      const patches = [{ name: 'Init Patch', categoryId: 1 }];
      let selectedPatch = null;
      let changedPatches = null;

      const view = new BankDataSheetView(container, {
        slotCapacity: 16,
        patches,
        onSelect: (p) => { selectedPatch = p; },
        onChange: (pts) => { changedPatches = pts; },
      });

      // Select row 0
      const row0 = container.querySelector('[data-slot-idx="0"]');
      row0.click();
      expect(selectedPatch?.name).toBe('Init Patch');
      expect(row0.classList.contains('is-selected')).toBe(true);

      // Copy slot 0
      const copyBtn = row0.querySelector('[data-act="copy"]');
      copyBtn.click();
      expect(view.clipboardPatch?.name).toBe('Init Patch');

      // Paste into slot 1
      const row1 = container.querySelector('[data-slot-idx="1"]');
      const pasteBtn = row1.querySelector('[data-act="paste"]');
      expect(pasteBtn.hasAttribute('disabled')).toBe(false);
      pasteBtn.click();

      expect(changedPatches?.[1]?.name).toBe('Init Patch');
      view.destroy();
    });
  });

  describe('BankManagerView', () => {
    it('mounts header with tabs and toggles between browser and datasheet', () => {
      const container = document.getElementById('app-root');
      const view = new BankManagerView(container, {
        modelId: 'korg-ms2000',
        modelName: 'Korg MS-2000 Synthesizer',
        transport: 'hardware',
      });

      expect(container.querySelector('.abdbank-badge').textContent).toBe('KORG-MS2000');
      expect(container.querySelector('.abdbank-title').textContent).toBe('Korg MS-2000 Synthesizer');

      // Hardware MIDI strip present
      expect(container.querySelector('.abdbank-midi-strip')).not.toBeNull();

      // Starts in 'browser' tab
      expect(container.querySelector('.abd-epb')).not.toBeNull();
      expect(container.querySelector('.abd-bank-datasheet')).toBeNull();

      // Click 'datasheet' tab
      const dsTabBtn = container.querySelector('[data-tab="datasheet"]');
      dsTabBtn.click();

      expect(view.activeTab).toBe('datasheet');
      expect(container.querySelector('.abd-bank-datasheet')).not.toBeNull();

      view.destroy();
    });

    it('triggers hardware SysEx action callbacks', () => {
      const container = document.getElementById('app-root');
      let dumpCalled = false;
      let sendCalled = false;
      let exportCalled = false;

      const view = new BankManagerView(container, {
        transport: 'hardware',
        onDumpRequest: () => { dumpCalled = true; },
        onSendToSynth: () => { sendCalled = true; },
        onExportBank: () => { exportCalled = true; },
      });

      container.querySelector('[data-act="dump-req"]').click();
      expect(dumpCalled).toBe(true);

      container.querySelector('[data-act="send-synth"]').click();
      expect(sendCalled).toBe(true);

      container.querySelector('[data-act="export-bank"]').click();
      expect(exportCalled).toBe(true);

      view.destroy();
    });
  });

  describe('BankManagerModal & mountBankManager', () => {
    it('opens and closes modal cleanly without iframe', () => {
      let closed = false;
      const modal = new BankManagerModal({
        modelId: 'korg-ms2000',
        title: 'MS2000 Bank Manager',
        onClose: () => { closed = true; },
      });

      expect(modal.isOpen()).toBe(false);
      modal.open();
      expect(modal.isOpen()).toBe(true);
      expect(document.querySelector('#abd-bank-modal-korg-ms2000')).not.toBeNull();
      expect(document.querySelector('.abdbank-shell')).not.toBeNull();

      modal.close();
      expect(modal.isOpen()).toBe(false);
      expect(closed).toBe(true);
    });

    it('mountBankManager helper mounts and unmounts', async () => {
      const container = document.getElementById('app-root');
      const res = await mountBankManager(container, {
        modelId: 'roland-d50',
      });

      expect(container.querySelector('.abdbank-shell')).not.toBeNull();
      expect(typeof res.unmount).toBe('function');
      res.unmount();
      expect(container.querySelector('.abdbank-shell')).toBeNull();
    });
  });
});
