/**
 * ABDShared -- Components/MidiMonitor/midiMonitorTap.js
 * Bridge method tap & WebMIDI input attachment helpers for MidiMonitorModal.
 */

export function wrapBridgeToMonitor(monitor, bridge, { dir = 'int', source = 'DSP' } = {}) {
  if (!monitor || !bridge || typeof bridge !== 'object') return () => {};
  const originals = [];
  const patch = (name, fn) => {
    if (typeof bridge[name] !== 'function') return;
    const orig = bridge[name];
    originals.push([name, orig]);
    bridge[name] = (...args) => { try { fn(...args); } catch { /* ignore */ } return orig.apply(bridge, args); };
  };
  patch('noteOn', (n, v) => monitor.logNoteOn(n, v ?? 0.85, { dir, source }));
  patch('noteOff', (n) => monitor.logNoteOff(n, { dir, source }));
  patch('allNotesOff', () => monitor.logCc(123, 0, { dir, source }));
  patch('setSustainPedal', (down) => monitor.logCc(64, down ? 127 : 0, { dir, source }));
  patch('setPitchBend', (v) => monitor.logPitchBend(v, { dir, source }));
  patch('setModWheel', (v) => monitor.logCc(1, v <= 1 ? v * 127 : v, { dir, source }));
  patch('setAftertouch', (v) => monitor.logAftertouch(v, { dir, source }));
  patch('sendRawMidi', (b) => monitor.logRaw(b, { dir: 'out', source }));
  patch('sendSysEx', (b) => monitor.logRaw(b, { dir: 'out', source }));
  return () => { for (const [k, orig] of originals) bridge[k] = orig; originals.length = 0; };
}

export async function attachWebMidiToMonitor(monitor) {
  if (!monitor || monitor.webMidiAccess || typeof navigator === 'undefined' || !navigator.requestMIDIAccess) return;
  try {
    monitor.webMidiAccess = await navigator.requestMIDIAccess({ sysex: true }).catch(() => navigator.requestMIDIAccess({ sysex: false }));
    let count = 0;
    for (const input of monitor.webMidiAccess.inputs.values()) {
      const cb = (ev) => { if (ev?.data) monitor.logRaw(ev.data, { dir: 'in', source: input.name || 'MIDI IN' }); };
      input.addEventListener('midimessage', cb);
      monitor.webMidiBindings.push([input, cb]);
      count += 1;
    }
    const pEl = monitor.shell?.dialog?.querySelector('[data-mmon-ports]');
    if (pEl) pEl.textContent = `WebMIDI IN: ${count}`;
  } catch { /* ignore */ }
}
