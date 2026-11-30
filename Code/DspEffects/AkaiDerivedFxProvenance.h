/*
   Procedencia comun de los efectos derivados de la familia Akai.

   Estas correlaciones NO son mediciones propias ni copias de codigo, taps,
   tablas o coeficientes de ningun oraculo. Solo declaran que los efectos se
   han formulado desde cero para las superficies de control observadas
   (decay, damping, pre-delay, difusion, chorus y delay).
*/
#pragma once

namespace abd::dsp::akai
{
inline constexpr const char* kDerivedFxSource = "abd-derived-clean-room";
inline constexpr const char* kDerivedFxTolerance = "sin medir";
inline constexpr const char* kDerivedFxNote =
    "reformulacion propia de la superficie de control observada; sin medicion propia";
} // namespace abd::dsp::akai
