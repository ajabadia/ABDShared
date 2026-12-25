import '../Arpeggiator/styles/groove-arpeggiator-modal.css';
import '../MidiFaceplates/styles/midi-faceplates.css';
import '../../Assets/styles/components/mpc-pad-matrix.css';
import '../../Assets/styles/components/mpc-pad-modal.css';

import { createStandaloneMidiLearn } from '../midiLearn.js';
import { createStandaloneArpRunner } from '../Arpeggiator/StandaloneArpRunner.js';
import { createStandaloneMidiFxChain } from '../MidiFaceplates/StandaloneMidiFxChain.js';
import { UnitBindingScope, mountKeyboardMasterStrip } from '../UnitKit/index.js';

const DEFAULT_ARP_RATES = ['1/2', '1/4', '1/8 D', '1/8', '1/8 S', '1/8 T', '1/16', '1/16 S', '1/16 T', '1/32']
  .map((id) => ({ id, label: id, stepsPerBeat: id.startsWith('1/32') ? 8 : id.startsWith('1/16') ? 4 : id.startsWith('1/8') ? 2 : 1 }));

export function mountCanonicalKeyboard(keyboardEl, bridge, {
  unitId = 'abd-synth', locale = 'es', footerClass = 'abd-keyboard-footer',
  enableHold = false, enableRetrig = false, createKeyboardFn = null,
  tuneSpec, panSpec, volumeSpec, onNoteInput,
} = {}) {
  if (!keyboardEl || typeof createKeyboardFn !== 'function') return null;
  keyboardEl.innerHTML = `
    <footer class="keyboard-container ${footerClass}" id="synth-keyboard-footer">
      <div class="keyboard-lower-section">
        <div class="wheels-block"><div id="pitch-wheel-container"></div><div id="mod-wheel-container"></div></div>
        <div class="kbd-octave-controls">
          <button id="oct-down" class="kbd-octave-btn" type="button"><span>OCT -</span><div class="kbd-octave-led" id="led-down"></div></button>
          <button id="oct-up" class="kbd-octave-btn" type="button"><span>OCT +</span><div class="kbd-octave-led" id="led-up"></div></button>
          <button type="button" id="kbd-transpose-btn" class="kbd-octave-btn kbd-transpose-btn" title="Live Transpose (Alt+T)" aria-pressed="false">
            <span>TR</span><span class="kbd-transpose-val" id="kbd-transpose-val">0</span><div class="kbd-octave-led" id="led-transpose"></div>
          </button>
        </div>
        <div id="piano-keyboard"></div>
        <div class="kbd-master-volume" id="kbd-master-volume"></div>
      </div>
    </footer>`;

  let transposeSt = 0;
  const shiftNote = (n) => Math.max(0, Math.min(127, n + transposeSt));
  const kbd = createKeyboardFn({
    containerId: 'piano-keyboard', wheelPitchId: 'pitch-wheel-container', wheelModId: 'mod-wheel-container',
    octUpId: 'oct-up', octDownId: 'oct-down', ledUpId: 'led-up', ledDownId: 'led-down',
    transposeBtnId: 'kbd-transpose-btn', transposeValId: 'kbd-transpose-val', transposeLedId: 'led-transpose',
    onTransposeChange: (st) => { transposeSt = Number(st) || 0; },
    onNoteOn: (n, v) => { const nn = shiftNote(n); if (!onNoteInput?.(nn, true, v)) bridge.noteOn(nn, v); },
    onNoteOff: (n) => { const nn = shiftNote(n); if (!onNoteInput?.(nn, false, 0)) bridge.noteOff(nn); },
    onPitchBend: (v) => bridge.setPitchBend?.(v), onModWheel: (v) => bridge.setModWheel?.(v),
    onSustainChange: (d) => bridge.setSustainPedal?.(d), onPanic: () => bridge.allNotesOff?.(),
    onCollapseChange: (c) => document.getElementById('synth-keyboard-footer')?.classList.toggle('collapsed', c),
    config: {
      numOctaves: 4, startNote: 36, maxOctaveShift: 3, velocitySource: 'yPosition', velocityCurve: 'normal',
      enableCollapse: true, enableIvoryTexture: true, enableQwerty: true, showQwertyLabels: true,
      enableAccessibility: true, showOctaveControls: true, showTransposeControls: true,
      showVelocityControl: true, showChordControls: true, enableHold, enableRetrig, enableTouch: true,
    },
  });

  const masterHost = keyboardEl.querySelector('#kbd-master-volume');
  const scope = new UnitBindingScope();
  let curLocale = locale === 'en' ? 'en' : 'es';
  const masterStrip = masterHost ? mountKeyboardMasterStrip(masterHost, {
    bridge, scope, unitId, tuneSpec, panSpec, volumeSpec, getLocale: () => curLocale, size: 46, numLeds: 15,
  }) : null;
  scope.sync(bridge?.getState?.() || {}, bridge);
  const unsub = bridge?.onStateChange?.((st) => scope.sync(st, bridge));
  return {
    ...kbd,
    setLocale: (nextLoc) => { curLocale = nextLoc === 'en' ? 'en' : 'es'; masterStrip?.setLocale?.(curLocale); },
    destroy: () => { unsub?.(); masterStrip?.destroy?.(); scope.destroy(); kbd?.destroy?.(); },
  };
}

