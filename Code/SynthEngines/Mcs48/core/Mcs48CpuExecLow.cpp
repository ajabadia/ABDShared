// Mcs48CpuExecLow.cpp - Opcodes sueltos 0x00-0x7F del MCS-48.

#include "core/Mcs48Cpu.h"
#include "core/Mcs48CpuInternal.h"

namespace bdmcs48::core {
namespace {
using namespace detail;
}

void Mcs48Cpu::executeSingleLow(std::uint8_t opcode) {
    switch (opcode) {
    case 0x00: // NOP
        burn(1);
        break;
    case 0x07: // DEC A
        state_.accumulator = static_cast<std::uint8_t>(state_.accumulator - 1);
        burn(1);
        break;
    case 0x17: // INC A
        state_.accumulator = static_cast<std::uint8_t>(state_.accumulator + 1);
        burn(1);
        break;
    case 0x27: // CLR A
        state_.accumulator = 0;
        burn(1);
        break;
    case 0x37: // CPL A
        state_.accumulator = static_cast<std::uint8_t>(state_.accumulator ^ 0xff);
        burn(1);
        break;
    case 0x47: // SWAP A
        state_.accumulator = static_cast<std::uint8_t>((state_.accumulator >> 4) |
                                                       (state_.accumulator << 4));
        burn(1);
        break;
    case 0x57: // DA A
        if ((state_.accumulator & 0x0f) > 0x09 || (state_.psw & kAuxCarryFlag) != 0) {
            if (state_.accumulator > 0xf9) {
                state_.psw = static_cast<std::uint8_t>(state_.psw | kCarryFlag);
            }
            state_.accumulator = static_cast<std::uint8_t>(state_.accumulator + 0x06);
        }
        if ((state_.accumulator & 0xf0) > 0x90 || (state_.psw & kCarryFlag) != 0) {
            state_.accumulator = static_cast<std::uint8_t>(state_.accumulator + 0x60);
            state_.psw = static_cast<std::uint8_t>(state_.psw | kCarryFlag);
        }
        burn(1);
        break;
    case 0x67: // RRC A
    {
        const std::uint8_t newCarry = static_cast<std::uint8_t>((state_.accumulator << 7) & kCarryFlag);
        state_.accumulator = static_cast<std::uint8_t>((state_.accumulator >> 1) |
                                                       (state_.psw & kCarryFlag));
        state_.psw = static_cast<std::uint8_t>((state_.psw & ~kCarryFlag) | newCarry);
        burn(1);
        break;
    }
    case 0x77: // RR A
        state_.accumulator = static_cast<std::uint8_t>((state_.accumulator >> 1) | (state_.accumulator << 7));
        burn(1);
        break;
    case 0x42: // MOV A,T
        state_.accumulator = timer_.counter();
        burn(1);
        break;
    case 0x62: // MOV T,A
        timer_.setCounter(state_.accumulator);
        burn(1);
        break;
    case 0x45: // STRT CNT
        timer_.startCounter();
        burn(1);
        break;
    case 0x55: // STRT T
        timer_.startTimer();
        burn(1);
        break;
    case 0x65: // STOP TCNT
        timer_.stop();
        burn(1);
        break;
    case 0x03: // ADD A,#data
        executeAdd(fetchArgument());
        burn(2);
        break;
    case 0x13: // ADC A,#data
        executeAddc(fetchArgument());
        burn(2);
        break;
    case 0x23: // MOV A,#data
        state_.accumulator = fetchArgument();
        burn(2);
        break;
    case 0x43: // ORL A,#data
        executeOrl(fetchArgument());
        burn(2);
        break;
    case 0x53: // ANL A,#data
        executeAnl(fetchArgument());
        burn(2);
        break;
    case 0x02: // OUTL BUS,A
        if (bus_ != nullptr) {
            bus_->writeBus(state_.accumulator);
        }
        burn(2);
        break;
    case 0x08: // INS A,BUS
        state_.accumulator = bus_ != nullptr ? bus_->readBus() : 0xff;
        burn(2);
        break;
    case 0x09: // IN A,P1
        state_.accumulator = bus_ != nullptr ? bus_->readPort(1) : 0xff;
        burn(2);
        break;
    case 0x0a: // IN A,P2
        state_.accumulator = bus_ != nullptr ? bus_->readPort(2) : 0xff;
        burn(2);
        break;
    case 0x39: // OUTL P1,A
        if (bus_ != nullptr) {
            bus_->writePort(1, state_.accumulator);
        }
        burn(2);
        break;
    case 0x3a: // OUTL P2,A
        if (bus_ != nullptr) {
            bus_->writePort(2, state_.accumulator);
        }
        burn(2);
        break;
    default:
        raiseFault(CpuFault::IllegalOpcode,
                   "opcode " + toHex(opcode) + " no implementado en el subconjunto MCS-48");
        break;
    }
}

} // namespace bdmcs48::core
