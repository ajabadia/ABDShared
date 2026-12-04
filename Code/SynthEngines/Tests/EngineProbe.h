/**
 * ABDShared — Code/SynthEngines/Tests/EngineProbe.h
 * Sonda compartida por los tests de motor para el contrato del host:
 * setControlInputs (PanOffset) y setTransportContext (masterTune), los helpers
 * de bloque (blockPeak / allFinite / allZero) y los contratos de reposo
 * (idleBlockWritesExactSilence / noteAfterIdleMatchesReset) que antes copiaba
 * cada test. Header-only y sin estado: cada test sigue siendo un ejecutable
 * autocontenido con su propio main() y su propio check().
 */

#pragma once

#include "SynthEngines/ISoundEngine.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <string_view>
#include <vector>

namespace abd::testsupport
{

struct StereoBlock
{
    std::vector<float> left;
    std::vector<float> right;
    explicit StereoBlock(int blockSize, float fill = 0.0f)
        : left(static_cast<std::size_t>(blockSize), fill)
        , right(static_cast<std::size_t>(blockSize), fill)
    {
    }
};

inline float blockPeak(const std::vector<float>& block) noexcept
{
    float peak = 0.0f;
    for (const float sample : block) peak = std::max(peak, std::fabs(sample));
    return peak;
}

inline bool allFinite(const std::vector<float>& block) noexcept
{
    for (const float sample : block)
        if (!std::isfinite(sample)) return false;
    return true;
}

/** true solo si todas las muestras son exactamente 0.0f (tambien vale -0.0f). */
inline bool allZero(const std::vector<float>& block) noexcept
{
    for (const float sample : block)
        if (sample != 0.0f) return false;
    return true;
}

/**
 * Contrato de reposo: un motor ya apagado debe devolver false y escribir cero
 * exacto en las dos salidas, en todas las muestras (no solo en la primera).
 * Los buffers llegan pre-rellenos con 1.0f para que el relleno sea observable.
 */
template <typename Engine>
bool idleBlockWritesExactSilence(Engine& engine, int blockSize)
{
    StereoBlock block(blockSize, 1.0f);
    const bool produced = engine.renderBlock(block.left.data(), block.right.data(), blockSize);
    return !produced && allZero(block.left) && allZero(block.right);
}

/**
 * Contrato de estado limpio: tras agotar una nota hasta el reposo (sin reset),
 * la nota siguiente debe ser identica muestra a muestra a la primera nota de un
 * motor recien prepare()+reset() con el mismo kit.
 *
 * Usar una voz determinista (bombo de resonadores en 808, tom en 909, pad PCM en
 * TrDigital). Las voces con PRNG (caja, palmas, charles y el click del bombo 909)
 * avanzan su ruido en cada golpe, y por diseno no son comparables entre golpes.
 * `presetIndex` < 0 deja el kit por defecto de la instancia limpia.
 */
template <typename Engine>
bool noteAfterIdleMatchesReset(Engine& engine, double sampleRate, int presetIndex,
                               int note, float velocity, int blockSize)
{
    // 1) Primer golpe, agotado hasta que el motor entra en reposo.
    StereoBlock first(blockSize);
    engine.noteOn(note, velocity, 0.0f);
    bool firstAudible = false;
    bool reachedIdle = false;
    for (int block = 0; block < 2048 && !reachedIdle; ++block)
    {
        const bool produced = engine.renderBlock(first.left.data(), first.right.data(), blockSize);
        firstAudible = firstAudible || (produced && blockPeak(first.left) > 1e-4f);
        reachedIdle = !produced;
    }

    // 2) El reposo debe ser silencio exacto antes de volver a disparar.
    if (!firstAudible || !reachedIdle || !idleBlockWritesExactSilence(engine, blockSize)) return false;

    // 3) Segunda nota sin reset, contra la primera nota de una instancia limpia.
    StereoBlock afterIdle(blockSize);
    engine.noteOn(note, velocity, 0.0f);
    const bool afterIdleProduced = engine.renderBlock(afterIdle.left.data(), afterIdle.right.data(), blockSize);

    Engine clean;
    clean.prepare(sampleRate, blockSize);
    if (presetIndex >= 0) (void)clean.loadFactoryPreset(presetIndex);
    clean.reset();
    StereoBlock reference(blockSize);
    clean.noteOn(note, velocity, 0.0f);
    const bool referenceProduced = clean.renderBlock(reference.left.data(), reference.right.data(), blockSize);

    return afterIdleProduced && referenceProduced
        && allFinite(afterIdle.left) && allFinite(afterIdle.right)
        && blockPeak(afterIdle.left) > 1e-4f && blockPeak(afterIdle.right) > 1e-4f
        && afterIdle.left == reference.left && afterIdle.right == reference.right;
}

/** Indice del descriptor publicado "pan_offset"; 0 si el motor no lo expone. */
template <typename Engine>
std::size_t panOffsetIndex(Engine& engine) noexcept
{
    std::size_t count = 0;
    const auto* descriptors = engine.getControlInputDescriptors(count);
    if (descriptors == nullptr) return 0;
    const auto* hit = std::find_if(descriptors, descriptors + count, [](const auto& descriptor) {
        return std::string_view(descriptor.key) == "pan_offset";
    });
    return (hit == descriptors + count) ? 0 : hit->id;
}

/** Resetea el motor y devuelve el primer bloque de la nota, con transporte por defecto. */
template <typename Engine>
StereoBlock renderFirstBlock(Engine& engine, int note, float velocity, int blockSize)
{
    StereoBlock block(blockSize);
    engine.reset();
    engine.noteOn(note, velocity, 0.0f);
    (void)engine.renderBlock(block.left.data(), block.right.data(), blockSize);
    return block;
}

/**
 * Con la nota ya sonando, PanOffset = +1 debe enmudecer el canal izquierdo y
 * dejar senal en el derecho.
 */
template <typename Engine>
bool panOffsetHardPans(Engine& engine, int note, float velocity, int blockSize)
{
    StereoBlock block = renderFirstBlock(engine, note, velocity, blockSize);
    const std::size_t pan = panOffsetIndex(engine);
    std::vector<float> mods(pan + 1, 0.0f);
    mods[pan] = 1.0f; // PanOffset
    engine.setControlInputs(mods.data(), mods.size());
    (void)engine.renderBlock(block.left.data(), block.right.data(), blockSize);
    engine.clearControlInputs();
    return blockPeak(block.left) < 1e-4f && blockPeak(block.right) > 1e-4f;
}

/**
 * Delta maximo entre la misma nota con masterTune 0 y +12 st. Devuelve 0 si el
 * render no es finito: el test exige > 0.01, asi que falla.
 */
template <typename Engine>
float transportTuningDelta(Engine& engine, int note, float velocity, int blockSize)
{
    const StereoBlock plain = renderFirstBlock(engine, note, velocity, blockSize);

    engine.reset(); // limpia voces y transporte antes de afinar
    abd::engines::EngineTransportContext transport;
    transport.masterTuneSemitones = 12.0f;
    engine.setTransportContext(transport);
    engine.noteOn(note, velocity, 0.0f);
    StereoBlock tuned(blockSize);
    (void)engine.renderBlock(tuned.left.data(), tuned.right.data(), blockSize);

    float maxDelta = 0.0f;
    for (std::size_t i = 0; i < tuned.left.size(); ++i)
        maxDelta = std::max(maxDelta, std::fabs(tuned.left[i] - plain.left[i]));
    return allFinite(tuned.left) ? maxDelta : 0.0f;
}

} // namespace abd::testsupport
