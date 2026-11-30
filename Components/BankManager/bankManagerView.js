/**
 * ABDShared — Components/BankManager/bankManagerView.js
 * Unified Direct-DOM Bank Manager View (Zero-Iframe).
 * Combines the faceted preset browser with hardware SysEx actions and DataSheet matrix.
 * Strict line limit: < 250 lines.
 */

import { EnginePresetBrowser } from '../SynthEngines/Common/enginePresetBrowser.js';
import { BankDataSheetView } from './bankDataSheetView.js';

export class BankManagerView {
  constructor(container, options = {}) {
    this.container = container;
    this.options = options;
    this.modelId = options.modelId || options.descriptor?.typeId || 'generic';
    this.modelName = options.modelName || options.descriptor?.displayName || 'Universal Bank Manager';
    this.bridge = options.bridge || null;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.activeTab = options.activeTab || 'browser'; // 'browser' | 'datasheet'
    this.transport = options.transport || (this.bridge?.hardwareMidi ? 'hardware' : 'software');
    this.browserInstance = null;
    this.datasheetInstance = null;

    this.el = document.createElement('div');
    this.el.className = 'abdbank-shell';
    this.render();
    this.container.appendChild(this.el);
    this.mountActiveTab();
    this.bindEvents();
  }

  render() {
    const es = this.locale === 'es';
    const isHardware = this.transport === 'hardware';

    this.el.innerHTML = `
      <header class="abdbank-header">
        <div class="abdbank-header-left">
          <span class="abdbank-badge">${this.modelId.toUpperCase()}</span>
          <h2 class="abdbank-title">${this.modelName}</h2>
          <nav class="abdbank-tab-nav" role="tablist">
            <button type="button" class="abdbank-tab-btn${this.activeTab === 'browser' ? ' is-active' : ''}" data-tab="browser">
              ${es ? 'Navegador de Presets' : 'Preset Browser'}
            </button>
            <button type="button" class="abdbank-tab-btn${this.activeTab === 'datasheet' ? ' is-active' : ''}" data-tab="datasheet">
              ${es ? 'Matriz de Slots' : 'Slot DataSheet'}
            </button>
          </nav>
        </div>
        <div class="abdbank-header-right">
          ${isHardware ? `
            <div class="abdbank-midi-strip">
              <span class="abdbank-midi-dot is-online" title="MIDI Link Active"></span>
              <select class="abdbank-midi-select" data-el="midi-in" title="MIDI In">
                <option value="default">MIDI In: Default</option>
              </select>
              <select class="abdbank-midi-select" data-el="midi-out" title="MIDI Out">
                <option value="default">MIDI Out: Default</option>
              </select>
              <button type="button" class="abdbank-act-btn" data-act="dump-req" title="${es ? 'Solicitar volcado SysEx del hardware' : 'Request SysEx dump from hardware'}">
                ⬇ ${es ? 'Recibir Dump' : 'Receive Dump'}
              </button>
              <button type="button" class="abdbank-act-btn" data-act="send-synth" title="${es ? 'Enviar SysEx al sintetizador' : 'Send SysEx to synthesizer'}">
                ⬆ ${es ? 'Enviar a Sinte' : 'Send to Synth'}
              </button>
            </div>
          ` : ''}
          <button type="button" class="abdbank-act-btn" data-act="export-bank" title="${es ? 'Exportar banco SysEx / JSON' : 'Export bank SysEx / JSON'}">
            💾 ${es ? 'Exportar' : 'Export'}
          </button>
        </div>
      </header>
      <div class="abdbank-content" data-slot="content"></div>
    `;
  }

  mountActiveTab() {
    const slot = this.el.querySelector('[data-slot="content"]');
    if (!slot) return;
    slot.innerHTML = '';

    if (this.activeTab === 'browser') {
      const bridgeAdapter = this.bridge || this.createFallbackBridge();
      this.browserInstance = new EnginePresetBrowser(slot, bridgeAdapter, {
        locale: this.locale,
        onSelect: (item, label, openEditor) => {
          this.options.onSelectPatch?.(item, label, openEditor);
        },
      });
    } else {
      const patches = this.options.patches || this.getPatchesFromBridge();
      this.datasheetInstance = new BankDataSheetView(slot, {
        modelId: this.modelId,
        locale: this.locale,
        slotCapacity: this.options.slotCapacity || (this.modelId === 'korg-ms2000' ? 128 : 64),
        patches,
        onSelect: (patch, idx) => {
          this.options.onSelectPatch?.(patch, 'DataSheet', false);
        },
        onAudition: (patch, idx) => {
          this.bridge?.auditionNote?.(60, 0.85, 250);
          this.options.onAudition?.(patch, idx);
        },
        onChange: (updated) => {
          this.options.onPatchesChange?.(updated);
        },
      });
    }
  }

  bindEvents() {
    this.el.addEventListener('click', (e) => {
      const tabBtn = e.target.closest?.('[data-tab]');
      if (tabBtn) {
        const next = tabBtn.dataset.tab;
        if (next && next !== this.activeTab) {
          this.activeTab = next;
          this.el.querySelectorAll('[data-tab]').forEach((b) => {
            b.classList.toggle('is-active', b.dataset.tab === next);
          });
          this.mountActiveTab();
        }
        return;
      }

      const actBtn = e.target.closest?.('[data-act]');
      if (!actBtn) return;
      const act = actBtn.dataset.act;

      if (act === 'dump-req') {
        this.options.onDumpRequest ? this.options.onDumpRequest() : this.bridge?.dumpRequest?.();
      } else if (act === 'send-synth') {
        this.options.onSendToSynth ? this.options.onSendToSynth() : this.bridge?.sendPatchToHardware?.();
      } else if (act === 'export-bank') {
        this.options.onExportBank ? this.options.onExportBank() : this.bridge?.exportBank?.();
      }
    });
  }

  createFallbackBridge() {
    return {
      getDescriptor: () => ({
        typeId: this.modelId,
        displayName: this.modelName,
        libraryMode: this.modelId.includes('rompler') ? 'abdbank' : (this.modelId.includes('akai') ? 'sampler' : 'presets'),
        supportsBankArchives: false,
      }),
      listBrowserSources: async () => [
        { id: 'factory', label: 'Factory Presets', kind: 'factory', count: 16, isLoaded: true },
        { id: 'user', label: 'User Presets', kind: 'user', count: 0, isLoaded: true },
      ],
      listBrowserItems: async (srcId) => [],
      selectBrowserItem: async (item) => true,
    };
  }

  getPatchesFromBridge() {
    if (typeof this.bridge?.listFactoryPresets === 'function') {
      const list = this.bridge.listFactoryPresets();
      return list.map((name, i) => ({ name, categoryId: 0, index: i }));
    }
    return [];
  }

  destroy() {
    this.browserInstance?.destroy?.();
    this.datasheetInstance?.destroy?.();
    this.el.remove();
  }
}
