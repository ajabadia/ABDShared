/*
   Adapters for the three Roland LA-50 / D-50 / MT-32 effects to the ABDShared
   FxRegistry slot contract (normalized 0..1 params -> physical units; wet-only).
*/
#pragma once

#include "DspEffects/DspRolandBossReverb.h"
#include "DspEffects/DspRolandMultiChorus.h"
#include "DspEffects/DspRolandToneEq.h"
#include "DspEffects/FxRegistry.h"
#include "DspEffects/adapters/BasicAdapters.h"

#include <cmath>

namespace abd::dsp::adapters::roland_la50
{

struct ToneEqFx
{
    static constexpr int kNumParams = 5;

    static const FxParamSpec* specs() noexcept
    {
        static const FxParamSpec table[kNumParams] = {
            {"lowGain", -12.0f, 12.0f, 0.0f, 1.0f, 0},
            {"lowFreq", 0.0f, 15.0f, 4.0f, 1.0f, 16},
            {"highGain", -12.0f, 12.0f, 0.0f, 1.0f, 0},
            {"highFreq", 0.0f, 21.0f, 10.0f, 1.0f, 22},
            {"highQ", 0.0f, 8.0f, 2.0f, 1.0f, 9}};
        return table;
    }

    static void* create(double sampleRate) noexcept
    {
        auto* self = new ToneEqFx();
        self->engine_.prepare(sampleRate);
        self->engine_.setParameters(self->lowFreq_, self->lowGain_, self->highFreq_, self->highQ_, self->highGain_, true);
        return self;
    }
    static void destroy(void* instance) noexcept { delete static_cast<ToneEqFx*>(instance); }
    static void reset(void* instance) noexcept { static_cast<ToneEqFx*>(instance)->engine_.reset(); }
    static void setParam(void* instance, int index, float value) noexcept { static_cast<ToneEqFx*>(instance)->setParam(index, value); }
    static void setAll(void* instance, const float* values, int count) noexcept
    {
        auto* self = static_cast<ToneEqFx*>(instance);
        for (int i = 0; i < count && i < kNumParams; ++i) self->setParam(i, values[i]);
    }
    static void process(void* instance, const float* inL, const float* inR, float* outL, float* outR, int n) noexcept
    {
        auto* self = static_cast<ToneEqFx*>(instance);
        for (int i = 0; i < n; ++i)
        {
            float l = inL[i];
            float r = inR[i];
            self->engine_.processFrame(l, r);
            outL[i] = l;
            outR[i] = r;
        }
    }

private:
    void setParam(int index, float normalised) noexcept
    {
        const float p = knobs_.to(index, normalised);
        if (index == 0) lowGain_ = p;
        else if (index == 1) lowFreq_ = static_cast<int>(std::lround(p));
        else if (index == 2) highGain_ = p;
        else if (index == 3) highFreq_ = static_cast<int>(std::lround(p));
        else if (index == 4) highQ_ = static_cast<int>(std::lround(p));
        engine_.setParameters(lowFreq_, lowGain_, highFreq_, highQ_, highGain_, true);
    }

    DspRolandToneEq engine_;
    Knobs knobs_{specs(), kNumParams};
    float lowGain_ { 0.0f }, highGain_ { 0.0f };
    int lowFreq_ { 4 }, highFreq_ { 10 }, highQ_ { 2 };
};

struct MultiChorusFx
{
    static constexpr int kNumParams = 3;

    static const FxParamSpec* specs() noexcept
    {
        static const FxParamSpec table[kNumParams] = {
            {"chorusMode", 0.0f, 7.0f, 0.0f, 1.0f, 8},
            {"rate", 0.0f, 100.0f, 40.0f, 1.0f, 0},
            {"depth", 0.0f, 100.0f, 50.0f, 1.0f, 0}};
        return table;
    }

