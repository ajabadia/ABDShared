/*
   Adaptadores de los tres efectos derivados de la familia Akai al contrato
   de slots de ABDShared. Los parametros son normalizados 0..1 y se traducen
   aqui a unidades fisicas; ningun adaptador mezcla (el slot ya lo hace).
*/
#pragma once

#include "DspEffects/DspAkaiDerivedChorus.h"
#include "DspEffects/DspAkaiDerivedDelay.h"
#include "DspEffects/DspAkaiDerivedReverb.h"
#include "DspEffects/DspAkaiS2000DelayEngine.h"
#include "DspEffects/FxRegistry.h"
#include "DspEffects/adapters/BasicAdapters.h"

namespace abd::dsp::adapters::akai
{

struct DerivedReverbFx
{
    static constexpr int kNumParams = 4;

    static const FxParamSpec* specs() noexcept
    {
        static const FxParamSpec table[kNumParams] = {
            {"decay", 0.10f, 12.0f, 2.40f, 0.45f, 0},
            {"damping", 0.00f, 1.00f, 0.45f, 1.00f, 0},
            {"preDelay", 0.00f, 250.0f, 20.0f, 0.60f, 0},
            {"diffusion", 0.00f, 1.00f, 0.55f, 1.00f, 0}};
        return table;
    }

    static void* create(double sampleRate) noexcept
    {
        auto* self = new DerivedReverbFx();
        self->engine_.prepare(sampleRate);
        return self;
    }
    static void destroy(void* instance) noexcept { delete static_cast<DerivedReverbFx*>(instance); }
    static void reset(void* instance) noexcept { static_cast<DerivedReverbFx*>(instance)->engine_.reset(); }
    static void setParam(void* instance, int index, float value) noexcept
    { static_cast<DerivedReverbFx*>(instance)->setParam(index, value); }
    static void setAll(void* instance, const float* values, int count) noexcept
    {
        auto* self = static_cast<DerivedReverbFx*>(instance);
        for (int i = 0; i < count && i < kNumParams; ++i) self->setParam(i, values[i]);
    }
    static void process(void* instance, const float* inL, const float* inR,
                        float* outL, float* outR, int n) noexcept
    { static_cast<DerivedReverbFx*>(instance)->engine_.process(inL, inR, outL, outR, n); }

private:
    void setParam(int index, float normalised) noexcept
    {
        const float p = knobs_.to(index, normalised);
        if (index == 0) decay_ = p;
        else if (index == 1) damping_ = p;
        else if (index == 2) preDelay_ = p;
        else if (index == 3) diffusion_ = p;
        engine_.setParameters(decay_, damping_, preDelay_, diffusion_, 1.0f);
    }

    DspAkaiDerivedReverb engine_;
    Knobs knobs_{specs(), kNumParams};
    float decay_ { 2.4f }, damping_ { 0.45f }, preDelay_ { 20.0f }, diffusion_ { 0.55f };
};

struct DerivedChorusFx
{
    static constexpr int kNumParams = 3;

    static const FxParamSpec* specs() noexcept
    {
        static const FxParamSpec table[kNumParams] = {
            {"rate", 0.05f, 8.00f, 0.85f, 0.50f, 0},
            {"depth", 0.10f, 16.0f, 4.00f, 0.70f, 0},
            {"spread", 0.00f, 1.00f, 0.55f, 1.00f, 0}};
        return table;
    }

    static void* create(double sampleRate) noexcept
    {
        auto* self = new DerivedChorusFx();
        self->engine_.prepare(sampleRate);
        return self;
    }
    static void destroy(void* instance) noexcept { delete static_cast<DerivedChorusFx*>(instance); }
    static void reset(void* instance) noexcept { static_cast<DerivedChorusFx*>(instance)->engine_.reset(); }
    static void setParam(void* instance, int index, float value) noexcept
    { static_cast<DerivedChorusFx*>(instance)->setParam(index, value); }
    static void setAll(void* instance, const float* values, int count) noexcept
    {
        auto* self = static_cast<DerivedChorusFx*>(instance);
        for (int i = 0; i < count && i < kNumParams; ++i) self->setParam(i, values[i]);
    }
    static void process(void* instance, const float* inL, const float* inR,
                        float* outL, float* outR, int n) noexcept
    { static_cast<DerivedChorusFx*>(instance)->engine_.process(inL, inR, outL, outR, n); }

private:
    void setParam(int index, float normalised) noexcept
    {
        const float p = knobs_.to(index, normalised);
        if (index == 0) rate_ = p;
        else if (index == 1) depth_ = p;
        else if (index == 2) spread_ = p;
        engine_.setParameters(rate_, depth_, spread_, 1.0f);
    }

    DspAkaiDerivedChorus engine_;
    Knobs knobs_{specs(), kNumParams};
    float rate_ { 0.85f }, depth_ { 4.0f }, spread_ { 0.55f };
};

struct DerivedDelayFx
{
    static constexpr int kNumParams = 4;

