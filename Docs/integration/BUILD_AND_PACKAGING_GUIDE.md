# Guía de Compilación, Firmado y Despliegue Multiplataforma

> **Tipo:** Procedimiento · **Alcance:** Toda la suite `ABDSynths` (`CLAP`, `VST3`, `AUv2`, `Standalone` vía `PluginWrapper`) · **Estado:** ✅ Vigente (`2026-12-25`)

Este documento describe el pipeline de compilación, empaquetado, firmado digital y generación de instaladores para los formatos **CLAP, VST3, AUv2 y Standalone** de la suite usando `ABDShared::PluginWrapper` (`ADR-010`) y CMake.

> **SSOT relacionados:** [`PLUGIN_WRAPPER_DRY_STANDARD.md`](../architecture/PLUGIN_WRAPPER_DRY_STANDARD.md), [`DIAGNOSTIC_PROBE_INTEGRATION_GUIDE.md`](DIAGNOSTIC_PROBE_INTEGRATION_GUIDE.md) (`ABDShared::DiagnosticProbe`), [`CALIDAD_Y_ESTANDARES_VST3.md`](../architecture/CALIDAD_Y_ESTANDARES_VST3.md) §11 y el acta de comprobación por release [`CLEAN_MACHINE_VERIFICATION_CHECKLIST.md`](CLEAN_MACHINE_VERIFICATION_CHECKLIST.md) (`T7.5`). Conforme a [`ADR-003`](../decisions/ADR-003-2026-integration-puente-telemetria.md) §2.8: usar WiX 4/5 (`wix build`), `--keychain-profile` o API key en `notarytool` (nunca `--apple-id`/`--password` en claro), generador CMake por defecto y universal macOS `x86_64;arm64`.

---

## 1. Configuración de Metadatos del Plugin
> **SSOT (`ADR-010`):** usar [`PLUGIN_WRAPPER_DRY_STANDARD.md`](../architecture/PLUGIN_WRAPPER_DRY_STANDARD.md) y [`PLUGIN_WRAPPER_INTEGRATION_GUIDE.md`](PLUGIN_WRAPPER_INTEGRATION_GUIDE.md) (`abd_add_synth_plugin`).

---

## 2. Receta de Empaquetado macOS (CLAP / AU / VST3 / Universal Binary + Notarización)

### Paso 1: Compilar binario universal optimizado
```bash
cmake -B build -DCMAKE_BUILD_TYPE=Release -DCMAKE_OSX_ARCHITECTURES="x86_64;arm64" ..
cmake --build build --config Release --parallel $(sysctl -n hw.ncpu)
```

### Paso 2: Firmado de código y Notarización de Apple (`--keychain-profile`)
```bash
codesign --force --timestamp --options runtime --sign "Developer ID Application: Tu Nombre (ID)" ABD<SYNTH>.clap
codesign --force --timestamp --options runtime --sign "Developer ID Application: Tu Nombre (ID)" ABD<SYNTH>.vst3
codesign --force --timestamp --options runtime --sign "Developer ID Application: Tu Nombre (ID)" ABD<SYNTH>.component

pkgbuild --component ABD<SYNTH>.clap --install-location /Library/Audio/Plug-Ins/CLAP ABD_CLAP.pkg
pkgbuild --component ABD<SYNTH>.vst3 --install-location /Library/Audio/Plug-Ins/VST3 ABD_VST3.pkg
pkgbuild --component ABD<SYNTH>.component --install-location /Library/Audio/Plug-Ins/Components ABD_AU.pkg
productbuild --synthesize --package ABD_CLAP.pkg --package ABD_VST3.pkg --package ABD_AU.pkg distribution.xml
productbuild --distribution distribution.xml --sign "Developer ID Installer: Tu Nombre (ID)" ABD_Setup_Mac.pkg

# Guardar credenciales una sola vez: xcrun notarytool store-credentials "ABD-notary" --apple-id ... --team-id ...
# En CI usar --key / --key-id / --issuer desde secretos (nunca --apple-id/--password en claro en logs).
xcrun notarytool submit ABD_Setup_Mac.pkg --keychain-profile "ABD-notary" --wait
xcrun stapler stapler ABD_Setup_Mac.pkg
```

---

## 3. Receta de Empaquetado Windows (MSI con WiX 4/5)

