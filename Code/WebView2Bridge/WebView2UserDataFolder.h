#pragma once

#include <juce_core/juce_core.h>

#if JUCE_WINDOWS
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#endif

namespace abd::webview2
{
/**
    Carpeta de datos de WebView2 aislada por proceso (`S11.3`).

    Vive bajo `userApplicationDataDirectory`, nunca junto al `.exe` (Program Files
    es de solo lectura) ni en `tempDirectory`. El ultimo tramo es el PID, porque
    una instancia huerfana de `msedgewebview2.exe` bloquea la carpeta y deja al
    plugin sin UI.

    `WEBVIEW2_USER_DATA_FOLDER` sustituye la base (utilidad de diagnostico y
    bancadas); en ese caso el aislamiento por PID se sigue aplicando.

    @param productFolderName  subcarpeta del producto bajo `ABDSynths`
                              (por ejemplo `"ABDJUNiO601"`).
*/
inline juce::File webView2UserDataFolder (const juce::String& productFolderName)
{
    const auto envDir = juce::SystemStats::getEnvironmentVariable ("WEBVIEW2_USER_DATA_FOLDER", "").trim();

    const auto base = envDir.isNotEmpty()
                          ? juce::File (envDir)
                          : juce::File::getSpecialLocation (juce::File::userApplicationDataDirectory)
                                .getChildFile ("ABDSynths")
                                .getChildFile (productFolderName)
                                .getChildFile ("WebView2");

#if JUCE_WINDOWS
    const auto pid = static_cast<juce::uint32> (::GetCurrentProcessId());
#else
    const auto pid = static_cast<juce::uint32> (juce::Time::getMillisecondCounter());
#endif

    auto pidDir = base.getChildFile (juce::String (pid));
    pidDir.createDirectory();
    return pidDir;
}
} // namespace abd::webview2
