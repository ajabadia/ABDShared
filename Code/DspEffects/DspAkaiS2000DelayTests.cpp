/*
   Tests del bloque de retardo derivado L7A1045 de la S2000.
   Comprueban procedencia, leyes propias, finitud, estabilidad, cola,
   continuidad y enrutado. No comparator con hardware: sin medir.
*/
#include "DspEffects/DspAkaiS2000DelayEngine.h"

#include <cmath>
#include <cstdio>
#include <cstring>
#include <vector>

namespace
{
int gChecks = 0;
int gFails  = 0;

void check(bool ok, const char* what)
{
    ++gChecks;
    if (!ok)
    {
        std::printf("[FAIL] %s\n", what);
        ++gFails;
    }
}

constexpr double kSr = 44100.0;

std::vector<float> impulse(int n)
{
    std::vector<float> v(static_cast<std::size_t>(n), 0.0f);
    v[0] = 1.0f;
    return v;
}

std::vector<float> render(abd::dsp::DspAkaiS2000DelayEngine& e,
                          const std::vector<float>& in)
{
    std::vector<float> out(in.size(), 0.0f);
    e.process(in.data(), in.data(), out.data(), out.data(), static_cast<int>(in.size()));
    return out;
}
} // namespace

int main()
{
    using abd::dsp::DspAkaiS2000DelayEngine;

    DspAkaiS2000DelayEngine e;
    e.prepare(kSr);

    // Procedencia: derivado, nunca medido.
    check(std::strcmp(DspAkaiS2000DelayEngine::kSource, "abd-derived-clean-room") == 0,
          "la procedencia es derivada propia");
    check(std::strcmp(DspAkaiS2000DelayEngine::kTolerance, "sin medir") == 0,
          "la tolerancia declara ausencia de medicion");

    // Leyes cerradas, sin tablas ni literales de chip.
    check(DspAkaiS2000DelayEngine::lawTapFactor(0) == 1.0f, "primer factor de retardo propio");
    check(DspAkaiS2000DelayEngine::lawTapFactor(3) > 1.37f &&
          DspAkaiS2000DelayEngine::lawTapFactor(3) < 1.38f, "ultimo factor de retardo propio");
    check(DspAkaiS2000DelayEngine::lawFeedback(0.0f) == 0.0f, "realimentacion cero es cero");
    check(DspAkaiS2000DelayEngine::lawFeedback(1.0f) <= DspAkaiS2000DelayEngine::kMaxFeedback,
          "realimentacion acotada por debajo de la unidad");
    check(DspAkaiS2000DelayEngine::lawFeedback(0.5f) > 0.0f &&
          DspAkaiS2000DelayEngine::lawFeedback(0.5f) < DspAkaiS2000DelayEngine::kMaxFeedback,
          "realimentacion intermedia finita");
    check(DspAkaiS2000DelayEngine::lawDamping(1.0f) < 1.0f, "amortiguamiento estable");

    // Capacidad derivada de cotas propias: potencia de dos y suficiente.
    const std::size_t need = static_cast<std::size_t>(
        std::ceil(0.90f * 2.0f * 1.50f * kSr)) + 12u;
    check(e.capacity() >= static_cast<int>(need), "la linea cabe en el peor caso own-law");
    check((e.capacity() & (e.capacity() - 1)) == 0, "la longitud es potencia de dos");

    // Cola: un impulso con retardo 100 ms aparece cerca de 4410 muestras.
    {
        DspAkaiS2000DelayEngine d;
        d.prepare(kSr);
        d.setParameters(0.10f, 1.0f, 0.0f, 0.0f, 0.02f, 0.0f,
                        DspAkaiS2000DelayEngine::Mono, 1.0f);
        d.reset();
        const std::vector<float> out = render(d, impulse(12000));
        int first = -1;
        for (std::size_t i = 1; i < out.size(); ++i)
            if (std::fabs(out[i]) > 1.0e-4f) { first = static_cast<int>(i); break; }
        check(first > 4370 && first < 4450, "la primera señal llega a 100 ms +/- 40 muestras");
    }

    // Estabilidad con todos los mandos al limite y ruido de entrada.
    {
        DspAkaiS2000DelayEngine d;
        d.prepare(kSr);
        d.setParameters(0.90f, 2.0f, 1.0f, 1.0f, 8.0f, 24.0f,
                        DspAkaiS2000DelayEngine::PingPong, 1.0f);
        d.reset();
        const int n = 16384;
        std::vector<float> in(n), outL(n), outR(n);
        unsigned seed = 7u;
        for (int i = 0; i < n; ++i)
        {
            seed = seed * 1664525u + 1013904223u;
            in[i] = (static_cast<float>(seed >> 8) / 8388608.0f) - 1.0f;
        }
        d.process(in.data(), in.data(), outL.data(), outR.data(), n);
        bool finite = true, bounded = true;
        for (int i = 0; i < n; ++i)
        {
            finite = finite && std::isfinite(outL[i]) && std::isfinite(outR[i]);
            bounded = bounded && std::fabs(outL[i]) <= 1.01f && std::fabs(outR[i]) <= 1.01f;
        }
        check(finite, "todas las muestras son finitas con parametros extremos");
        check(bounded, "el limitador racional mantiene la salida acotada");
    }

    // La cola con realimentacion alta decae en vez de crecer sin cota.
    {
        DspAkaiS2000DelayEngine d;
        d.prepare(kSr);
        d.setParameters(0.05f, 1.0f, 0.85f, 0.2f, 0.02f, 0.0f,
                        DspAkaiS2000DelayEngine::Stereo, 1.0f);
        d.reset();
        const std::vector<float> out = render(d, impulse(16000));
        float head = 0.0f, tail = 0.0f;
        for (int i = 0; i < 4000; ++i) head = std::fmax(head, std::fabs(out[i]));
        for (int i = 12000; i < 16000; ++i) tail = std::fmax(tail, std::fabs(out[i]));
        check(head > 0.0f && tail < head, "la realimentacion produce una cola decreciente");
    }

    // Un cambio brusco de mandos no genera un salto entre bloques.
    {
        DspAkaiS2000DelayEngine d;
        d.prepare(kSr);
        d.setParameters(0.20f, 1.0f, 0.4f, 0.3f, 0.7f, 3.0f,
                        DspAkaiS2000DelayEngine::Stereo, 1.0f);
        d.reset();
        const int n = 4096;
        std::vector<float> a(n), b(n), outA(n), outB(n);
        for (int i = 0; i < n; ++i)
            a[i] = b[i] = 0.4f * std::sin(static_cast<float>(6.283185307179586 * 220.0 * i / kSr));
        d.process(a.data(), a.data(), outA.data(), outA.data(), n);
        d.setParameters(0.05f, 1.8f, 0.9f, 0.8f, 4.0f, 12.0f,
                        DspAkaiS2000DelayEngine::PingPong, 0.5f);
        d.process(b.data(), b.data(), outB.data(), outB.data(), n);
        check(std::fabs(outB[0] - outA[n - 1]) < 0.25f,
              "el suavizado evita un salto audible en el borde de bloque");
    }

    // Mono iguala canales aunque la entrada sea asimetrica.
    {
        DspAkaiS2000DelayEngine d;
        d.prepare(kSr);
        d.setParameters(0.08f, 1.0f, 0.5f, 0.3f, 0.02f, 0.0f,
                        DspAkaiS2000DelayEngine::Mono, 1.0f);
        d.reset();
        const int n = 4096;
        std::vector<float> inL(n, 0.0f), inR(n, 0.0f), outL(n, 0.0f), outR(n, 0.0f);
        inL[0] = 1.0f;
        inR[0] = -0.6f;
        d.process(inL.data(), inR.data(), outL.data(), outR.data(), n);
        bool equal = true, nonzero = false;
        for (int i = 0; i < n; ++i)
        {
            equal = equal && std::fabs(outL[i] - outR[i]) < 1.0e-6f;
            nonzero = nonzero || std::fabs(outL[i]) > 1.0e-6f;
        }
        check(equal, "mono iguala la señal de ambos canales");
        check(nonzero, "mono produce señal con entrada asimetrica");
    }

    std::printf("L7A1045 derived delay: %d checks, %d failures\n", gChecks, gFails);
    return gFails == 0 ? 0 : 1;
}
