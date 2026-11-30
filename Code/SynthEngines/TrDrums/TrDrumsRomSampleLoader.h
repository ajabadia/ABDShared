#pragma once

namespace abd::trdrums
{
/**
 * Copia una muestra original (o generación muy próxima) al slot PCM destino.
 * Solo se llama desde prepare(); renderBlock no toca estos datos.
 */
void loadTrDrumsRomSample(int model, int pad, float* dst, int maxFrames, double sampleRate) noexcept;
} // namespace abd::trdrums
