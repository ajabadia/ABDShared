export interface HardwareIdentityEntry {
  hardwareId: string;
  displayName: string;
  manufacturer: string;
  model: string;
  aliases: string[];
  manufacturerIdHex: string;
  familyIdHex: string;
  modelIdHex: string;
  sysexHeaderHex: string;
  autoDetectSysEx: string;
  portNameMatches: string[];
  midiDefaultChannel: number;
  modelImage: string;
  brandLogo: string;
  manufacturerBytes: number[];
  familyBytes: number[];
  modelBytes: number[];
  headerBytes: number[];
}

export interface HardwareIdentityMatch {
  hardwareId: string;
  displayName: string;
  manufacturer: string;
  model: string;
  deviceId: number;
  midiChannel: number;
  isSysExVerified: boolean;
  confidence: number;
}

export declare function hexBytes(value: string | number[] | null | undefined): number[];
export declare function resolveHardwareId(idOrAlias: string | null | undefined): string | null;
export declare function getHardwareIdentity(idOrAlias: string | null | undefined): HardwareIdentityEntry | null;
export declare function listHardwareIdentityIds(): string[];
export declare function hardwareAliasesFor(idOrAlias: string | null | undefined): string[];
export declare function buildIdentityQueries(): string[];
export declare function matchHardwareIdentityReply(
  input: ArrayLike<number> | null | undefined,
  preferredIds?: string[]
): HardwareIdentityMatch | null;
