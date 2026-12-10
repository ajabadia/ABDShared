/**
 * @file typedErrors.js
 * @brief Errores tipados para SysEx, MIDI e importación de patches/bancos en WebUI.
 */

export const ERROR_CODES = Object.freeze({
  SYSEX_NO_PORT: 'SYSEX_NO_PORT',
  SYSEX_TIMEOUT: 'SYSEX_TIMEOUT',
  SYSEX_UNKNOWN_DUMP_TYPE: 'SYSEX_UNKNOWN_DUMP_TYPE',
  SYSEX_MALFORMED_RESPONSE: 'SYSEX_MALFORMED_RESPONSE',
  MIDI_NO_ACCESS: 'MIDI_NO_ACCESS',
  MIDI_NO_OUTPUT: 'MIDI_NO_OUTPUT',
  MIDI_RECONNECT_FAILED: 'MIDI_RECONNECT_FAILED',
  IMPORT_INVALID_JSON: 'IMPORT_INVALID_JSON',
  IMPORT_UNSUPPORTED_FORMAT: 'IMPORT_UNSUPPORTED_FORMAT',
  IMPORT_REJECTED: 'IMPORT_REJECTED',
});

export class ABDError extends Error {
  constructor(code, message, context = null) {
    super(message || code);
    this.name = this.constructor.name;
    this.code = String(code || 'GENERIC_ERROR');
    this.category = 'generic';
    this.context = context == null ? null : context;
    this.timestamp = Date.now();
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }

  toJSON() {
    return {
      name: this.name,
      category: this.category,
      code: this.code,
      message: this.message,
      context: this.context,
      timestamp: this.timestamp,
    };
  }

  toString() {
    return `[${this.category}] ${this.code}: ${this.message}`;
  }
}

export class SysExError extends ABDError {
  constructor(code, message, context = null) {
    super(code, message, context);
    this.category = 'sysex';
  }
}

export class MidiError extends ABDError {
  constructor(code, message, context = null) {
    super(code, message, context);
    this.category = 'midi';
  }
}

export class PatchImportError extends ABDError {
  constructor(code, message, context = null) {
    super(code, message, context);
    this.category = 'import';
  }
}

export function asTypedError(err, category = 'generic', code = null) {
  if (err instanceof ABDError) return err;
  const message = err && typeof err === 'object' && 'message' in err ? String(err.message) : String(err ?? 'Unknown error');
  const resolvedCode = code || (
    category === 'sysex' ? ERROR_CODES.SYSEX_MALFORMED_RESPONSE
      : category === 'midi' ? ERROR_CODES.MIDI_NO_ACCESS
        : category === 'import' ? ERROR_CODES.IMPORT_INVALID_JSON
          : 'GENERIC_ERROR'
  );
  if (category === 'sysex') return new SysExError(resolvedCode, message, { cause: err });
  if (category === 'midi') return new MidiError(resolvedCode, message, { cause: err });
  if (category === 'import') return new PatchImportError(resolvedCode, message, { cause: err });
  return new ABDError(resolvedCode, message, { cause: err });
}
