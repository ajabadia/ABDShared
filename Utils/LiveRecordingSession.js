/**
 * @file LiveRecordingSession.js
 * @brief Controlador generico de grabacion WAV en vivo desde cualquier nodo WebAudio.
 */

import { createLiveRecorder, LIVE_RECORDER_MAX_SECONDS } from './LiveRecorder.js';

const fmtFileTime = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

export function normalizeWavFilename(name, prefix = 'recording') {
  const raw = String(name ?? '').trim().replace(/[<>:"/\\|?*\x00-\x1f]+/g, '_');
  const base = raw || `${prefix}-${fmtFileTime()}`;
  return base.toLowerCase().endsWith('.wav') ? base : `${base}.wav`;
}

export function downloadWavBuffer(wavBuffer, filename) {
  if (typeof document === 'undefined') return filename;
  const blob = new Blob([wavBuffer], { type: 'audio/wav' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

export function createLiveRecordingSession({
  getAudioSource,
  onBeforeStart,
  onStateChange,
  onComplete,
  onError,
  defaultPrefix = 'recording',
  maxSeconds = LIVE_RECORDER_MAX_SECONDS,
} = {}) {
  let recorder = null;
  let processor = null;
  let sourceNode = null;
  let timer = null;
  let recording = false;
  let seconds = 0;
  let targetFile = '';

  const emit = () => onStateChange?.({ recording, recordingSeconds: seconds });
  const disconnect = () => {
    try { sourceNode?.disconnect?.(processor); } catch { /* ya desconectado */ }
    try { processor?.disconnect?.(); } catch { /* ya desconectado */ }
    if (processor) processor.onaudioprocess = null;
    sourceNode = null;
    processor = null;
  };
  const updateSeconds = () => {
    seconds = recorder?.seconds ?? 0;
    emit();
  };

  const stop = () => {
    if (!recording) return null;
    recording = false;
    if (timer) { clearInterval(timer); timer = null; }
    disconnect();
    try {
      const out = recorder?.stop?.() ?? null;
      if (out) {
        const filename = targetFile || normalizeWavFilename('', defaultPrefix);
        downloadWavBuffer(out.wavBuffer, filename);
        seconds = out.frames / out.sampleRate;
        onComplete?.({ ...out, filename });
      }
      recorder?.reset?.();
      recorder = null;
      emit();
      return out;
    } catch (err) {
      recorder?.reset?.();
      recorder = null;
      emit();
      onError?.(err);
      return null;
    }
  };

  const start = async (opts = {}) => {
    if (recording) return false;
    try {
      await onBeforeStart?.();
      const { ctx, node } = getAudioSource?.() ?? {};
      if (!ctx?.createScriptProcessor || !node?.connect) throw new Error('audio');
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') await ctx.resume();
      const sampleRate = Number(ctx.sampleRate) || 48000;
      const bitDepth = Number(opts.bitDepth) === 32 ? 32 : 16;
      const channels = Number(opts.channels) === 1 ? 1 : 2;
      const limitSec = Number.isFinite(Number(opts.maxSeconds)) && Number(opts.maxSeconds) > 0
        ? Number(opts.maxSeconds) : maxSeconds;
      targetFile = normalizeWavFilename(opts.filename, defaultPrefix);
      recorder = createLiveRecorder({ sampleRate, bitDepth, channels, maxSeconds: limitSec });
      sourceNode = node;
      processor = ctx.createScriptProcessor(1024, 2, 2);
      processor.onaudioprocess = (event) => {
        if (!recording || !recorder) return;
        const input = event.inputBuffer;
        const l = input.getChannelData(0);
        const r = input.numberOfChannels > 1 ? input.getChannelData(1) : l;
        recorder.push([l, r]);
        for (let c = 0; c < event.outputBuffer.numberOfChannels; c += 1) {
          event.outputBuffer.getChannelData(c).fill(0);
        }
        updateSeconds();
        if (recorder.isFull) stop();
      };
      sourceNode.connect(processor);
      processor.connect(ctx.destination);
      recording = true;
      seconds = 0;
      emit();
      timer = setInterval(updateSeconds, 250);
      return true;
    } catch (err) {
      disconnect();
      recorder?.reset?.();
      recorder = null;
      recording = false;
      seconds = 0;
      emit();
      onError?.(err);
      return false;
    }
  };

  const toggle = (opts) => (recording ? stop() : start(opts));
  return { start, stop, toggle, isRecording: () => recording };
}
