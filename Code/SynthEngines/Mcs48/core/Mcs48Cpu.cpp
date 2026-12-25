// Mcs48Cpu.cpp - Despacho de ejecucion del nucleo MCS-48.
//
// Los atajos por rango (registros y ALU) viven aqui; las familias de opcodes
// y los opcodes sueltos se reparten en Mcs48CpuExec*.

#include "core/Mcs48Cpu.h"
#include "core/Mcs48CpuInternal.h"

namespace bdmcs48::core {
namespace {
using namespace detail;
}

void Mcs48Cpu::execute(std::uint8_t opcode) {
    // --- Familias contiguas Rn --------------------------------------------
    if (opcode >= 0x18 && opcode <= 0x1f) { // INC R0..R7
        writeRegister(static_cast<std::uint8_t>(opcode - 0x18),
                      static_cast<std::uint8_t>(readRegister(static_cast<std::uint8_t>(opcode - 0x18)) + 1));
        burn(1);
        return;
    }
    if (opcode >= 0x28 && opcode <= 0x2f) { // XCH A,R0..R7
        std::uint8_t& reg = registerRef(static_cast<std::uint8_t>(opcode - 0x28));
        const std::uint8_t tmp = state_.accumulator;
        state_.accumulator = reg;
        reg = tmp;
        burn(1);
        return;
    }
    if (opcode >= 0x48 && opcode <= 0x4f) { // ORL A,R0..R7
        executeOrl(readRegister(static_cast<std::uint8_t>(opcode - 0x48)));
        burn(1);
        return;
    }
    if (opcode >= 0x58 && opcode <= 0x5f) { // ANL A,R0..R7
        executeAnl(readRegister(static_cast<std::uint8_t>(opcode - 0x58)));
        burn(1);
        return;
    }
    if (opcode >= 0x68 && opcode <= 0x6f) { // ADD A,R0..R7
        executeAdd(readRegister(static_cast<std::uint8_t>(opcode - 0x68)));
        burn(1);
        return;
    }
    if (opcode >= 0x78 && opcode <= 0x7f) { // ADC A,R0..R7
        executeAddc(readRegister(static_cast<std::uint8_t>(opcode - 0x78)));
        burn(1);
        return;
    }
    if (opcode >= 0xa8 && opcode <= 0xaf) { // MOV Rn,A
        writeRegister(static_cast<std::uint8_t>(opcode - 0xa8), state_.accumulator);
        burn(1);
        return;
    }
    if (opcode >= 0xb8 && opcode <= 0xbf) { // MOV Rn,#data
        writeRegister(static_cast<std::uint8_t>(opcode - 0xb8), fetchArgument());
        burn(2);
        return;
    }
    if (opcode >= 0xc8 && opcode <= 0xcf) { // DEC R0..R7
        writeRegister(static_cast<std::uint8_t>(opcode - 0xc8),
                      static_cast<std::uint8_t>(readRegister(static_cast<std::uint8_t>(opcode - 0xc8)) - 1));
        burn(1);
        return;
    }
    if (opcode >= 0xd8 && opcode <= 0xdf) { // XRL A,R0..R7
        executeXrl(readRegister(static_cast<std::uint8_t>(opcode - 0xd8)));
        burn(1);
        return;
    }
    if (opcode >= 0xe8 && opcode <= 0xef) { // DJNZ R0..R7
        const std::uint8_t index = static_cast<std::uint8_t>(opcode - 0xe8);
        writeRegister(index, static_cast<std::uint8_t>(readRegister(index) - 1));
        executeJcc(readRegister(index) != 0);
        burn(2);
        return;
    }
    if (opcode >= 0xf8 && opcode <= 0xff) { // MOV A,R0..R7
        state_.accumulator = readRegister(static_cast<std::uint8_t>(opcode - 0xf8));
        burn(1);
        return;
    }

    if (dispatchShared(opcode)) {
        return;
    }
    if (opcode < 0x80) {
        executeSingleLow(opcode);
        return;
    }
    executeSingleHigh(opcode);
}

} // namespace bdmcs48::core