export function createCanonicalToolsController(bridge, {
  manifest, parameters = [], t = (k) => k, getLocale = () => 'es',
  getPolarity = () => 'dark', getFamily = () => manifest?.theme?.defaultFamily || 'd50',
  onLocaleChange, onSchemeChange, onThemeFamilyChange,
} = {}) {
  const synthTitle = manifest?.brand?.title || 'ABDSynth';
  const productId = manifest?.productId || 'abdsynth';
  let arpModal = null; let pr = null; let padModal = null; let midiModal = null; let midiMon = null; let probeDlg = null; let settingsModal = null;
  let timer = null; let destroyed = false;
  const bpm = 120;
  const midiFx = createStandaloneMidiFxChain({ partCount: 1, bpm, emitNoteOn: (_p, n, v) => bridge.noteOn?.(n, v), emitNoteOff: (_p, n) => bridge.noteOff?.(n), isNativeChasePart: () => false });
  const midiModalBridge = midiFx.createModalBridge(0);
  const midiLearn = createStandaloneMidiLearn(bridge, { parameters, synthName: synthTitle, storagePrefix: `${productId}.midiLearn.`, getLocale });
  const fxBridge = { ...bridge, noteOn: (n, v) => midiFx.noteOn(0, n, v), noteOff: (n) => midiFx.noteOff(0, n) };
  const arpEngine = createStandaloneArpRunner(fxBridge, { bpm });
  const seqState = { bars: 1, ppq: 96, mode: 'chromatic', notes: [] };

  const stopPlayback = () => { if (timer) { clearInterval(timer); timer = null; } pr?.setPlaying?.(false); bridge.allNotesOff?.(); };
  const startPlayback = (seq) => {
    stopPlayback();
    const notes = Array.isArray(seq?.notes) ? seq.notes : [];
    if (!notes.length) return;
    const ppq = seq.ppq || 96; const totalTicks = Math.max(ppq * 4, (seq.bars || 1) * ppq * 4);
    let tick = 0; const activeOff = new Map(); pr?.setPlaying?.(true);
    timer = setInterval(() => {
      const next = tick + 4;
      for (const [n, offTick] of activeOff.entries()) if (tick >= offTick) { fxBridge.noteOff(n); activeOff.delete(n); }
      for (const n of notes) if (n.startTick >= tick && n.startTick < next) { fxBridge.noteOn(n.midiNote, (n.velocity || 100) / 127); activeOff.set(n.midiNote, n.startTick + n.durationTicks); }
      tick = next >= totalTicks ? 0 : next; pr?.setPlayhead?.(tick);
    }, Math.max(8, Math.round((60000 / (bpm * ppq)) * 4)));
  };

  return {
    openArpeggiator: () => {
      void import('../Arpeggiator/GrooveArpeggiatorModal.js').then(({ GrooveArpeggiatorModal }) => {
        if (destroyed) return;
        if (!arpModal) arpModal = new GrooveArpeggiatorModal({ partIndex: 0, locale: getLocale(), stepCount: 32, maxOctaves: 3, swingMin: 50, swingMax: 100, rates: DEFAULT_ARP_RATES, onParamChange: (k, v) => arpEngine.setParam(k, v), onStepChange: (i, st) => arpEngine.setStep(i, st) });
        arpModal.open?.();
      });
    },
    openPianoRoll: () => {
      void import('../PianoRoll/pianoRollModal.js').then(({ PianoRollModal }) => {
        if (destroyed) return;
        if (!pr) pr = new PianoRollModal({ title: `${synthTitle} — Piano Roll`, locale: getLocale(), bars: seqState.bars, ppq: seqState.ppq, mode: 'chromatic', notes: seqState.notes, onAuditionNote: (n, d) => (d ? fxBridge.noteOn(n, 0.85) : fxBridge.noteOff(n)), onPlay: startPlayback, onStop: stopPlayback, onClose: () => { stopPlayback(); const cur = pr?.getSequence?.(); if (cur) Object.assign(seqState, cur); } });
        pr.open?.();
      });
    },
    openMpcPads: () => {
      void import('../Pads/MpcPadModal.js').then(({ MpcPadModal }) => {
        if (destroyed) return;
        if (!padModal) padModal = new MpcPadModal({ partIndex: 0, locale: getLocale(), bpm, allowedModes: ['chromatic', 'chords', '16_levels'], onPadTrigger: (_p, _i, n, v) => fxBridge.noteOn(n, Math.max(0.01, Math.min(1, (v ?? 100) / 127))), onPadRelease: (_p, _i, n) => fxBridge.noteOff(n) });
        padModal.syncPart(0, { kind: 'chromatic', name: bridge.getPresetName?.() || synthTitle, drumKitPads: [] });
        padModal.open(0);
      });
    },
    openMidiEffects: (algoId = 'chase') => {
      void import('../MidiFaceplates/MidiFaceplateModal.js').then(({ MidiFaceplateModal }) => {
        if (destroyed) return;
        if (!midiModal) midiModal = new MidiFaceplateModal({ partIndex: 0, partCount: 1, mode: 'fx_rack', algoId, locale: getLocale(), bridge: midiModalBridge });
        midiModal.toggle(0, algoId, midiModalBridge);
      });
    },
    openMidiLearn: () => midiLearn.toggleDrawer(),
    startMidiLearn: () => midiLearn.start(),
    handleMidiBytes: (d, p) => midiLearn.handleMidiBytes(d, p),
    openMidiMonitor: () => {
      void import('../MidiMonitor/MidiMonitorModal.js').then(({ MidiMonitorModal }) => {
        if (destroyed) return;
        if (!midiMon) { midiMon = new MidiMonitorModal({ id: `${productId}-midi-monitor`, title: `${synthTitle} — MIDI Monitor`, locale: getLocale(), parameters }); midiMon.wrapBridge(bridge, { dir: 'int', source: synthTitle }); }
        midiMon.toggle();
      });
    },
    openDiagnosticProbe: () => {
      probeDlg?.remove();
      probeDlg = document.createElement('dialog');
      probeDlg.className = 'abd-modal abd-kit-surface--framed';
      probeDlg.innerHTML = `<div class="abd-modal__head"><strong>${t('modals.probeTitle')}</strong><button type="button" class="abd-engine-btn" data-close>${t('modals.close')}</button></div><div class="abd-modal__body"><label><input type="checkbox" data-probe /> ${t('modals.probeEnable')}</label></div>`;
      probeDlg.querySelector('[data-close]')?.addEventListener('click', () => probeDlg?.close());
      probeDlg.querySelector('[data-probe]')?.addEventListener('change', (e) => { void bridge.rpc?.('setDiagnosticProbe', { enabled: e.target.checked ? 1 : 0, freqHz: 440, level: 0.25 }); });
      document.body.appendChild(probeDlg);
      probeDlg.showModal?.();
    },
    openSettings: async () => {
      if (!settingsModal) {
        const [{ createGlobalSettingsModal }, { createWorkspaceStorageDriver }] = await Promise.all([
          import('../AudioMidiSettings/GlobalSettingsModal.js'),
          import('../../Utils/BanksStorage/index.js'),
        ]);
        if (destroyed) return null;
        const storageDriver = createWorkspaceStorageDriver({});
        settingsModal = createGlobalSettingsModal({
          id: `${productId}-settings-modal`, initialState: { locale: getLocale(), colorScheme: getPolarity(), themeFamily: getFamily() },
          isNative: () => Boolean(bridge.isNative), sections: { workingDir: false, banksRoot: true }, getBanksRootDir: () => storageDriver.getConfig?.(),
          pickBanksRootDir: async () => {
            const res = await storageDriver.pickBanksRootDir?.();
            if (res?.configured && res?.banksRootDir && res?.exists !== false) { await bridge.rpc?.('bootstrapWorkspace', {}).catch(() => {}); await bridge.refreshNativePresets?.().catch(() => {}); }
            return res;
          },
          getSampleRate: () => 48000,
          getAudioConfig: () => ({ isStandalone: Boolean(bridge.isNative), audioDevices: [], currentAudioDevice: 0, sampleRates: [44100, 48000], currentSampleRate: 48000, bufferSizes: [128, 256, 512], currentBufferSize: 128 }),
          getMidiDevices: () => ({ isStandalone: true, inputs: [], outputs: [] }),
          onLocaleChange, onSchemeChange, onThemeFamilyChange,
        });
      }
      return settingsModal.open?.();
    },
    handleKeyboardNote: (n, down, v = 0.85) => { if (arpEngine.handleNote(n, down)) return true; if (down) midiFx.noteOn(0, n, v); else midiFx.noteOff(0, n); return true; },
    setLocale: (loc) => { arpModal?.setLocale?.(loc); pr?.setLocale?.(loc); padModal?.setLocale?.(loc); midiModal?.setLocale?.(loc); midiMon?.setLocale?.(loc); },
    destroy: () => { destroyed = true; stopPlayback(); arpEngine.destroy?.(); midiFx.destroy?.(); arpModal?.destroy?.(); pr?.destroy?.(); padModal?.destroy?.(); midiModal?.destroy?.(); midiMon?.destroy?.(); midiLearn.destroy(); settingsModal?.destroy?.(); probeDlg?.remove(); },
  };
}
