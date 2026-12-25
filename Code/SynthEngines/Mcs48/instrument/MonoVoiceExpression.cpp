// MonoVoiceExpression.cpp - Parametros de la voz y ruedas de expresion.
//
// Separado de MonoVoice.cpp para que cada fichero quede corto: aqui viven los
// setters que llegan del host y las dos ruedas. La envolvente y el glide siguen
// en MonoVoice.cpp porque comparten el estado de la puerta.
//
// El pitch bend y la rueda de modulacion no tocan la envolvente: solo cambian
// la nota efectiva que se traduce a engine_clock. Por eso mover la rueda no
// reinicia la nota ni el glide.

#include "instrument/MonoVoice.h"

#include <algorithm>
#include <cmath>

namespace bdmcs48::instrument {

void MonoVoice::setReleaseMs(double milliseconds) {
    const double clamped = std::max(0.0, milliseconds);
    if (std::abs(clamped - config_.releaseMs) < 1e-9) {
        // El host repite el parametro en cada bloque. Recalcular la pendiente
        // durante una liberacion en curso la alargaria indefinidamente
        // (ganancia actual / muestras restantes, bloque tras bloque).
        return;
    }
    config_.releaseMs = clamped;
    refreshTimes();
    if (stage_ == Stage::Release) {
        releaseStep_ = static_cast<float>(gain_ / std::max(1.0, (config_.releaseMs / 1000.0) * sampleRate_));
    }
}

void MonoVoice::setAttackMs(double milliseconds) {
    const double clamped = std::max(0.1, milliseconds);
    if (std::abs(clamped - config_.attackMs) < 1e-9) {
        return;
    }
    config_.attackMs = clamped;
    refreshTimes();
    if (stage_ == Stage::Attack) {
        attackStep_ = static_cast<float>(1.0 / std::max(1.0, (config_.attackMs / 1000.0) * sampleRate_));
    }
}

void MonoVoice::setReferenceHz(double hz) {
    const double clamped = std::clamp(hz, 200.0, 1000.0);
    if (std::abs(clamped - config_.referenceHz) < 1e-9) {
        return;
    }
    config_.referenceHz = clamped;
}

void MonoVoice::setVelocitySens(float sens) {
    velocitySens_ = std::clamp(sens, 0.0f, 1.0f);
}

void MonoVoice::setGlideMs(double milliseconds) {
    const double clamped = std::clamp(milliseconds, 0.0, 2000.0);
    if (std::abs(clamped - config_.glideMs) < 1e-9) {
        return;
    }
    config_.glideMs = clamped;
    refreshTimes();
}

void MonoVoice::setVelocityCurve(VelocityCurve curve) {
    config_.velocityCurve = curve;
}

void MonoVoice::setPitchBend(float normalized) {
    const float clamped = std::clamp(normalized, -1.0f, 1.0f);
    if (clamped == pitchBendNormalized_) {
        return;
    }
    pitchBendNormalized_ = clamped;
}

void MonoVoice::setModWheel(float depth01) {
    const float clamped = std::clamp(depth01, 0.0f, 1.0f);
    if (clamped == modWheel_) {
        return;
    }
    modWheel_ = clamped;
    if (modWheel_ <= 0.0f) {
        vibratoPhase_ = 0.0;
        vibratoSemitones_ = 0.0;
    }
}

} // namespace bdmcs48::instrument