    static void* create(double sampleRate) noexcept
    {
        auto* self = new MultiChorusFx();
        self->engine_.prepare(sampleRate);
        self->engine_.setParameters(self->mode_, self->rate_, self->depth_, 100);
        return self;
    }
    static void destroy(void* instance) noexcept { delete static_cast<MultiChorusFx*>(instance); }
    static void reset(void* instance) noexcept { static_cast<MultiChorusFx*>(instance)->engine_.reset(); }
    static void setParam(void* instance, int index, float value) noexcept { static_cast<MultiChorusFx*>(instance)->setParam(index, value); }
    static void setAll(void* instance, const float* values, int count) noexcept
    {
        auto* self = static_cast<MultiChorusFx*>(instance);
        for (int i = 0; i < count && i < kNumParams; ++i) self->setParam(i, values[i]);
    }
    static void process(void* instance, const float* inL, const float* inR, float* outL, float* outR, int n) noexcept
    {
        auto* self = static_cast<MultiChorusFx*>(instance);
        for (int i = 0; i < n; ++i)
        {
            float l = inL[i];
            float r = inR[i];
            self->engine_.processStereo(l, r);
            outL[i] = l;
            outR[i] = r;
        }
    }

private:
    void setParam(int index, float normalised) noexcept
    {
        const float p = knobs_.to(index, normalised);
        if (index == 0) mode_ = static_cast<int>(std::lround(p));
        else if (index == 1) rate_ = static_cast<int>(std::lround(p));
        else if (index == 2) depth_ = static_cast<int>(std::lround(p));
        engine_.setParameters(mode_, rate_, depth_, 100);
    }

    DspRolandMultiChorus engine_;
    Knobs knobs_{specs(), kNumParams};
    int mode_ { 0 }, rate_ { 40 }, depth_ { 50 };
};

struct BossReverbFx
{
    static constexpr int kNumParams = 2;

    static const FxParamSpec* specs() noexcept
    {
        static const FxParamSpec table[kNumParams] = {
            {"program", 0.0f, 31.0f, 2.0f, 1.0f, 32},
            {"mt32Mode", 0.0f, 1.0f, 0.0f, 1.0f, 2}};
        return table;
    }

    static void* create(double sampleRate) noexcept
    {
        auto* self = new BossReverbFx();
        self->engine_.prepare(sampleRate);
        self->engine_.setMt32Compatible(false, false);
        self->engine_.setParameters(self->program_, 100, 100);
        return self;
    }
    static void destroy(void* instance) noexcept { delete static_cast<BossReverbFx*>(instance); }
    static void reset(void* instance) noexcept { static_cast<BossReverbFx*>(instance)->engine_.reset(); }
    static void setParam(void* instance, int index, float value) noexcept { static_cast<BossReverbFx*>(instance)->setParam(index, value); }
    static void setAll(void* instance, const float* values, int count) noexcept
    {
        auto* self = static_cast<BossReverbFx*>(instance);
        for (int i = 0; i < count && i < kNumParams; ++i) self->setParam(i, values[i]);
    }
    static void process(void* instance, const float* inL, const float* inR, float* outL, float* outR, int n) noexcept
    {
        auto* self = static_cast<BossReverbFx*>(instance);
        for (int i = 0; i < n; ++i)
        {
            self->engine_.processD50Mix(0.5f * (inL[i] + inR[i]), 0.0f, 0.0f, outL[i], outR[i]);
        }
    }

private:
    void setParam(int index, float normalised) noexcept
    {
        const float p = knobs_.to(index, normalised);
        if (index == 0)
        {
            program_ = static_cast<int>(std::lround(p));
            engine_.setParameters(program_, 100, 100);
        }
        else if (index == 1)
        {
            const bool mt32 = (p >= 0.5f);
            engine_.setMt32Compatible(mt32, mt32);
        }
    }

    DspRolandBossReverb engine_;
    Knobs knobs_{specs(), kNumParams};
    int program_ { 2 };
};

inline const FxEffectInfo* catalogue(int& outCount) noexcept
{
    static const FxEffectInfo table[3] = {
        {"roland_tone_eq", "Roland LA-50 Parametric Tone EQ", ToneEqFx::kNumParams, ToneEqFx::specs(),
         &ToneEqFx::create, &ToneEqFx::process, &ToneEqFx::setParam, &ToneEqFx::setAll, &ToneEqFx::reset, &ToneEqFx::destroy},
        {"roland_multi_chorus", "Roland LA-50 BBD Multi-Chorus", MultiChorusFx::kNumParams, MultiChorusFx::specs(),
         &MultiChorusFx::create, &MultiChorusFx::process, &MultiChorusFx::setParam, &MultiChorusFx::setAll, &MultiChorusFx::reset, &MultiChorusFx::destroy},
        {"roland_boss_reverb", "Roland LA-50 Boss Reverb (MB87136)", BossReverbFx::kNumParams, BossReverbFx::specs(),
         &BossReverbFx::create, &BossReverbFx::process, &BossReverbFx::setParam, &BossReverbFx::setAll, &BossReverbFx::reset, &BossReverbFx::destroy},
    };
    outCount = 3;
    return table;
}

} // namespace abd::dsp::adapters::roland_la50
