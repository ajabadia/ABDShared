# Acta de verificación en equipo limpio (Windows 11) — plantilla `T7.5`

> **Tipo:** plantilla de acta · **Norma:** [`CALIDAD_Y_ESTANDARES_VST3.md`](../architecture/CALIDAD_Y_ESTANDARES_VST3.md) §11 (`S11.11`, `S11.12`) · **Bloque:** [`ROADMAP.md`](../../ROADMAP.md) `T7.5`.
> **Para qué:** dar por buena una release solo después de instalar en una máquina Windows 11 **sin** Visual Studio, sin JUCE, sin el repositorio y sin WebView2 Runtime preinstalado (o con el runtime mínimo soportado), y comprobar que la UI no depende de nada de la máquina de desarrollo.
> **Cómo se usa:** una copia de esta plantilla por plugin y release, con el nombre `Acta_T7.5_<plugin>_<version>_<fecha>.md`. No se marca `T7.5` como cumplido en `ROADMAP.md` hasta que exista un acta cerrada.

## 1. Identificación

| Campo | Valor |
|---|---|
| Plugin / formato | |
| Versión y build (`kBuildNumber` o `JUNO_BUILD_VERSION`) | |
| Fecha del acta y responsable | |
| Instalador usado (SHA-256) | |
| Windows 11 (edición / build / idioma) | |
| WebView2 Runtime presente antes de instalar | `sí` / `no` · versión |

## 2. Preparación del equipo limpio

- [ ] Máquina virtual o PC recién instalado: **sin** Visual Studio, **sin** JUCE, **sin** el repositorio `ABDSynths` en disco.
- [ ] `git`, `cmake` y cualquier SDK ausentes del `PATH` (no debe poder compilarse nada).
- [ ] WebView2 Runtime **no** preinstalado: se instala como dependencia del instalador o se deja que el Evergreen lo resuelva.
- [ ] Copia del instalador descargada fuera del árbol de trabajo y verificada su SHA-256.
- [ ] Punto de restauración o instantánea tomada antes de instalar.

## 3. Instalación

- [ ] El instalador termina sin errores y sin pedir credenciales de desarrollo.
- [ ] Rutas creadas: `%APPDATA%\ABDSynths\<plugin>\WebView2` (S11.3). **No** debe aparecer ninguna carpeta `WebView2` junto al `.exe` ni en `%TEMP%`.
- [ ] `dumpbin /DEPENDENTS` sobre el binario instalado: **sin** `WebView2Loader.dll` (S11.2).
- [ ] El binario no contiene rutas del repositorio del desarrollador (`strings` sobre el `.exe`/`.vst3` sin `D:\desarrollos` ni `ABDSynth`).

## 4. Recorrido de la interfaz (S11.11)

| Zona | Abre | Sin pantalla en blanco/negro | Sin 404 | Observaciones |
|---|---|---|---|---|
| Editor principal | [ ] | [ ] | [ ] | |
| Modales (About, SysEx, Bank Manager) | [ ] | [ ] | [ ] | |
| Carga de un banco / librería | [ ] | [ ] | [ ] | |
| Carga y guardado de presets | [ ] | [ ] | [ ] | |
| Cambio de tema | [ ] | [ ] | [ ] | |
| Cerrar y reabrir en el DAW (VST3) | [ ] | [ ] | [ ] | |

- [ ] En el log del plugin no aparece `[RESOURCE] ... Not found`, ni lecturas de disco del repositorio, ni rutas con `__FILE__`.
- [ ] Los recursos secundarios (bancos, presets, IRs, fuentes) funcionan solo con el binario instalado (S11.10).
- [ ] `pluginval` (§10.1) en nivel 5 pasa en el equipo limpio.

## 5. Cierre

| Resultado | |
|---|---|
| Veredicto | `APTO` / `NO APTO` |
| Defectos abiertos (con `S11.x` incumplida) | |
| Evidencias adjuntas (log, capturas, salida de `dumpbin`) | |

> Un acta `NO APTO` deja el bloque `T7.*` abierto: el defecto se registra con la regla `S11.x` que incumple y no se marca `T7.5` hasta repetir la prueba con el arreglo.
