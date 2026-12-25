# Hub Web Único, Compilación Multiplataforma, CMake Declarativo y Testing

> **Tipo:** Estándar de Infraestructura `F4` · **Alcance:** Dev server unificado, `build.bat`/multiplataforma, `SynthFactory.cmake` y estrategia `Vitest` + `CTest` · **Estado:** 📋 Especificado para Fase F4 (`2026-12-22`)

Documenta la unificación de herramientas de desarrollo, compilación y pruebas prevista para la Fase F4 de [01_ROADMAP_SYNTH_FACTORY.md](01_ROADMAP_SYNTH_FACTORY.md), eliminando servidores Vite duplicados, scripts `build.bat` artesanales y ficheros `CMakeLists.txt` repetidos.

---

## 1. Hub Web Único (`abd-tools web:hub`)

Levantar un servidor Vite independiente por sintetizador multiplica puertos y configuraciones repetidas. En `Synth Factory v3`:

- **Puerto único (`http://127.0.0.1:5300`):** `abd-tools web:hub` arranca un único servidor local con cabeceras `Cross-Origin-Opener-Policy: same-origin` y `Cross-Origin-Embedder-Policy: require-corp` (`COOP/COEP`) necesarias para `AudioWorklet` y WASM.
- **Enrutado dinámico por manifiesto:** sirve `/gallery` (escaparate `UnitKit v3`) y `/synth/<ProductId>` bajo demanda leyendo `suite_products.json` y cada `<Repo>/synth.manifest.json` + su `.wasm` compilado.
- **Modo nativo HMR:** los binarios `Standalone` / `VST3` / `CLAP` en Debug pueden apuntar su `ABD_DEV_URL` a `http://127.0.0.1:5300/synth/<ProductId>` sin lanzar 20 procesos Node simultáneos.

---

## 2. Orquestador Multiplataforma (`abd-tools synth:build`)

Cada repositorio de sintetizador sustituye sus `build.bat` largos y su `wasm/build_wasm.bat` por wrappers mínimos de 3 líneas (`build.bat` en Windows y `build.sh` en POSIX) que delegan en `node ../ABDShared/Scripts/abd-tools.mjs synth:build`:

| Perfil (`--target`) | Plataforma / Toolchain | Artefactos Emitidos |
|---|---|---|
| `win-x64` | MSVC / Ninja x64 | `Standalone (.exe)`, `CLAP`, `VST3`, `VST2`, `WASM` |
| `win-x86` | MSVC Win32 IA-32 (`V-Machine`) | `VST2` 32 bits (`/arch:IA32` opcional) |
| `linux-x64` | GCC / Clang + X11/ALSA/WebKitGTK | `Standalone`, `CLAP`, `VST3`, `VST2` |
| `macos-universal` | Clang Apple (`arm64;x86_64`) en macOS/CI | `Standalone (.app)`, `CLAP`, `VST3`, `AUv2 (.component)`, `VST2` |
| `rpi-arm64` | GCC/Clang `aarch64-linux-gnu` | `Standalone` headless/WebView ARM64 |
| `embedded-float32` | `ABD_EMBEDDED_FLOAT32=1`, `ABD_EMBEDDED_STATIC=1`, `-fno-exceptions -fno-rtti` | Núcleo DSP estático para MCU (`felucca-bsp`) |

---

## 3. `CMakeLists.txt` Uniforme de ~12 Líneas (`SynthFactory.cmake`)

Todo sintetizador *Thin-Shell* unifica `CMakeLists.txt` y `dry/CMakeLists.txt` en un único `CMakeLists.txt` raíz que delega en `ABDShared/Code/PluginWrapper/SynthFactory.cmake`:

- `abd_declare_synth_from_manifest(MANIFEST synth.manifest.json)` lee `productId`, `vst3Tuid`, `auSubtype`, `bundleId`, `engine` y `customSources` usando `string(JSON ...)` nativo de CMake 3.22+.
- Registra automáticamente el adaptador `StandaloneSynthAdapter`, la copia embebida de `WebUI/dist`, los targets `CLAP` / `VST3` / `VST2` / `AUv2` / `Standalone`, y la batería `abd_add_synth_certification_tests(...)`.

---

## 4. Estrategia de Testing (`Vitest` + `CTest` + Smoke `Playwright`)

- **Por qué mantener `Vitest` (y NO migrar a Jest ni `node:test`):** toda la suite WebUI usa `Vite`, módulos ESM nativos, TypeScript y alias `@abdsynths/shared/*`. `Vitest` reutiliza exactamente el mismo grafo de resolución y transformación de `Vite` en `< 1 s` por repositorio; cambiar de runner obligaría a mantener una segunda configuración de alias/TS sin ninguna ganancia técnica.
- **Mejora DRY en `F4`:** configuración única `createSynthVitestConfig()` + `ABDShared/tests/setup.js` (que ya incluye `PointerEvent` y el polyfill Canvas 2D compartido) y `runStandaloneSynthCertification(manifest)` para no duplicar `Tests/suiteCompliance.test.js` ni mocks en cada sinte.
- **`Playwright` reservado al humo real:** las pruebas unitarias/DOM siguen en `Vitest` (JSDOM) por velocidad, dejando `Playwright` exclusivamente para un *smoke* visual y de audio WebAssembly contra el servidor único `web:hub`.
