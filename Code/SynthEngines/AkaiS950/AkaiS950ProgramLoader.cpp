/*
  AkaiS950ProgramLoader.cpp — aplica un programa de disco al motor S950.

  Reglas propias, todas comprobables:
   - un programa sin keygroups enteros se rechaza, no se lee a medias;
   - los 38 campos se leen por CODIGO con el catalogo, nunca por offset magico;
   - los nombres de sample se resuelven en el pool; si no estan, se CUENTAN;
   - el byte 18 se fija por bits, sin escribir el reservado 0xE2.
*/
#include "AkaiS950ProgramLoader.h"

#include <algorithm>
#include <array>
#include <string>
#include <vector>

namespace abd::synth::akai_s950
{
namespace
{
using abd::synth::DiskEntry;
using abd::synth::S950Disk;

bool fail(AkaiS950ProgramLoadReport* report, const char* msg) noexcept
{
    if (report != nullptr)
    {
        report->ok = false;
        report->error = msg;
    }
    return false;
}

/** El nombre de muestra esta en 10 bytes, con espacios de relleno. */
void readSampleName(const S950Disk& disk, const DiskEntry& program,
                    int keygroup, int offset, char* out, std::size_t capacity) noexcept
{
    std::size_t n = 0;
    for (int i = 0; i < abd::synth::keygroupNameSize && n + 1 < capacity; ++i)
    {
        std::size_t at = 0;
        if (!disk.keygroupByteAt(program, keygroup, offset + i, at))
            break;
        const unsigned char c = disk.bytes()[at];
        if (c == 0x00 || c == ' ')
        {
            if (n == 0) continue;
            break;
        }
        out[n++] = static_cast<char>(c);
    }
    out[n] = '\0';
}

int readPanel(const S950Disk& disk, const DiskEntry& program,
              int keygroup, const char* code) noexcept
{
    int value = 0;
    return disk.readField(program, keygroup, code, value) ? value : 0;
}
} // namespace

bool AkaiS950ProgramLoader::load(const S950Disk& disk, const DiskEntry& program,
                                 AkaiS950SoundEngine& engine,
                                 abd::rompler::RomplerWavePool* pool,
                                 std::string_view bankId,
                                 AkaiS950ProgramLoadReport* report)
{
    if (report != nullptr)
        *report = {};

    const int keygroups = disk.keygroupCount(program);
    if (program.type != 'P' || keygroups <= 0)
        return fail(report, "no es un programa S950 con keygroups enteros");
    if (keygroups > AkaiS950SoundEngine::kZoneCount)
        return fail(report, "el programa excede los 64 keygroups del contrato");

    engine.releaseActiveWaves();
    std::vector<abd::rompler::WaveHandle> handles;
    handles.reserve(static_cast<std::size_t>(keygroups) * 2);

    for (int kg = 0; kg < keygroups; ++kg)
    {
        // Los 38 campos. `paramIndex` es el unico mapa codigo -> ParamId.
        ParamArray params {};
        for (int i = 0; i < abd::synth::patchFieldCount; ++i)
        {
            const auto& field = abd::synth::patchFields[i];
            const int pi = paramIndex(field.code);
            if (pi < 0)
                continue;
            int value = 0;
            if (disk.readKeygroupField(program, kg, field, value))
                params[static_cast<std::size_t>(pi)] = static_cast<float>(value);
        }
        engine.setZoneParams(kg, params);
        engine.setZoneRange(kg,
            static_cast<int>(params[static_cast<std::size_t>(ParamId::LowKey)]),
            static_cast<int>(params[static_cast<std::size_t>(ParamId::HighKey)]),
            static_cast<int>(params[static_cast<std::size_t>(ParamId::VelocitySwitch)]));

        int flags = 0;
        if (readPanel(disk, program, kg, "constantPitch") != 0) flags |= 0x01;
        if (readPanel(disk, program, kg, "lfoDesync") != 0) flags |= 0x04;
        if (readPanel(disk, program, kg, "oneShot") != 0) flags |= 0x08;
        if (readPanel(disk, program, kg, "velocityReleaseOn") != 0) flags |= 0x10;
        engine.setZoneFlags(kg, flags);

        // El fine es 0..255 en 1/16 de semitono, no 0..99: aqui se convierte.
        for (int loud = 0; loud < 2; ++loud)
        {
            const int stride = loud ? abd::synth::keygroupZoneStride : 0;
            const int fine = readPanel(disk, program, kg,
                                       loud ? "loudFine" : "softFine");
            const int transpose = readPanel(disk, program, kg,
                                            loud ? "loudTranspose" : "softTranspose");
            const int filter = readPanel(disk, program, kg,
                                         loud ? "loudFilter" : "softFilter");
            const int loudness = readPanel(disk, program, kg,
                                           loud ? "loudLoudness" : "softLoudness");
            engine.setZoneVoiceShape(kg, loud != 0, fine * 100.0f / 16.0f,
                                     transpose, filter, static_cast<float>(loudness));

            char name[16] {};
            readSampleName(disk, program, kg,
                           abd::synth::keygroupNameOffset + stride, name, sizeof(name));
            if (name[0] == '\0' || pool == nullptr)
            {
                if (report != nullptr) ++report->wavesMissing;
                continue;
            }
            auto handle = pool->findHandle(bankId, name);
            if (handle == abd::rompler::kInvalidWaveHandle)
                handle = pool->findHandle("", name);
            if (handle == abd::rompler::kInvalidWaveHandle)
            {
                if (report != nullptr) ++report->wavesMissing;
                continue;
            }
            engine.setZoneWaveHandle(kg, loud != 0, handle);
            handles.push_back(handle);
            if (report != nullptr) ++report->wavesResolved;
        }
        if (report != nullptr) ++report->keygroupsLoaded;
    }

    engine.adoptWaveHandles(std::move(handles));
    if (report != nullptr)
    {
        report->ok = true;
        report->keygroupsSkipped = keygroups - report->keygroupsLoaded;
    }
    return true;
}

} // namespace abd::synth::akai_s950
