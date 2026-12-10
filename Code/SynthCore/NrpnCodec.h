#pragma once

#include <algorithm>
#include <array>
#include <cstdint>

namespace abd::synth
{

struct NrpnMessage
{
    int channel { 1 };           // 1..16
    std::uint16_t param { 0 };   // 0..16383 ((CC99 << 7) | CC98)
    std::uint16_t value14 { 0 }; // 0..16383 ((CC6 << 7) | CC38)
    std::uint8_t value7 { 0 };   // CC6 (0..127)
    bool hasLsb { false };
};

/**
 * @brief RT-safe, zero-allocation per-channel 14-bit NRPN state machine (CC99/98/6/38).
 */
class NrpnDecoder
{
public:
    void reset() noexcept
    {
        for (auto& ch : channels_) ch = ChannelState {};
    }

    /**
     * @brief Feeds a single MIDI CC. Returns true and populates `out` whenever Data Entry
     *        MSB (CC6) or LSB (CC38) completes an active NRPN address on that channel.
     */
    bool processCc(int channel1to16, int cc, int val, NrpnMessage& out) noexcept
    {
        if (channel1to16 < 1 || channel1to16 > 16)
            return false;
        auto& st = channels_[static_cast<std::size_t>(channel1to16 - 1)];
        const std::uint8_t v7 = static_cast<std::uint8_t>(std::clamp(val, 0, 127));

        switch (cc)
        {
            case 99: // NRPN MSB
                st.paramMsb = v7;
                st.active = true;
                return false;
            case 98: // NRPN LSB
                st.paramLsb = v7;
                st.active = true;
                return false;
            case 100: // RPN LSB cancels NRPN mode per MIDI spec
            case 101: // RPN MSB
                st.active = false;
                return false;
            case 6: // Data Entry MSB
                if (!st.active) return false;
                st.dataMsb = v7;
                st.dataLsb = 0;
                out.channel = channel1to16;
                out.param = static_cast<std::uint16_t>((static_cast<std::uint16_t>(st.paramMsb) << 7) | st.paramLsb);
                out.value7 = st.dataMsb;
                out.value14 = static_cast<std::uint16_t>(static_cast<std::uint16_t>(st.dataMsb) << 7);
                out.hasLsb = false;
                return true;
            case 38: // Data Entry LSB
                if (!st.active) return false;
                st.dataLsb = v7;
                out.channel = channel1to16;
                out.param = static_cast<std::uint16_t>((static_cast<std::uint16_t>(st.paramMsb) << 7) | st.paramLsb);
                out.value7 = st.dataMsb;
                out.value14 = static_cast<std::uint16_t>((static_cast<std::uint16_t>(st.dataMsb) << 7) | st.dataLsb);
                out.hasLsb = true;
                return true;
            default:
                return false;
        }
    }

    [[nodiscard]] static std::array<std::array<std::uint8_t, 3>, 4> encode14Bit(
        int channel1to16,
        std::uint16_t param14,
        std::uint16_t value14) noexcept
    {
        const std::uint8_t status = static_cast<std::uint8_t>(0xB0u | std::clamp(channel1to16 - 1, 0, 15));
        const std::uint8_t pMsb = static_cast<std::uint8_t>((param14 >> 7) & 0x7Fu);
        const std::uint8_t pLsb = static_cast<std::uint8_t>(param14 & 0x7Fu);
        const std::uint8_t vMsb = static_cast<std::uint8_t>((value14 >> 7) & 0x7Fu);
        const std::uint8_t vLsb = static_cast<std::uint8_t>(value14 & 0x7Fu);
        return {{
            { status, 99u, pMsb },
            { status, 98u, pLsb },
            { status, 6u,  vMsb },
            { status, 38u, vLsb },
        }};
    }

private:
    struct ChannelState
    {
        std::uint8_t paramMsb { 0 };
        std::uint8_t paramLsb { 0 };
        std::uint8_t dataMsb { 0 };
        std::uint8_t dataLsb { 0 };
        bool active { false };
    };

    std::array<ChannelState, 16> channels_ {};
};

} // namespace abd::synth
