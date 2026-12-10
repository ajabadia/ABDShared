# Legacy JUCE C++ Modules Archive (`_Deprecados/Code_JUCE/`)

- **Archived Date:** 2026-12-09
- **Superseding Architecture:** `ADR-010` (`PluginWrapper` over CLAP + `clap-wrapper` + CHOC + `miniaudio` + `libremidi` + pure C++20 DSP/SynthCore).
- **Status:** Frozen / archived only. Do not link from active targets or CI.

## Archived Modules & Replacements

| Archived Location | Legacy Purpose | Active C++20 / JS Replacement |
|---|---|---|
| `AutoUpdater/` | Background GitHub updater using `juce::Thread` | Native/WebUI updater via `window.__ABD_BRIDGE__` |
| `AudioComparator/` | A/B spectral & alignment comparator using `juce::dsp` | Headless C++20 DSP analysis / Python CLI tools |
| `AudioSecurity/` | Sample loader & validation using `juce_audio_formats` | `Code/DspCore/MinimalWavCodec.h` + `Scripts/qa/security_scan.mjs` |
| `LcdDisplay/` | `juce::Component` 2-line character LCD | `Components/LcdDisplay/universalLcd.js` + `displayStateBus.js` |
| `StudioTopology/` | `juce_gui_extra` WebView topology panel | `Components/PatchCables/` + `UnitKit/` |
| `WebView2Bridge/` (`JuceWebView2Component`, `WebView2ResourceProvider`, `testing/`) | JUCE 8 `WebBrowserComponent` & binary-data gates | `Code/PluginWrapper/ChocWebViewHost.h` + `Scripts/webui/verify_embedded_bundle.mjs` + `ColdStartWatch.h` + `CalibrationBridgeDispatch.h` |
| `BankManager/` (`ABDBankManagerCore`, `BankManagerWebViewAdapter`, `FactoryContentLoader`, `HardwareMidiPipe`, `Pro800Midi`) | `ValueTree` & `juce::Midi*` bank adapters | `Code/BankManager/PresetMigration.h`, `PresetRandomizer.h`, `Scripts/webui/sync_abdbank.mjs` |
| `MidiKeyboard/` (`JuceMidiKeyboardComponent`, `MidiKeyboardFloatingWindow`, `MidiKeyboardResourceProvider`) | JUCE `WebBrowserComponent` keyboard wrapper | `Code/MidiKeyboard/src/` (WebUI) + `ChocWebViewHost` |
| `HardwareMidiDetect/` (`JuceHardwareMidiPicker`, `JuceMidiHardwareBackend`, `HardwareMidiDetector`, etc.) | `juce::AudioDeviceManager` MIDI picker | `Code/HardwareMidiDetect/HardwareContract.h`, `MidiHardwareBackend.h`, `LibreMidiHardwareBackend.h` |
| `HardwareDrivers/` (`MidiLearnManager.h`, `NRPNParser`, `HardwareController`, `FskAudioModem`, `JunoTapeModem`, etc.) | `juce_core`/`juce_audio_devices` drivers & SysEx helpers | `Code/HardwareDrivers/MidiLearnCore.h`, `HardwareMidiTransport.h`, `SysExCodec.*`, `CasioNibbleCodec.*`, `Code/SynthCore/{NrpnCodec,MidiClockEmitter,MidiModDecimator,MidiChannelFilter}.h` |
| `Scope/JUCE/` & `Scope/StandaloneDemo/` | `juce::Component` & `juce_add_gui_app` demo | `Code/Scope/Source/Core/` (`ABDScopeCoreHeaders` / `ABDScopeCore` interface) |
| `visualizers/Waterfall3DComponent.*` | JUCE 3D visualizer | `Code/visualizers/SpectralCanvasVisualizer.js` + `PreScanPoint.h` |
| `tests/` (`test_HardwareMidiDetector*`, `test_JuceMidiHardwareBackend*`, `test_MidiEndpointSafetyPolicy*`) | JUCE-linked unit tests | `Code/tests/P4CoreTests.cpp` (`ABDShared_P4Core_Tests`) |
