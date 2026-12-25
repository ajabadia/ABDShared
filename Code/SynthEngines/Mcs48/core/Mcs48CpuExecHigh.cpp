// Mcs48CpuExecHigh.cpp - Opcodes sueltos 0x80-0xFF del MCS-48.

#include "core/Mcs48Cpu.h"
#include "core/Mcs48CpuInternal.h"

namespace bdmcs48::core {
namespace {
using namespace detail;
}

void Mcs48Cpu::executeSingleHigh(std::uint8_t opcode) {
    switch (opcode) {
    case 0xe7: // RL A
        state_.accumulator = static_cast<std::uint8_t>((state_.accumulator << 1) | (state_.accumulator >> 7));
        burn(1);
        break;
    case 0xf7: // RLC A
    {
        const std::uint8_t newCarry = static_cast<std::uint8_t>(state_.accumulator & kCarryFlag);
        state_.accumulator = static_cast<std::uint8_t>((state_.accumulator << 1) | (state_.psw >> 7));
        state_.psw = static_cast<std::uint8_t>((state_.psw & ~kCarryFlag) | newCarry);
        burn(1);
        break;
    }
    case 0xc7: // MOV A,PSW
        state_.accumulator = static_cast<std::uint8_t>(state_.psw | 0x08);
        burn(1);
        break;
    case 0xd7: // MOV PSW,A (0xA7 NO es MOV PSW,A: es CPL C)
        state_.psw = static_cast<std::uint8_t>(state_.accumulator & ~0x08);
        updateRegisterBank();
        burn(1);
        break;
    case 0xa7: // CPL C
        state_.psw = static_cast<std::uint8_t>(state_.psw ^ kCarryFlag);
        burn(1);
        break;
    case 0x85: // CLR F0
        state_.psw = static_cast<std::uint8_t>(state_.psw & ~kF0Flag);
        burn(1);
        break;
    case 0x95: // CPL F0
        state_.psw = static_cast<std::uint8_t>(state_.psw ^ kF0Flag);
        burn(1);
        break;
    case 0x97: // CLR C
        state_.psw = static_cast<std::uint8_t>(state_.psw & ~kCarryFlag);
        burn(1);
        break;
    case 0xd3: // XRL A,#data
        executeXrl(fetchArgument());
        burn(2);
        break;

    // --- Puertos ----------------------------------------------------------
    case 0x88: // ORL BUS,#data
        if (bus_ != nullptr) {
            bus_->writeBus(static_cast<std::uint8_t>(bus_->readBus() | fetchArgument()));
        } else {
            (void)fetchArgument();
        }
        burn(2);
        break;
    case 0x89: // ORL P1,#data
        if (bus_ != nullptr) {
            bus_->writePort(1, static_cast<std::uint8_t>(bus_->readPort(1) | fetchArgument()));
        } else {
            (void)fetchArgument();
        }
        burn(2);
        break;
    case 0x8a: // ORL P2,#data
        if (bus_ != nullptr) {
            bus_->writePort(2, static_cast<std::uint8_t>(bus_->readPort(2) | fetchArgument()));
        } else {
            (void)fetchArgument();
        }
        burn(2);
        break;
    case 0x98: // ANL BUS,#data
        if (bus_ != nullptr) {
            bus_->writeBus(static_cast<std::uint8_t>(bus_->readBus() & fetchArgument()));
        } else {
            (void)fetchArgument();
        }
        burn(2);
        break;
    case 0x99: // ANL P1,#data
        if (bus_ != nullptr) {
            bus_->writePort(1, static_cast<std::uint8_t>(bus_->readPort(1) & fetchArgument()));
        } else {
            (void)fetchArgument();
        }
        burn(2);
        break;
    case 0x9a: // ANL P2,#data
        if (bus_ != nullptr) {
            bus_->writePort(2, static_cast<std::uint8_t>(bus_->readPort(2) & fetchArgument()));
        } else {
            (void)fetchArgument();
        }
        burn(2);
        break;
    case 0x83: // RET (no restaura el PSW)
        pullPc();
        burn(2);
        break;
    case 0x93: // RETR (restaura tambien el PSW)
        pullPcPsw();
        burn(2);
        break;
    case 0xc6: // JZ
        executeJcc(state_.accumulator == 0);
        burn(2);
        break;
    case 0x96: // JNZ
        executeJcc(state_.accumulator != 0);
        burn(2);
        break;
    case 0xf6: // JC
        executeJcc((state_.psw & kCarryFlag) != 0);
        burn(2);
        break;
    case 0xe6: // JNC
        executeJcc((state_.psw & kCarryFlag) == 0);
        burn(2);
        break;
    case 0xb6: // JF0
        executeJcc((state_.psw & kF0Flag) != 0);
        burn(2);
        break;
    case 0xa3: // MOVP A,@A
        state_.accumulator = program_.read(static_cast<std::uint16_t>((state_.pc & kPageMask) | state_.accumulator));
        burn(2);
        break;
    case 0xe3: // MOVP3 A,@A
        state_.accumulator = program_.read(static_cast<std::uint16_t>(0x300 | state_.accumulator));
        burn(2);
        break;
    case 0xb3: // JMPP @A
    {
        std::uint16_t page = static_cast<std::uint16_t>(state_.pc & kPageMask);
        const std::uint8_t target = program_.read(static_cast<std::uint16_t>(page | state_.accumulator));
        page = static_cast<std::uint16_t>(page & 0x0f00);
        state_.pc = static_cast<std::uint16_t>(page | target);
        burn(2);
        break;
    }

    // --- Banco de registros y banco de programa ---------------------------
    case 0xc5: // SEL RB0
        state_.psw = static_cast<std::uint8_t>(state_.psw & ~kBankFlag);
        updateRegisterBank();
        burn(1);
        break;
    case 0xd5: // SEL RB1
        state_.psw = static_cast<std::uint8_t>(state_.psw | kBankFlag);
        updateRegisterBank();
        burn(1);
        break;
    case 0xe5: // SEL MB0
        state_.bank = 0;
        burn(1);
        break;
    case 0xf5: // SEL MB1
        state_.bank = 1;
        burn(1);
        break;

    // --- Temporizador: contador modelado, interrupciones no ---------------
    default:
        raiseFault(CpuFault::IllegalOpcode,
                   "opcode " + toHex(opcode) + " no implementado en el subconjunto MCS-48");
        break;
    }
}

} // namespace bdmcs48::core
