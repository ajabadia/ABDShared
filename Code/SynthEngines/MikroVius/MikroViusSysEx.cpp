#include "MikroViusSysEx.h"

#include <algorithm>

namespace abd::mikrovius
{

namespace
{
bool isVirusSingleHeader(const std::uint8_t* d, std::size_t len) noexcept
{
    // F0 00 20 33 01 <dev> 10 <bank> <prog>
    return d != nullptr && len >= kVirusSysExSingleSize
        && d[0] == 0xF0
        && d[1] == 0x00
        && d[2] == 0x20
        && d[3] == 0x33
        && d[4] == 0x01
        && d[6] == 0x10
        && d[266] == 0xF7;
}
} // namespace

std::uint8_t computeVirusChecksum(const std::uint8_t* msg, std::size_t len) noexcept
{
    if (msg == nullptr || len < kVirusSysExSingleSize)
        return 0;
    std::uint32_t sum = 0;
    // Sum deviceId (index 5) through last patch byte (index 264)
    for (std::size_t i = 5; i < 265; ++i)
        sum += msg[i];
    return static_cast<std::uint8_t>(sum & 0x7Fu);
}

bool parseSysExSingle(const std::uint8_t* data, std::size_t len, MikroViusPatch& outPatch, bool verifyChecksum) noexcept
{
    if (!isVirusSingleHeader(data, len))
        return false;

    if (verifyChecksum && computeVirusChecksum(data, kVirusSysExSingleSize) != (data[265] & 0x7Fu))
        return false;

    MikroViusPatch patch = makeInitPatch();
    for (int i = 0; i < kPatchSize; ++i)
        patch.bytes[static_cast<std::size_t>(i)] = static_cast<std::uint8_t>(data[kVirusSysExHeaderSize + static_cast<std::size_t>(i)] & 0x7Fu);

    outPatch = patch;
    return true;
}

std::size_t parseSysExBank(const std::uint8_t* data, std::size_t len, std::vector<MikroViusPatch>& outPatches, bool verifyChecksum)
{
    if (data == nullptr || len < kVirusSysExSingleSize)
        return 0;

    std::size_t count = 0;
    for (std::size_t i = 0; i + kVirusSysExSingleSize <= len; ++i)
    {
        if (data[i] == 0xF0)
        {
            MikroViusPatch p {};
            if (parseSysExSingle(data + i, len - i, p, verifyChecksum))
            {
                outPatches.push_back(p);
                ++count;
                i += kVirusSysExSingleSize - 1;
            }
        }
    }
    return count;
}

std::vector<std::uint8_t> serializeSysExSingle(const MikroViusPatch& patch,
                                               std::uint8_t deviceId,
                                               std::uint8_t bank,
                                               std::uint8_t program)
{
    std::vector<std::uint8_t> msg(kVirusSysExSingleSize, 0);
    msg[0] = 0xF0;
    msg[1] = 0x00;
    msg[2] = 0x20;
    msg[3] = 0x33;
    msg[4] = 0x01;
    msg[5] = static_cast<std::uint8_t>(deviceId & 0x7Fu);
    msg[6] = 0x10;
    msg[7] = static_cast<std::uint8_t>(bank & 0x7Fu);
    msg[8] = static_cast<std::uint8_t>(program & 0x7Fu);
    for (int i = 0; i < kPatchSize; ++i)
        msg[kVirusSysExHeaderSize + static_cast<std::size_t>(i)] = static_cast<std::uint8_t>(patch.bytes[static_cast<std::size_t>(i)] & 0x7Fu);
    msg[265] = computeVirusChecksum(msg.data(), msg.size());
    msg[266] = 0xF7;
    return msg;
}

bool loadRaw256(const std::uint8_t* data, std::size_t len, MikroViusPatch& outPatch) noexcept
{
    if (data == nullptr || len < static_cast<std::size_t>(kPatchSize))
        return false;
    MikroViusPatch p = makeInitPatch();
    for (int i = 0; i < kPatchSize; ++i)
        p.bytes[static_cast<std::size_t>(i)] = static_cast<std::uint8_t>(data[i] & 0x7Fu);
    outPatch = p;
    return true;
}

bool loadPanelForm(const std::uint8_t* data, std::size_t len, MikroViusPatch& outPatch) noexcept
{
    if (data == nullptr || len < static_cast<std::size_t>(kPatchSize))
        return false;
    MikroViusPatch p {};
    if (!loadRaw256(data, kPatchSize, p))
        return false;
    if (len >= static_cast<std::size_t>(kPatchSize + kShimmerSize))
    {
        for (int i = 0; i < kShimmerSize; ++i)
            p.shim[static_cast<std::size_t>(i)] = static_cast<std::uint8_t>(data[kPatchSize + i] & 0x7Fu);
    }
    outPatch = p;
    return true;
}

} // namespace abd::mikrovius
