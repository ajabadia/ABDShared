// Mcs48CpuExecShared.cpp - Opcodes del MCS-48 que comparten cuerpo.
//
// JMP/CALL/Jcc/port-branch se decodifican por familias, no por opcode
// individual; cada familia cubre opcodes de varias columnas.

#include "core/Mcs48Cpu.h"
#include "core/Mcs48CpuInternal.h"

namespace bdmcs48::core {
namespace {
using namespace detail;
}

bool Mcs48Cpu::dispatchShared(std::uint8_t opcode) {
    switch (opcode) {
    case 0x05: // EN I
    case 0x15: // DIS I
        // Sin modelo de interrupciones, habilitarlas o deshabilitarlas no
        // puede simularse: se avisa en lugar de fingir que se ha hecho.
        raiseFault(CpuFault::UnsupportedFeature,
                   "las interrupciones del MCS-48 no estan implementadas (opcode " +
                       toHex(opcode) + ")");
        return true;

    // --- Acumulador y registros ------------------------------------------
    case 0xa5: // CLR F1 (sin pin F1 en v1)
    case 0xb5: // CPL F1
        burn(1);
        return true;

    // --- Registros indirectos --------------------------------------------
    case 0x10: // INC @R0
    case 0x11: // INC @R1
    {
        const std::uint8_t index = static_cast<std::uint8_t>(opcode & 0x01);
        const std::uint8_t address = readRegister(index);
        writeRam(address, static_cast<std::uint8_t>(readRam(address) + 1));
        burn(1);
        return true;
    }
    case 0x20: // XCH A,@R0
    case 0x21: // XCH A,@R1
    {
        const std::uint8_t address = readRegister(static_cast<std::uint8_t>(opcode & 0x01));
        const std::uint8_t tmp = state_.accumulator;
        state_.accumulator = readRam(address);
        writeRam(address, tmp);
        burn(1);
        return true;
    }
    case 0x30: // XCHD A,@R0
    case 0x31: // XCHD A,@R1
    {
        const std::uint8_t address = readRegister(static_cast<std::uint8_t>(opcode & 0x01));
        const std::uint8_t oldRam = readRam(address);
        writeRam(address, static_cast<std::uint8_t>((oldRam & 0xf0) | (state_.accumulator & 0x0f)));
        state_.accumulator = static_cast<std::uint8_t>((state_.accumulator & 0xf0) | (oldRam & 0x0f));
        burn(1);
        return true;
    }
    case 0x40: // ORL A,@R0
    case 0x41: // ORL A,@R1
        executeOrl(readRam(readRegister(static_cast<std::uint8_t>(opcode & 0x01))));
        burn(1);
        return true;
    case 0x50: // ANL A,@R0
    case 0x51: // ANL A,@R1
        executeAnl(readRam(readRegister(static_cast<std::uint8_t>(opcode & 0x01))));
        burn(1);
        return true;
    case 0x60: // ADD A,@R0
    case 0x61: // ADD A,@R1
        executeAdd(readRam(readRegister(static_cast<std::uint8_t>(opcode & 0x01))));
        burn(1);
        return true;
    case 0x70: // ADC A,@R0
    case 0x71: // ADC A,@R1
        executeAddc(readRam(readRegister(static_cast<std::uint8_t>(opcode & 0x01))));
        burn(1);
        return true;
    case 0xa0: // MOV @R0,A
    case 0xa1: // MOV @R1,A
        writeRam(readRegister(static_cast<std::uint8_t>(opcode & 0x01)), state_.accumulator);
        burn(1);
        return true;
    case 0xb0: // MOV @R0,#data
    case 0xb1: // MOV @R1,#data
        writeRam(readRegister(static_cast<std::uint8_t>(opcode & 0x01)), fetchArgument());
        burn(2);
        return true;
    case 0xd0: // XRL A,@R0
    case 0xd1: // XRL A,@R1
        executeXrl(readRam(readRegister(static_cast<std::uint8_t>(opcode & 0x01))));
        burn(1);
        return true;
    case 0xf0: // MOV A,@R0
    case 0xf1: // MOV A,@R1
        state_.accumulator = readRam(readRegister(static_cast<std::uint8_t>(opcode & 0x01)));
        burn(1);
        return true;
    case 0x80: // MOVX A,@R0
    case 0x81: // MOVX A,@R1
        state_.accumulator = bus_ != nullptr
                                 ? bus_->readExternal(readRegister(static_cast<std::uint8_t>(opcode & 0x01)))
                                 : 0xff;
        burn(2);
        return true;
    case 0x90: // MOVX @R0,A
    case 0x91: // MOVX @R1,A
        if (bus_ != nullptr) {
            bus_->writeExternal(readRegister(static_cast<std::uint8_t>(opcode & 0x01)), state_.accumulator);
        }
        burn(2);
        return true;

    // --- Aritmetica inmediata ---------------------------------------------
    case 0x0c: // MOV A,P4
    case 0x0d: // MOV A,P5
    case 0x0e: // MOV A,P6
    case 0x0f: // MOV A,P7
        state_.accumulator = bus_ != nullptr ? bus_->readPort(static_cast<std::uint8_t>(opcode - 0x08)) : 0xff;
        burn(2);
        return true;
    case 0x3c: // MOV P4,A
    case 0x3d: // MOV P5,A
    case 0x3e: // MOV P6,A
    case 0x3f: // MOV P7,A
        if (bus_ != nullptr) {
            bus_->writePort(static_cast<std::uint8_t>(opcode - 0x38), state_.accumulator);
        }
        burn(2);
        return true;
    case 0x8c: // ORLD P4,A
    case 0x8d: // ORLD P5,A
    case 0x8e: // ORLD P6,A
    case 0x8f: // ORLD P7,A
        if (bus_ != nullptr) {
            const std::uint8_t port = static_cast<std::uint8_t>(opcode - 0x88);
            bus_->writePort(port, static_cast<std::uint8_t>(bus_->readPort(port) | state_.accumulator));
        }
        burn(2);
        return true;
    case 0x9c: // ANLD P4,A
    case 0x9d: // ANLD P5,A
    case 0x9e: // ANLD P6,A
    case 0x9f: // ANLD P7,A
        if (bus_ != nullptr) {
            const std::uint8_t port = static_cast<std::uint8_t>(opcode - 0x98);
            bus_->writePort(port, static_cast<std::uint8_t>(bus_->readPort(port) & state_.accumulator));
        }
        burn(2);
        return true;

    // --- Saltos ------------------------------------------------------------
    case 0x04: // JMP 0
    case 0x24: // JMP 1
    case 0x44: // JMP 2
    case 0x64: // JMP 3
    case 0x84: // JMP 4
    case 0xa4: // JMP 5
    case 0xc4: // JMP 6
    case 0xe4: // JMP 7
        executeJmp(static_cast<std::uint16_t>(((opcode - 0x04) / 0x20) * 0x100 + fetchArgument()));
        burn(2);
        return true;
    case 0x14: // CALL 0
    case 0x34: // CALL 1
    case 0x54: // CALL 2
    case 0x74: // CALL 3
    case 0x94: // CALL 4
    case 0xb4: // CALL 5
    case 0xd4: // CALL 6
    case 0xf4: // CALL 7
        executeCall(static_cast<std::uint16_t>(((opcode - 0x14) / 0x20) * 0x100 + fetchArgument()));
        burn(2);
        return true;
    case 0x12: // JB0
    case 0x32: // JB1
    case 0x52: // JB2
    case 0x72: // JB3
    case 0x92: // JB4
    case 0xb2: // JB5
    case 0xd2: // JB6
    case 0xf2: // JB7
    {
        const std::uint8_t mask = static_cast<std::uint8_t>(1u << ((opcode - 0x12) / 0x20));
        executeJcc((state_.accumulator & mask) != 0);
        burn(2);
        return true;
    }
    case 0x76: // JF1 (sin pin F1 en v1: nunca se cumple)
    case 0x36: // JT 0 (sin pin de test en v1: nunca se cumple)
    case 0x56: // JT 1
        executeJcc(false);
        burn(2);
        return true;
    case 0x26: // JNT 0 (sin pin de test en v1: el pin esta a 0, se cumple)
    case 0x46: // JNT 1
        executeJcc(true);
        burn(2);
        return true;
    case 0x25: // EN TCNTI
    case 0x35: // DIS TCNTI
    case 0x75: // ENT0 CLK
    case 0x86: // JNI
    case 0x16: // JTF (saltaria segun el flag TF de Mcs48Timer)
        // El contador y su flag existen, pero despachar una interrupcion o
        // saltar por el flag exige el modelo de interrupciones, que no esta
        // implementado. Fallar aqui evita que el firmware crea que ha
        // consultado el flag cuando no lo ha hecho.
        raiseFault(CpuFault::UnsupportedFeature,
                   "las interrupciones del temporizador no estan implementadas (opcode " +
                       toHex(opcode) + ")");
        return true;

    default:
        // No es una familia compartida: lo resuelven los opcodes sueltos.
        return false;
    }
}

} // namespace bdmcs48::core
