// ─────────────────────────────────────────────────────────
// @abdsynths/shared — CUE sheet track map for .bin + .cue Akai CD images
//
// A CUE sheet is plain text: TRACK lines declare the sector format and INDEX
// lines give MM:SS:FF positions in the matching .bin. Positions are turned into
// byte ranges with the declared sector size, and each track ends where the next
// track's first index begins. The sheet format is public and needs no parser
// library, so nothing here is derived from third-party code.
// ─────────────────────────────────────────────────────────

export type AkaiCueMode = 'audio' | 'mode1' | 'mode2';

export interface AkaiCueTrack {
  number: number;
  mode: AkaiCueMode;
  sectorSize: number;
  startByte: number;
  endByte: number;
}

interface CueTrackFormat {
  mode: AkaiCueMode;
  sectorSize: number;
}

const TRACK_FORMATS: Readonly<Record<string, CueTrackFormat>> = {
  AUDIO: { mode: 'audio', sectorSize: 2352 },
  'MODE1/2048': { mode: 'mode1', sectorSize: 2048 },
  'MODE1/2352': { mode: 'mode1', sectorSize: 2352 },
  'MODE2/2048': { mode: 'mode2', sectorSize: 2048 },
  'MODE2/2336': { mode: 'mode2', sectorSize: 2336 },
  'MODE2/2352': { mode: 'mode2', sectorSize: 2352 },
  'CDI/2336': { mode: 'mode2', sectorSize: 2336 },
  'CDI/2352': { mode: 'mode2', sectorSize: 2352 },
};

interface ParsedTrack extends CueTrackFormat {
  number: number;
  index0: number | null;
  index1: number | null;
}

function msfToSectors(text: string): number | null {
  const match = /^(\d+):(\d{1,2}):(\d{1,2})$/.exec(text.trim());
  if (!match) return null;
  const minutes = Number(match[1]);
  const seconds = Number(match[2]);
  const frames = Number(match[3]);
  if (seconds > 59 || frames > 74) return null;
  return (minutes * 60 + seconds) * 75 + frames;
}

export function looksAkaiCueSheet(text: string): boolean {
  return /^\s*FILE\s+/im.test(text) && /^\s*TRACK\s+\d+/im.test(text);
}

/**
 * Maps every track of a BIN+CUE pair to a byte range in the .bin. Returns null
 * when the sheet declares no data track, no usable index, or mixes sector
 * sizes (a single .bin can only have one stride).
 */
export function readAkaiCueTracks(text: string, byteLength: number): AkaiCueTrack[] | null {
  const parsed: ParsedTrack[] = [];

  for (const line of text.split(/\r?\n/)) {
    const track = /^\s*TRACK\s+(\d+)\s+(\S+)/i.exec(line);
    if (track) {
      const format = TRACK_FORMATS[track[2].toUpperCase()];
      if (!format) return null;
      parsed.push({ ...format, number: Number(track[1]), index0: null, index1: null });
      continue;
    }
    const index = /^\s*INDEX\s+(\d+)\s+([\d:]+)/i.exec(line);
    if (!index || parsed.length === 0) continue;
    const sectors = msfToSectors(index[2]);
    if (sectors === null) continue;
    const last = parsed[parsed.length - 1];
    if (index[1] === '00') last.index0 = sectors;
    else if (index[1] === '01') last.index1 = sectors;
  }

  const firstData = parsed.find((track) => track.mode !== 'audio');
  if (!firstData) return null;
  const stride = firstData.sectorSize;
  const totalSectors = Math.floor(byteLength / stride);
  const tracks: AkaiCueTrack[] = [];

  for (let i = 0; i < parsed.length; i++) {
    const track = parsed[i];
    if (track.sectorSize !== stride) return null;
    const start = track.index1 ?? track.index0;
    if (start === null) continue;

    let end = totalSectors;
    for (let next = i + 1; next < parsed.length; next++) {
      const boundary = parsed[next].index0 ?? parsed[next].index1;
      if (boundary !== null) {
        end = boundary;
        break;
      }
    }

    const startByte = start * stride;
    const endByte = Math.min(end * stride, byteLength);
    if (endByte <= startByte) continue;
    tracks.push({
      number: track.number,
      mode: track.mode,
      sectorSize: track.sectorSize,
      startByte,
      endByte,
    });
  }

  return tracks.length > 0 ? tracks : null;
}
