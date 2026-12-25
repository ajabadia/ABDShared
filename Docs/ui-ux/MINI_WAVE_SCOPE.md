# `MiniWaveScope` — Visor de Onda Pequeño (`ABDShared`)

> **Tipo:** Guía de componente · **Alcance:** Visor compacto de forma de onda en canvas (`ABDShared/Components/Scope/miniWaveScope.js`, `@abdsynths/shared/components`) · **Estado:** ✅ Vigente (`2026-12-21`)

> **Propósito:** Pintar una ventana corta de muestras en un canvas compacto con estética de osciloscopio retro (persistencia de fósforo, escalones de DAC, retícula). Es una **pantalla**: no toca el hilo de audio ni analiza espectro.

- **Módulo:** `Components/Scope/miniWaveScope.js`
- **Export:** `@abdsynths/shared/components` (`MiniWaveScope`) y `@abdsynths/shared/components/scope/miniWaveScope.js`
- **Test:** `Components/Scope/miniWaveScope.test.js`
- **Estilos:** No necesita hoja CSS propia; los colores se pasan por opciones (resolviendo tokens CSS del tema activo vía `getComputedStyle`, p. ej. `getComputedStyle(host).getPropertyValue('--color-accent').trim()`).

---

## 1. Qué es y qué NO es

| Es | No es |
| --- | --- |
| Un visor de una ventana de 128 muestras (configurable). | Un analizador de espectro: para eso está `SpectrumPlotter`. |
| Una pantalla ligera para una esquina de panel. | El scope completo de la suite: eso es `@abdsynths/shared/scope` (`createScope`). |
| Un componente que pinta lo que recibe. | Un lector del motor: no consulta el DSP ni mide niveles reales. |

## 2. Las dos formas de alimentarlo

**1. Muestras reales (lo normal en un plugin):** el host llama a `setSamples()` desde el temporizador de su editor.

```js
import { MiniWaveScope } from '@abdsynths/shared/components';

const cs = getComputedStyle(canvasEl);
const scope = new MiniWaveScope(canvasEl, {
  bits: 8,
  stepped: true,
  lineColor: cs.getPropertyValue('--color-success').trim() || undefined,
});

const timer = setInterval(() => {
  const frame = engine.readScopeBuffer();   // Float32Array en -1..1
  scope.setSamples(frame);
}, 33);
```

`setSamples` recorta a `-1..1`, sustituye `NaN` por silencio, cuantiza a `bits` y repinta. A partir de ahí el visor **deja de inventar la onda**: `tick()` no vuelve a tocarla.

**2. Onda sintética de reposo (`idle`):** si no hay muestras, el visor puede animarse solo para que el panel no parezca apagado.

```js
scope.updateFromEngine({ level: 0.5, frequency: 440, sounding: true });
scope.start();   // requestAnimationFrame + tick sintético
scope.stop();
```

Esa onda cuadrada es **decorativa**: sale de `level`/`frequency`, no de ninguna señal medida.

## 3. Opciones

| Opción | Por defecto | Efecto |
| --- | --- | --- |
| `lineColor` | `#00e676` | Color de la traza cuando suena (pasar token vía `getComputedStyle`). |
| `idleColor` | `rgba(126,155,181,0.35)` | Color de la traza en silencio. |
| `gridColor` | `rgba(0,230,118,0.12)` | Retícula. |
| `stepped` | `true` | Dibuja escalones de DAC en vez de curva suave. |
| `bits` | `8` | Resolución de la cuantización. |
| `bufferLength` | `128` | Muestras por barrido. |
| `decayStyle` | `rgba(10,14,20,0.35)` | Capa de persistencia pintada antes de cada traza. |

## 4. Casos borde y limpieza

- `destroy()` detiene el bucle y deja el buffer a cero.
- Si el canvas no tiene contexto 2D (jsdom o entorno headless), `draw()` no pinta y **no lanza**.
- Con `width` o `height` a cero no dibuja nada (sin división por cero).
- `bufferLength: 1` no rompe la geometría (`sliceWidth` cae al ancho completo).

---

## Documentos Relacionados

- [Guía de Integración Scope](../integration/SCOPE_INTEGRATION_GUIDE.md)
- [Guía del Sistema de Diseño y Estilos](STYLES_GUIDE.md)
- [Guía de UnitKit y Shells](UNIT_UI_KIT_AND_SHELL_GUIDE.md)
