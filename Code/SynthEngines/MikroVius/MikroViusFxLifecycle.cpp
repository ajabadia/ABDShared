#include "MikroViusFxInternal.h"

namespace abd::mikrovius
{

MikroViusFx::MikroViusFx() noexcept = default;
MikroViusFx::~MikroViusFx() noexcept = default;
MikroViusFx::MikroViusFx(MikroViusFx&&) noexcept = default;
MikroViusFx& MikroViusFx::operator=(MikroViusFx&&) noexcept = default;

void MikroViusFx::prepare(double sampleRate) noexcept
{
    sampleRate_ = (sampleRate > 8000.0) ? sampleRate : 44100.0;
    if (!fx_)
        fx_ = std::make_unique<FxBundle>();

    fx_->dist.prepare(sampleRate_);
    fx_->chorus.prepare(sampleRate_);
    fx_->phaser.reset();
    fx_->space.delay.prepare(sampleRate_);
    fx_->space.reverb.prepare(sampleRate_);
    fx_->vocoder.prepare(sampleRate_);
    fx_->vocoder.setBandCount(32);
    fx_->vocoder.setUseInternalModulator(true);
    fx_->vocoder.setAttackRelease(0.008f, 0.06f);
    fx_->eqHigh.prepare(sampleRate_);
    fx_->eqHigh.setMode(abd::dsp::ShelfMode::High);
    reset();
}

void MikroViusFx::reset() noexcept
{
    silent_ = true;
    silentBlocks_ = 0;
    if (!fx_) return;

    fx_->dist.reset();
    fx_->masterDistState.reset();
    fx_->chorus.reset();
    fx_->chorusLpZ.fill(0.0f);
    fx_->phaser.reset();
    fx_->space.delay.reset();
    fx_->space.reverb.reset();
    fx_->vocoder.reset();
    fx_->eqHigh.reset();
    fx_->eqLowShelf[0].reset();
    fx_->eqLowShelf[1].reset();
    for (auto& ch : fx_->eqMidZ) ch.fill(0.0f);
    for (auto& ch : fx_->boostZ) ch.fill(0.0f);
    fx_->space.delayModPhase = 0.0f;
    fx_->space.shimBufL.fill(0.0f);
    fx_->space.shimWrite = 0;
    fx_->space.shimPhaseA = 0.0f;
    fx_->space.shimLfoPhase = 0.0f;
    fx_->space.shimFbLp = 0.0f;
    fx_->space.shimFbHp = 0.0f;
}

} // namespace abd::mikrovius
