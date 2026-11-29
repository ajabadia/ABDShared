#include "EmuEosCordRouter.h"

#include <algorithm>

namespace abd::eos
{
namespace
{

float velocityValue(int velocity) noexcept
{
    return 2.0f * static_cast<float>(std::clamp(velocity, 1, 127) - 1) / 126.0f - 1.0f;
}

float keyValue(int note) noexcept
{
    return 2.0f * static_cast<float>(std::clamp(note, 0, 127)) / 127.0f - 1.0f;
}

float sourceValue(int source, int velocity, int note) noexcept
{
    switch (source)
    {
        case kSourceVelocity: return velocityValue(velocity);
        case kSourceKey: return keyValue(note);
        case kSourceInvVelocity: return -velocityValue(velocity);
        // Leyes propias derivadas de la única señal disponible en el corte.
        case kSourceReleaseVelocity: return -0.5f * velocityValue(velocity);
        case kSourceGate: return 1.0f;
        case kSourceKeyGlide: return keyValue(note) * 0.5f;
        // Declarados en la matriz pero sin señal en el corte: cero explícito,
        // no una medición. Requieren controladores o estado que no publicamos.
        default: return 0.0f;
    }
}

/** Escala propia por destino. Los cinco primeros conservan la ley anterior;
 *  los demás son normalizados porque el manual no da curva interna. */
float destinationScale(int destination) noexcept
{
    switch (destination)
    {
        case kDestFilterFreq: return 2.0f;
        case kDestFilterRes: return 0.3f;
        case kDestPitch:
        case kDestFinePitch:
        case kDestCoarsePitch: return 100.0f;
        case kDestLevel: return 12.0f;
        case kDestPan: return 50.0f;
        default: return 1.0f;
    }
}

} // namespace

EosModResult routeEosCords(const EosCord* cords, int count, int velocity, int note) noexcept
{
    EosModResult out {};
    if (cords == nullptr || count <= 0) return out;

    for (int i = 0; i < count; ++i)
    {
        const auto& cord = cords[i];
        const float amount = std::clamp(cord.amount, -1.0f, 1.0f);
        if (amount == 0.0f) continue;
        const float value = sourceValue(cord.source, velocity, note);
        if (value == 0.0f) continue;
        const float signedAmount = amount * value;

        if (cord.destination > kDestOff && cord.destination <= kMaxDocumentedCordDestination)
            out.documented[cord.destination] += signedAmount * destinationScale(cord.destination);

        switch (cord.destination)
        {
            case kDestFilterFreq: out.cutoffStops += signedAmount * 2.0f; break;
            case kDestFilterRes: out.resonance += signedAmount * 0.3f; break;
            case kDestPitch: out.pitchCents += signedAmount * 100.0f; break;
            case kDestLevel: out.levelDb += signedAmount * 12.0f; break;
            case kDestPan: out.pan += signedAmount * 50.0f; break;
            default: break; // documentado, pero no aplicado por el motor del corte
        }
    }

    out.cutoffStops = std::clamp(out.cutoffStops, -4.0f, 4.0f);
    out.resonance = std::clamp(out.resonance, -0.5f, 0.5f);
    out.pitchCents = std::clamp(out.pitchCents, -1200.0f, 1200.0f);
    out.levelDb = std::clamp(out.levelDb, -24.0f, 24.0f);
    out.pan = std::clamp(out.pan, -50.0f, 50.0f);
    return out;
}

} // namespace abd::eos
