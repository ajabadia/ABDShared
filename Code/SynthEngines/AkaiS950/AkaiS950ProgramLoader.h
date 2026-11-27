/*
  AkaiS950ProgramLoader.h — puente entre una imagen de disco S900/S950 y el motor.

  Lee PROGRAMAS ('P') con `S950Disk`, que ya resuelve la cadena de bloques y las
  cuatro codificaciones de byte. No lee samples 12-bit: esos tienen que estar ya
  en el `RomplerWavePool` (convertidos por la ruta WAV existente). Decirlo aqui
  evita que un nombre de sample sin convertir se convierta en un sample mudo y
  nadie sepa por que.
*/
#pragma once

#include "AkaiS950SoundEngine.h"
#include "SynthCore/S950Disk.h"

#include <string_view>

namespace abd::synth::akai_s950
{

struct AkaiS950ProgramLoadReport
{
    bool ok {false};
    int keygroupsLoaded {0};
    int keygroupsSkipped {0};
    int wavesResolved {0};
    int wavesMissing {0};
    const char* error {nullptr};
};

class AkaiS950ProgramLoader
{
public:
    /**
       @param bankId  prefijo con el que los samples están registrados en el pool.
                      Se prueba primero `bankId` y despues el waveId suelto.
    */
    [[nodiscard]] static bool load(const abd::synth::S950Disk& disk,
                                   const abd::synth::DiskEntry& program,
                                   AkaiS950SoundEngine& engine,
                                   abd::rompler::RomplerWavePool* pool,
                                   std::string_view bankId,
                                   AkaiS950ProgramLoadReport* report = nullptr);
};

} // namespace abd::synth::akai_s950
