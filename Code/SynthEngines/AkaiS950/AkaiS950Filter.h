/*
   AkaiS950Filter.h — paso bajo de seis polos, tres biquads en cascada.

   EL ALGORITMO, NO UNA TABLA. Las Q de las tres secciones salen de repartir los
   seis polos de un Butterworth por pares: q_k = 1/(2 cos(pi(2k+1)/12)). El corte
   es el que devuelve `AkaiS950Curves`, con techo fijo y un limite de Nyquist
   deliberadamente conservador. Ningun coeficiente se lee de una LUT.

   La resonancia es una extension del host: en 0 deja las Q exactas. Subirla
   aumenta las Q, pero no hay aqui ninguna afirmacion de medida.

   Cero heap. Cada voz tiene tres instancias y su estado vive en la voz.
*/
#pragma once

#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>

namespace abd::synth::akai_s950
{

class AkaiS950ButterworthFilter
{
public:
    AkaiS950ButterworthFilter() noexcept { computeButterworthQ(); }

    void prepare(double sampleRate) noexcept
    {
        sampleRate_ = sampleRate > 1000.0 ? sampleRate : 44100.0;
        cutoff_ = -1.0;
        appliedResonance_ = -1.0;
    }

    void reset() noexcept
    {
        x1_.fill(0.0);
        x2_.fill(0.0);
        y1_.fill(0.0);
        y2_.fill(0.0);
    }

    void setResonance(double amount) noexcept
    {
        const double wanted = std::clamp(amount, 0.0, 1.0);
        if (wanted == resonance_)
            return;
        resonance_ = wanted;
        cutoff_ = -1.0; // obliga a recalcular con las Q nuevas
    }

    void setCutoff(double hz) noexcept
    {
        const double ceiling = std::min(16311.0, 0.45 * sampleRate_);
        const double floorHz = 10.0;
        const double wanted = std::clamp(hz, floorHz, std::max(floorHz, ceiling));
        const double qScale = 1.0 + 2.0 * resonance_;
        if (wanted == cutoff_ && qScale == appliedResonance_)
            return;

        cutoff_ = wanted;
        appliedResonance_ = qScale;
        const double w  = 2.0 * kPi * wanted / sampleRate_;
        const double cw = std::cos(w);
        const double sw = std::sin(w);

        for (std::size_t s = 0; s < kSections; ++s)
        {
            const double alpha = sw / (2.0 * q_[s] * qScale);
            const double a0 = 1.0 + alpha;
            b0_[s] = ((1.0 - cw) * 0.5) / a0;
            b1_[s] = (1.0 - cw) / a0;
            b2_[s] = b0_[s];
            a1_[s] = (-2.0 * cw) / a0;
            a2_[s] = (1.0 - alpha) / a0;
        }
    }

    double processSample(double input) noexcept
    {
        if (cutoff_ < 0.0)
            setCutoff(1000.0);

        double x = input;
        for (std::size_t s = 0; s < kSections; ++s)
        {
            const double y = b0_[s] * x + b1_[s] * x1_[s] + b2_[s] * x2_[s]
                           - a1_[s] * y1_[s] - a2_[s] * y2_[s];
            x2_[s] = x1_[s];
            x1_[s] = x;
            y2_[s] = y1_[s];
            y1_[s] = y;
            x = y;
        }
        return x;
    }

private:
    static constexpr std::size_t kSections = 3;
    static constexpr double kPi = 3.14159265358979323846;

    void computeButterworthQ() noexcept
    {
        for (std::size_t k = 0; k < kSections; ++k)
            q_[k] = 1.0 / (2.0 * std::cos(kPi * static_cast<double>(2 * k + 1) / 12.0));
    }

    double sampleRate_ {44100.0};
    double cutoff_ {-1.0};
    double resonance_ {0.0};
    double appliedResonance_ {-1.0};
    std::array<double, kSections> q_ {};
    std::array<double, kSections> b0_ {};
    std::array<double, kSections> b1_ {};
    std::array<double, kSections> b2_ {};
    std::array<double, kSections> a1_ {};
    std::array<double, kSections> a2_ {};
    std::array<double, kSections> x1_ {};
    std::array<double, kSections> x2_ {};
    std::array<double, kSections> y1_ {};
    std::array<double, kSections> y2_ {};
};

} // namespace abd::synth::akai_s950
