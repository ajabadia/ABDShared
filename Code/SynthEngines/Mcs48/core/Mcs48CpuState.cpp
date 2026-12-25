// Mcs48CpuState.cpp - Estado, registros, RAM, pila y operaciones base del CPU.

#include <cstring>

#include "core/Mcs48Cpu.h"
#include "core/Mcs48CpuInternal.h"

namespace bdmcs48::core {
namespace {
using namespace detail;
}


Mcs48Cpu::Mcs48Cpu(ProgramMemory& program, PortBus* bus,
                     std::size_t ramSize, std::uint32_t clockHz,
                     std::uint32_t clocksPerCycle)
    : program_(program), bus_(bus),
      config_{ramSize, clockHz, clocksPerCycle} {
    if (config_.ramSize == 0 || config_.ramSize > 256) {
        config_.ramSize = 128;
    }
    ram_.assign(config_.ramSize, 0);
    reset();
}

void Mcs48Cpu::reset() {
    ram_.assign(config_.ramSize, 0);
    state_ = Mcs48State{};
    timer_.reset();
    stackDepth_ = 0;
    fault_ = CpuFault::None;
    std::memset(faultMessage_, 0, sizeof(faultMessage_));
}

void Mcs48Cpu::raiseFault(CpuFault fault, std::string_view message) {
    if (fault_ != CpuFault::None) {
        return; // se conserva el primer fallo: es el que explica la parada
    }
    fault_ = fault;
    const std::size_t len = message.size() < sizeof(faultMessage_) - 1 ? message.size() : sizeof(faultMessage_) - 1;
    if (len > 0) {
        std::memcpy(faultMessage_, message.data(), len);
    }
    faultMessage_[len] = '\0';
}

void Mcs48Cpu::raiseFault(CpuFault fault, const char* message) {
    raiseFault(fault, std::string_view(message != nullptr ? message : ""));
}

std::uint8_t Mcs48Cpu::fetch() {
    const std::uint16_t address = state_.pc;
    state_.pc = static_cast<std::uint16_t>(((state_.pc + 1) & kSequentialMask) |
                                          (state_.pc & kBankBit));
    return program_.read(address);
}

std::uint8_t Mcs48Cpu::fetchArgument() {
    return fetch();
}

std::uint8_t& Mcs48Cpu::registerRef(std::uint8_t index) {
    const std::uint8_t base = (state_.psw & kBankFlag) != 0 ? kRegisterBank1 : kRegisterBank0;
    const std::size_t address = static_cast<std::size_t>(base) + (index & 0x07);
    return ram_[address % ram_.size()];
}

std::uint8_t Mcs48Cpu::registerValue(std::uint8_t index) const {
    return const_cast<Mcs48Cpu*>(this)->registerRef(index);
}

std::uint8_t Mcs48Cpu::readRam(std::uint8_t address) const {
    return ram_[static_cast<std::size_t>(address) % ram_.size()];
}

void Mcs48Cpu::writeRam(std::uint8_t address, std::uint8_t value) {
    ram_[static_cast<std::size_t>(address) % ram_.size()] = value;
}

std::uint8_t Mcs48Cpu::readRegister(std::uint8_t index) const {
    return registerValue(index);
}

void Mcs48Cpu::writeRegister(std::uint8_t index, std::uint8_t value) {
    registerRef(index) = value;
}

void Mcs48Cpu::updateRegisterBank() {
    // El banco activo se deduce del PSW en cada acceso; no hay puntero cacheado.
}

void Mcs48Cpu::runCycles(std::uint64_t cycles) {
    const std::uint64_t target = state_.cycles + cycles;
    while (state_.cycles < target && fault_ == CpuFault::None) {
        step();
    }
}

void Mcs48Cpu::step() {
    if (fault_ != CpuFault::None) {
        return;
    }
    const std::uint8_t opcode = fetch();
    execute(opcode);
}

void Mcs48Cpu::executeJmp(std::uint16_t address) {
    // El bit A11 lo aporta el flip-flop de banco (SEL MB0/MB1) SOLO aqui.
    const std::uint16_t bankBit = state_.bank != 0 ? kBankBit : 0;
    state_.pc = static_cast<std::uint16_t>(address | bankBit);
}

void Mcs48Cpu::executeJcc(bool condition) {
    // Los saltos condicionales conservan la pagina actual (PC bits 8-11):
    // NO cambian de banco aunque el flip-flop A11 valga 1.
    const std::uint16_t page = static_cast<std::uint16_t>(state_.pc & kPageMask);
    const std::uint8_t offset = fetchArgument();
    if (condition) {
        state_.pc = static_cast<std::uint16_t>(page | offset);
    }
}

void Mcs48Cpu::pushPcPsw() {
    if (stackDepth_ >= kStackLevels) {
        // El hardware real no lo detecta: el puntero de 3 bits da la vuelta y
        // sobrescribe el nivel mas antiguo. Un CALL con la pila llena es un
        // error de firmware y aqui se detiene la CPU.
        raiseFault(CpuFault::StackOverflow, "CALL con los 8 niveles de pila ocupados");
        return;
    }
    const std::uint8_t sp = static_cast<std::uint8_t>(state_.psw & 0x07);
    writeRam(static_cast<std::uint8_t>(kStackBase + 2 * sp), static_cast<std::uint8_t>(state_.pc & 0xff));
    writeRam(static_cast<std::uint8_t>(kStackBase + 2 * sp + 1),
             static_cast<std::uint8_t>(((state_.pc >> 8) & 0x0f) | (state_.psw & 0xf0)));
    state_.psw = static_cast<std::uint8_t>((state_.psw & 0xf0) | ((sp + 1) & 0x07));
    ++stackDepth_;
}

void Mcs48Cpu::pullPc() {
    if (stackDepth_ == 0) {
        raiseFault(CpuFault::StackUnderflow, "RET sin ningun retorno pendiente en la pila");
        return;
    }
    const std::uint8_t sp = static_cast<std::uint8_t>((state_.psw - 1) & 0x07);
    std::uint16_t pc = readRam(static_cast<std::uint8_t>(kStackBase + 2 * sp));
    pc = static_cast<std::uint16_t>(pc | (readRam(static_cast<std::uint8_t>(kStackBase + 2 * sp + 1)) << 8));
    state_.pc = static_cast<std::uint16_t>(pc & kAddressMask);
    state_.psw = static_cast<std::uint8_t>((state_.psw & 0xf0) | sp);
    --stackDepth_;
}

void Mcs48Cpu::pullPcPsw() {
    if (stackDepth_ == 0) {
        raiseFault(CpuFault::StackUnderflow, "RETR sin ningun retorno pendiente en la pila");
        return;
    }
    const std::uint8_t sp = static_cast<std::uint8_t>((state_.psw - 1) & 0x07);
    std::uint16_t pc = readRam(static_cast<std::uint8_t>(kStackBase + 2 * sp));
    pc = static_cast<std::uint16_t>(pc | (readRam(static_cast<std::uint8_t>(kStackBase + 2 * sp + 1)) << 8));
    state_.psw = static_cast<std::uint8_t>(((pc >> 8) & 0xf0) | sp);
    state_.pc = static_cast<std::uint16_t>(pc & kAddressMask);
    --stackDepth_;
}

void Mcs48Cpu::executeCall(std::uint16_t address) {
    pushPcPsw();
    executeJmp(address);
}

void Mcs48Cpu::executeAdd(std::uint8_t value) {
    const std::uint16_t temp = static_cast<std::uint16_t>(state_.accumulator + value);
    const std::uint16_t temp4 = static_cast<std::uint16_t>((state_.accumulator & 0x0f) + (value & 0x0f));
    state_.psw = static_cast<std::uint8_t>(state_.psw & ~(kCarryFlag | kAuxCarryFlag));
    state_.psw = static_cast<std::uint8_t>(state_.psw | ((temp4 << 2) & kAuxCarryFlag));
    state_.psw = static_cast<std::uint8_t>(state_.psw | ((temp >> 1) & kCarryFlag));
    state_.accumulator = static_cast<std::uint8_t>(temp & 0xff);
}

void Mcs48Cpu::executeAddc(std::uint8_t value) {
    const std::uint8_t carryIn = static_cast<std::uint8_t>((state_.psw & kCarryFlag) >> 7);
    const std::uint16_t temp = static_cast<std::uint16_t>(state_.accumulator + value + carryIn);
    const std::uint16_t temp4 = static_cast<std::uint16_t>((state_.accumulator & 0x0f) + (value & 0x0f) + carryIn);
    state_.psw = static_cast<std::uint8_t>(state_.psw & ~(kCarryFlag | kAuxCarryFlag));
    state_.psw = static_cast<std::uint8_t>(state_.psw | ((temp4 << 2) & kAuxCarryFlag));
    state_.psw = static_cast<std::uint8_t>(state_.psw | ((temp >> 1) & kCarryFlag));
    state_.accumulator = static_cast<std::uint8_t>(temp & 0xff);
}

void Mcs48Cpu::executeAnl(std::uint8_t value) {
    state_.accumulator = static_cast<std::uint8_t>(state_.accumulator & value);
}

void Mcs48Cpu::executeOrl(std::uint8_t value) {
    state_.accumulator = static_cast<std::uint8_t>(state_.accumulator | value);
}

void Mcs48Cpu::executeXrl(std::uint8_t value) {
    state_.accumulator = static_cast<std::uint8_t>(state_.accumulator ^ value);
}


void Mcs48Cpu::burn(std::uint64_t cycles) {
    // Cada ciclo de maquina hace avanzar el prescaler del temporizador.
    state_.cycles += cycles;
    for (std::uint64_t i = 0; i < cycles; ++i) {
        timer_.tick();
    }
}

} // namespace bdmcs48::core
