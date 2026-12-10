#pragma once

#include "MikroViusPatch.h"
#include "MikroViusTables.h"

#include <memory>

namespace abd::mikrovius
{

class MikroViusFx
{
public:
    MikroViusFx() noexcept;
    ~MikroViusFx() noexcept;

    MikroViusFx(const MikroViusFx&) = delete;
    MikroViusFx& operator=(const MikroViusFx&) = delete;
    MikroViusFx(MikroViusFx&&) noexcept;
    MikroViusFx& operator=(MikroViusFx&&) noexcept;

    void prepare(double sampleRate) noexcept;
    void reset() noexcept;

    void processBlock(float* l, float* r, int numSamples,
                      const MikroViusPatch& patch, double bpm,
                      const MikroViusSharedTables& tables) noexcept;

    [[nodiscard]] bool isSilent() const noexcept { return silent_; }
    void wake() noexcept { silent_ = false; silentBlocks_ = 0; }

private:
    struct FxBundle;

    double sampleRate_ { 44100.0 };
    bool silent_ { true };
    int silentBlocks_ { 0 };
    std::unique_ptr<FxBundle> fx_;
};

} // namespace abd::mikrovius