### Paso 1: Compilar en Release
> **SSOT:** usar el generador CMake por defecto (`cmake -B build -A x64 -DCMAKE_BUILD_TYPE=Release`) y el procedimiento de [`PLUGIN_WRAPPER_INTEGRATION_GUIDE.md`](PLUGIN_WRAPPER_INTEGRATION_GUIDE.md) §4 (flags VS 18 BuildTools en [`CLEAN_MACHINE_VERIFICATION_CHECKLIST.md`](CLEAN_MACHINE_VERIFICATION_CHECKLIST.md) §0.6).

### Paso 2: Crear instalador `.msi` con WiX 4/5 (`wix build`)
Conservar el mismo `UpgradeCode` GUID entre versiones para que `MajorUpgrade` reconozca instalaciones previas en `Common Files\CLAP` y `Common Files\VST3` (WiX 3 `candle`/`light` está obsoleto según [`ADR-003`](../decisions/ADR-003-2026-integration-puente-telemetria.md) §2.8):

```xml
<Wix xmlns="http://wixtoolset.org/schemas/v4/wxs">
  <Package Name="ABD Synth Hybrid" Manufacturer="ABD Synths" Version="1.0.0"
           UpgradeCode="7E4B31A8-2D85-4E7B-9E39-D3E643DF9B12" Scope="perMachine">
    <MajorUpgrade DowngradeErrorMessage="Ya existe una versión posterior instalada." />
    <MediaTemplate EmbedCab="yes" />
    <StandardDirectory Id="ProgramFiles64Folder">
      <Directory Id="CommonFilesFolder" Name="Common Files">
        <Directory Id="CLAPFolder" Name="CLAP">
          <Component Id="ClapComponent" Guid="B871C204-91A2-4E88-A123-1F4A8C7D9011">
            <File Source=".\build\Release\ABDSynth.clap" />
          </Component>
        </Directory>
        <Directory Id="VST3Folder" Name="VST3">
          <Component Id="PluginComponent" Guid="A983E712-4521-4890-B023-F7C3D8214E15">
            <File Source=".\build\Release\VST3\ABDSynth.vst3" />
          </Component>
        </Directory>
      </Directory>
    </StandardDirectory>
    <Feature Id="MainFeature" Title="Plugins CLAP y VST3">
      <ComponentRef Id="ClapComponent" />
      <ComponentRef Id="PluginComponent" />
    </Feature>
  </Package>
</Wix>
```
```powershell
wix build Bundle.wxs -o ABD_Setup_Win.msi
```

---

## 4. Diagnóstico, Audio Fallback, WebAudio y Checklist QA

> **SSOT:**
> - **Fallback de audio en 3 pasos `(0,2)->(2,2)` y Settings JSON:** [`PLUGIN_WRAPPER_DRY_STANDARD.md`](../architecture/PLUGIN_WRAPPER_DRY_STANDARD.md) §3.5 y §3.8.
> - **Sonda 440 Hz y tabla de aislamiento de fallos:** [`DIAGNOSTIC_PROBE_INTEGRATION_GUIDE.md`](DIAGNOSTIC_PROBE_INTEGRATION_GUIDE.md).
> - **Ciclo de vida WebAudio, auto-unlock y defaults audibles:** [`SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md`](../architecture/SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md) §5.8.
> - **QA Pre-Lanzamiento, `pluginval` nivel 10 y cold-scan `< 1.5 s`:** [`PLUGINVAL_Y_CONVENCIONES_CI.md`](../architecture/PLUGINVAL_Y_CONVENCIONES_CI.md) §1 y [`CALIDAD_Y_ESTANDARES_VST3.md`](../architecture/CALIDAD_Y_ESTANDARES_VST3.md).

---

## 4. Empaquetado Automatizado y CRT `/MT`

- En Windows todos los binarios de plugin y standalone enlazan CRT estático (`/MT`), validado por `abd-tools binary:deps`.
- El empaquetado de artefactos multi-OS para `ABDSynths-releases` y `ABDPluginManager` se ejecuta vía `abd-tools synth:package` y `.github/workflows/reusable-synth-release.yml` (véase [`11_PORTAL_WEB_RELEASES_E_INSTALADOR_SUITE.md`](../factory/11_PORTAL_WEB_RELEASES_E_INSTALADOR_SUITE.md) y [`AUTO_UPDATER_RELEASES.md`](AUTO_UPDATER_RELEASES.md)).
