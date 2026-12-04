# ABDShared — `DspPrimitives` (`abd::dsp`)

Primitivas DSP portables en C++20 (`header-only`, `float`-only, `JUCE-free`, *zero-alloc*, `kBlockSize = 16`) incubadas en `ABDAXModular` y promovidas a `ABDShared/Code/DspPrimitives/`.

| Cabecera | Clase | Rol |
|---|---|---|
| `abd_sample_and_hold.hpp` | `SampleAndHold` | Sample & Hold con slew exponencial y decaimiento vactrol |
| `abd_morph_osc_3340.hpp` | `MorphOsc3340` | Oscilador PolyBLEP tipo CEM3340 (Tri→Saw→Pulse, sync, PWM, sub) |
| `abd_svf_moffatt_12db.hpp` | `SvfMoffatt12dB` | Filtro TPT SVF 12 dB/oct (LP/BP/HP simultáneos + CV) |
| `abd_bbd_delay_mn3207.hpp` | `BbdDelayMn3207` | Delay analógico BBD MN3207 (buffer fijo 48000, modulación y LP) |
| `abd_analog_overdrive.hpp` | `AnalogOverdrive` | Saturación asimétrica tanh con tono y mezcla |
| `abd_wavefolder.hpp` | `Wavefolder` | Wavefolder West-Coast sin llamadas libm en bucle |
| `abd_low_pass_gate.hpp` | `LowPassGate` | Low Pass Gate tipo Buchla (modos VCA / VCF / Both + ping) |
| `abd_bob_filter.hpp` | `BobFilter` | Filtro Ladder tipo Moog/Bob 24 dB/oct |
| `abd_slew.hpp` | `SlewLimiter` | Limitador de pendiente (*portamento* / slew) |
