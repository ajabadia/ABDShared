#pragma once

#include "IPluginEngine.h"

#include <atomic>
#include <cstdint>

namespace abd::plugin
{

/**
 * @brief Routes one WebUI parameter write to the right thread.
 *
 * Several engines keep their parameters in plain members (ABDEep, ABDMCX0X,
 * ABDModular, the MikroVius DSP), so the GUI thread must not write them while
 * the audio thread renders a block.
 *
 * - Plugin processing: the value goes to the audio thread through push(), and
 *   that thread applies it once at the start of the next block.
 * - Plugin idle: the engine is written straight away. A host can stop calling
 *   process() (idle instrument, transport stopped) and the value would never
 *   arrive through the queue.
 *
 * @param engine        Engine that receives the value.
 * @param isProcessing  True while the audio thread is inside process().
 * @param index         Parameter index.
 * @param value         Plain parameter value.
 * @param push          Sends the value to the audio thread queue.
 * @return true when the engine was written directly, false when the value went
 *         to the audio thread instead.
 */
template <typename PushFn>
bool routeGuiParamWrite(IPluginEngine* engine,
                        const std::atomic<bool>& isProcessing,
                        std::uint32_t index,
                        float value,
                        PushFn&& push) noexcept
{
    if (engine == nullptr)
        return false;

    if (isProcessing.load(std::memory_order_acquire))
    {
        push(index, value);
        return false;
    }

    engine->setParamByIndex(index, value);

    // The audio thread may have started between the check and the write. Hand
    // the same value over so the next block applies it again and the engine
    // settles on it.
    if (isProcessing.load(std::memory_order_acquire))
    {
        push(index, value);
        return false;
    }

    return true;
}

} // namespace abd::plugin
