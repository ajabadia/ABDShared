#pragma once

namespace abd::midi
{

/**
 * @brief RT-safe MIDI channel filter:
 *  - paramChannel <= 0 -> Omni (accepts all channels)
 *  - messageChannel <= 0 -> channel-less/SysEx message (always accepted)
 *  - otherwise requires exact channel match (1..16)
 */
[[nodiscard]] inline bool acceptsChannel(int paramChannel, int messageChannel) noexcept
{
    if (messageChannel <= 0 || paramChannel <= 0)
        return true;
    return paramChannel == messageChannel;
}

} // namespace abd::midi
