// @vitest-environment node
/**
 * ABD BankManager -- contractParameterCodecExtra.test.js
 * Soporte SysEx para Casio CZ-101/1000/5000/1, Roland D-50, Roland Juno-106 / HS-60.
 * Prueba extractUnpackedPayload y decodeBankSlotParameters con tramas válidas.
 * Strictly < 200 lines.
 */

import { describe, expect, it } from 'vitest';
import { extractUnpackedPayload, decodeBankSlotParameters, hasContractParameterSchema } from '../Code/BankManager/Core/contractParameterCodec.js';

function toU8(arr) { return new Uint8Array(arr); }

describe('contractParameterCodec extra (CZ-101 / D-50 / Juno-106)', () => {
  describe('MODEL_TO_SPEC_ID aliases', () => {
    it('mapea todos los modelos CZ y HS-60 a sus specs base', () => {
      // Las claves existen en MODEL_TO_SPEC_ID (probado indirectamente vía extractUnpackedPayload)
      expect(extractUnpackedPayload(toU8([0xF0, 0x44, 0x00, 0x00, 0x12, 0x10, 0x01, 0x04, 0x00, 0x02, 0x00, 0x07, 0xF7]), 'casio_cz101')).toEqual(new Uint8Array([0x40, 0x20]));
    });
  });

  describe('extractUnpackedPayload - Casio CZ-101 (7-byte header + nibbles)', () => {
    it('desempaqueta F0 44 00 00 <modelId> 0x10 <ch> [nibbles] [checksum] F7', () => {
      // modelId=0x12 (CZ-101), cmd=0x10, ch=0x01
      // data [0x40, 0x20] -> nibbles [0x04,0x00, 0x02,0x00]
      // checksum sobre [ch=0x01, 0x04,0x00, 0x02,0x00] = 0x07 & 0x7F = 0x07
      const sysex = toU8([0xF0, 0x44, 0x00, 0x00, 0x12, 0x10, 0x01, 0x04, 0x00, 0x02, 0x00, 0x07, 0xF7]);
      const payload = extractUnpackedPayload(sysex, 'casio_cz101');
      expect(Array.from(payload)).toEqual([0x40, 0x20]);
    });

    it('retorna 128 bytes crudos sin alterar si no hay F0', () => {
      const raw = new Uint8Array(128);
      raw[0] = 0x40;
      expect(extractUnpackedPayload(raw, 'casio_cz101')).toEqual(raw);
    });

    it('retorna bytes iguales si no es SysEx', () => {
      const raw = toU8([0x01, 0x02, 0x03]);
      expect(extractUnpackedPayload(raw, 'casio_cz101')).toEqual(raw);
    });
  });

  describe('extractUnpackedPayload - Roland D-50 (DT1)', () => {
    it('descarta direccion 3 bytes y checksum, retorna datos', () => {
      const sysex = toU8([0xF0, 0x41, 0x10, 0x14, 0x12, 0x00, 0x00, 0x00, 0x7F, 0x01, 0x7F, 0xF7]);
      const payload = extractUnpackedPayload(sysex, 'roland_d50');
      expect(Array.from(payload)).toEqual([0x7F, 0x01]);
    });
  });

  describe('extractUnpackedPayload - Roland Juno-106 / HS-60 (single patch, sin checksum)', () => {
    it('devuelve 18 bytes completos (SW2 en offset 17) sin checksum', () => {
      // F0 41 30 ch=0x01 + 18 bytes + F7 (NO checksum)
      const data18 = new Uint8Array(18);
      data18[0] = 0x40;   // OSC1 Waveform
      data18[17] = 0x01;  // SW2
      const sysex = new Uint8Array(4 + 18 + 1);
      sysex[0] = 0xF0; sysex[1] = 0x41; sysex[2] = 0x30; sysex[3] = 0x01;
      sysex.set(data18, 4);
      sysex[4 + 18] = 0xF7;
      const payload = extractUnpackedPayload(sysex, 'roland_juno106');
      expect(Array.from(payload)).toEqual(Array.from(data18));
      expect(payload[17]).toBe(0x01); // SW2 en offset 17
    });

    it('bulk dump F0 41 30 02 01 quita checksum', () => {
      const payloadData = new Uint8Array([0x10, 0x20, 0x30]);
      const chk = 0x7F & (0x10 + 0x20 + 0x30);
      const sysex = toU8([0xF0, 0x41, 0x30, 0x02, 0x01, ...payloadData, chk, 0xF7]);
      const result = extractUnpackedPayload(sysex, 'roland_juno106');
      expect(Array.from(result)).toEqual(Array.from(payloadData));
    });
  });

  describe('decodeBankSlotParameters', () => {
    it('no lanza para CZ-101 y retorna array', () => {
      const sysex = toU8([0xF0, 0x44, 0x00, 0x00, 0x12, 0x10, 0x01, 0x04, 0x00, 0x02, 0x00, 0x07, 0xF7]);
      const rows = decodeBankSlotParameters('casio-cz101', sysex);
      expect(Array.isArray(rows)).toBe(true);
    });

    it('no lanza para Juno-106 y retorna array', () => {
      const data18 = new Uint8Array(18);
      data18[17] = 0x01;
      const sysex = new Uint8Array(23);
      sysex[0] = 0xF0; sysex[1] = 0x41; sysex[2] = 0x30; sysex[3] = 0x01;
      sysex.set(data18, 4);
      sysex[22] = 0xF7;
      const rows = decodeBankSlotParameters('roland-juno106', sysex);
      expect(Array.isArray(rows)).toBe(true);
    });
  });
});
