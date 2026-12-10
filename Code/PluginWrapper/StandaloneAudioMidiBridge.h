#pragma once

#include <cstdint>
#include <functional>
#include <string>
#include <string_view>

namespace abd::plugin
{

/**
 * @brief Process-level hook connecting StandaloneHost (miniaudio + libremidi)
 *        to ChocWebViewHost without coupling CLAP/VST3/VST2 to audio/MIDI hardware.
 */
struct StandaloneAudioMidiHooks
{
    bool isStandalone { false };
    std::function<std::string()> getAudioMidiStateJson;
    std::function<std::string(std::string_view settingsJson)> applyAudioMidiSettingsJson;
    std::function<void(bool isDark, std::uint32_t captionColorRgb)> setWindowTheme;
};

inline StandaloneAudioMidiHooks& getStandaloneAudioMidiHooks() noexcept
{
    static StandaloneAudioMidiHooks sHooks;
    return sHooks;
}

} // namespace abd::plugin
