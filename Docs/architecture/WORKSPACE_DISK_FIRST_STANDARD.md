# Estándar de Workspace Obligatorio y Operación Disk-First (WORKING FOLDER)

> **Tipo:** Estándar · **Alcance:** Toda la suite `ABDSynths` (Standalone, CLAP, VST3, AUv2, VST2 y host `ABDMCX0X`) · **Estado:** ✅ Vigente (`2026-12-21`)  
> **Relación:** Amplía [ADR-011](../decisions/ADR-011-2026-bank-manager-unificado-y-workspace-bancos.md) y se integra con [BANK_MANAGER_INTEGRATION.md](../integration/BANK_MANAGER_INTEGRATION.md).

---

## 1. Principio Rector: 100 % Disk-First

Todos los sintetizadores de la suite operan **exclusivamente sobre disco** a través del directorio de trabajo compartido (`<SuiteWorkspaceRoot>`, configurado en `%APPDATA%/ABDSynths/suite_config.json` como `banksRootDir`).

Los bancos embebidos en el binario o distribuidos como adjuntos cumplen **únicamente función de semilla (*seed*)** para poblar el disco la primera vez; en ejecución normal, tanto el motor DSP como el Bank Manager leen y escriben siempre desde `<SuiteWorkspaceRoot>`.

---

## 2. Reglas Obligatorias de Arranque (Bootstrap & Gate)

### 2.1. Gate bloqueante si no hay `WORKING FOLDER`
- Al iniciar cualquier instrumento (Standalone o plugin), `BanksWorkspaceService` verifica si existe `banksRootDir` en `suite_config.json` y si dicha ruta existe en disco.
- **Si no está configurado o la carpeta no existe**:
  - No se crea silenciosamente una carpeta por defecto ni se permite operar en modo degradado.
  - Se muestra el modal bloqueante canónico **`WorkspaceGateModal`** (`ABDShared/Components/BankManager/`), no cerrable con `Esc` ni clic fuera, explicando que debe seleccionarse o crearse el directorio de trabajo compartido de la suite.
  - Solo tras confirmar una carpeta válida (`pickBanksRootDir`), el sinte continúa su inicialización y desbloquea la interfaz.

### 2.2. Creación automática de la estructura de carpetas
Una vez validado `<SuiteWorkspaceRoot>`, el servicio garantiza (`ensureWorkspaceStructure`) la creación automática de:

```text
<SuiteWorkspaceRoot>/
├── _meta/                           # Caché de índice y metadatos globales
├── _covers/                         # Portadas WebP deduplicadas por hash
├── _originals/                      # Almacén CAS inmutable de originales importados
├── _inbox/                          # Bandeja de entrada drop-in
├── ABDSynths/
│   └── <Modelo>/                    # Ej.: ABDRMC303, ABDPro008, ABDMCX0X
│       ├── Banks/
│       │   ├── Factory/             # Bancos de fábrica (.abdbank) sembrados
│       │   └── User/                # Bancos creados/guardados por el usuario
│       └── Presets/                 # (Opcional) Sub-presets / Parts / Multis
└── <MarcaHardware>/                 # (Opcional) Dumps hardware (.syx, .mid, .wav)
    └── <ModeloHardware>/
        └── Banks/
```

### 2.3. Sembrado automático (*Factory Seed*)
- Si `<SuiteWorkspaceRoot>/ABDSynths/<Modelo>/Banks/Factory/` no contiene los bancos de fábrica esperados del instrumento, el host los **copia automáticamente** a disco de forma atómica (`.tmp` + `rename`) sin sobrescribir archivos existentes ni `.meta.json` del usuario.
- A partir de ese instante, el motor DSP monta el banco desde disco (`<SuiteWorkspaceRoot>/ABDSynths/<Modelo>/Banks/Factory/...`).
- Si el usuario borra un banco de fábrica o cambia a un `WORKING FOLDER` nuevo/vacío, el sinte detecta la ausencia y vuelve a sembrarlo automáticamente.

---

## 3. Estrategia de Distribución de Semillas (Embebido vs. Adjunto)

Para equilibrar portabilidad y tamaño de binarios (`.exe`, `.vst3`, `.clap`, `.dll`):

| Tipo de instrumento | Peso de fábrica | Estrategia de semilla (*Seed*) |
|---|---|---|
| **VA / FM / SysEx / Ligeros** (p. ej. `ABDPro008`, `ABDJUNiO601`, `ABDCZ101`) | `< 2 MB` | **Embebido en el binario** (`FactoryBankSeed { filename, embeddedData, embeddedSize }` en `BanksWorkspaceSeeder.h`). Se vuelca a `Banks/Factory/` si falta en disco; si el sinte VA no carga bancos de archivo, usar `banks.mode: "presets"` en lugar de stubs no-op. |
| **Romplers PCM / Samplers pesados** (p. ej. `ABDRMC303` ~75 MB, Akai, E-mu) | `>= 2 MB` | **Paquete adjunto** en `FactoryBanks/<Modelo>/` junto al instalador/distribución (evita cuadruplicar 75 MB en `.exe` + `.vst3` + `.clap` + `.dll`). Opcionalmente puede llevar un banco fallback ligero (`< 50 KB`) embebido como respaldo de emergencia. |

> **Nota sobre distribución:** Cuando un rompler pesado se distribuye con paquete adjunto, el host busca la semilla en orden:
> 1. `<DirectorioDelBinario>/FactoryBanks/<Modelo>/`
> 2. `<ProgramData>/ABDSynths/FactoryBanks/<Modelo>/` (instalador de sistema)
> 3. Si no se encuentra la semilla pesada, el modal ofrece al usuario importar manualmente el `.abdbank` oficial o continuar temporalmente con el fallback ligero sembrado en disco.

---

## 4. Propiedades, Portadas y Bank Manager Transversal

- Al operar siempre sobre disco, **todos** los bancos en `Banks/Factory/` y `Banks/User/` son archivos reales en `<SuiteWorkspaceRoot>`.
- La edición de propiedades (nombre, autor, descripción, etiquetas y portada WebP) persiste de forma estándar mediante `BanksWorkspaceService` + sidecar `<banco>.meta.json` + `_covers/<hash>.webp`, gestionado por un helper canónico compartido en `ABDShared` para todos los sintes.
- El **popup flotante de vista previa** (`hoverPreviewCard.js`) y el **separador redimensionable** (`sidebarSplitter.js`) forman parte de `UnifiedBankModal` en `ABDShared`.

---

## 5. Checklist de Cumplimiento por Sintetizador

1. Verifica `banksFs.getConfig().configured` al arrancar; bloquea con `WorkspaceGateModal` si es `false`.
2. Llama a `ensureWorkspaceStructure` y siembra `Banks/Factory/` antes de cargar el preset inicial.
3. Monta el banco activo del motor DSP desde la ruta en disco resuelta por `BanksWorkspaceService`.
4. Usa `UnifiedBankModal` con guardado de propiedades/portadas estándar de `ABDShared`.