    static const FxParamSpec* specs() noexcept
    {
        static const FxParamSpec table[kNumParams] = {
            {"time", 0.005f, 2.00f, 0.375f, 0.35f, 0},
            {"feedback", 0.00f, 0.95f, 0.420f, 1.00f, 0},
            {"damping", 0.00f, 1.00f, 0.350f, 1.00f, 0},
            {"mode", 0.00f, 2.00f, 0.000f, 1.00f, 3}};
        return table;
    }

    static void* create(double sampleRate) noexcept
    {
        auto* self = new DerivedDelayFx();
        self->engine_.prepare(sampleRate);
        return self;
    }
    static void destroy(void* instance) noexcept { delete static_cast<DerivedDelayFx*>(instance); }
    static void reset(void* instance) noexcept { static_cast<DerivedDelayFx*>(instance)->engine_.reset(); }
    static void setParam(void* instance, int index, float value) noexcept
    { static_cast<DerivedDelayFx*>(instance)->setParam(index, value); }
    static void setAll(void* instance, const float* values, int count) noexcept
    {
        auto* self = static_cast<DerivedDelayFx*>(instance);
        for (int i = 0; i < count && i < kNumParams; ++i) self->setParam(i, values[i]);
    }
    static void process(void* instance, const float* inL, const float* inR,
                        float* outL, float* outR, int n) noexcept
    { static_cast<DerivedDelayFx*>(instance)->engine_.process(inL, inR, outL, outR, n); }

private:
    void setParam(int index, float normalised) noexcept
    {
        const float p = knobs_.to(index, normalised);
        if (index == 0) time_ = p;
        else if (index == 1) feedback_ = p;
        else if (index == 2) damping_ = p;
        else if (index == 3) mode_ = static_cast<int>(p + 0.5f);
        engine_.setParameters(time_, feedback_, damping_, mode_, 1.0f);
    }

    DspAkaiDerivedDelay engine_;
    Knobs knobs_{specs(), kNumParams};
    float time_ { 0.375f }, feedback_ { 0.42f }, damping_ { 0.35f };
    int mode_ { 0 };
};

/** Dominio L7A1045 de la S2000: misma ley propia, sin tablas ni mediciones. */
struct DerivedS2000DelayFx
{
    static constexpr int kNumParams = 7;

    static const FxParamSpec* specs() noexcept
    {
        static const FxParamSpec table[kNumParams] = {
            {"time", 0.01f, 0.90f, 0.18f, 0.45f, 0},
            {"scale", 0.50f, 2.00f, 1.00f, 1.00f, 0},
            {"feedback", 0.00f, 1.00f, 0.45f, 1.00f, 0},
            {"damping", 0.00f, 1.00f, 0.35f, 1.00f, 0},
            {"rate", 0.02f, 8.00f, 1.30f, 1.00f, 0},
            {"depth", 0.00f, 24.0f, 4.00f, 1.00f, 0},
            {"mode", 0.00f, 2.00f, 0.00f, 1.00f, 3}};
        return table;
    }

    static void* create(double sampleRate) noexcept
    {
        auto* self = new DerivedS2000DelayFx();
        self->engine_.prepare(sampleRate);
        return self;
    }
    static void destroy(void* instance) noexcept { delete static_cast<DerivedS2000DelayFx*>(instance); }
    static void reset(void* instance) noexcept { static_cast<DerivedS2000DelayFx*>(instance)->engine_.reset(); }
    static void setParam(void* instance, int index, float value) noexcept
    { static_cast<DerivedS2000DelayFx*>(instance)->setParam(index, value); }
    static void setAll(void* instance, const float* values, int count) noexcept
    {
        auto* self = static_cast<DerivedS2000DelayFx*>(instance);
        for (int i = 0; i < count && i < kNumParams; ++i) self->setParam(i, values[i]);
    }
    static void process(void* instance, const float* inL, const float* inR,
                        float* outL, float* outR, int n) noexcept
    { static_cast<DerivedS2000DelayFx*>(instance)->engine_.process(inL, inR, outL, outR, n); }

private:
    void setParam(int index, float normalised) noexcept
    {
        const float p = knobs_.to(index, normalised);
        if (index == 0) time_ = p;
        else if (index == 1) scale_ = p;
        else if (index == 2) feedback_ = p;
        else if (index == 3) damping_ = p;
        else if (index == 4) rate_ = p;
        else if (index == 5) depth_ = p;
        else if (index == 6) mode_ = static_cast<int>(p + 0.5f);
        engine_.setParameters(time_, scale_, feedback_, damping_, rate_, depth_, mode_, 1.0f);
    }

    DspAkaiS2000DelayEngine engine_;
    Knobs knobs_{specs(), kNumParams};
    float time_ { 0.18f }, scale_ { 1.0f }, feedback_ { 0.45f }, damping_ { 0.35f };
    float rate_ { 1.30f }, depth_ { 4.00f };
    int mode_ { 0 };
};

} // namespace abd::dsp::adapters::akai
