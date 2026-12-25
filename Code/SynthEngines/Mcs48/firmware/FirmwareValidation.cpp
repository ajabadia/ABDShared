// FirmwareValidation.cpp - Validacion semantica del manifiesto.
//
// Separado de FirmwarePackage.cpp (parseo) para que cada fichero quede
// corto. Los helpers de lectura del JSON siguen en FirmwarePackage.cpp; aqui
// solo hacen falta addIssue e isHex64.

#include "firmware/FirmwarePackage.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <set>

#include "core/ProgramMemory.h"
#include "firmware/Json.h"

namespace bdmcs48::firmware {
namespace {
void addIssue(std::vector<ValidationIssue>& issues, std::string field, std::string message) {
    issues.push_back(ValidationIssue{std::move(field), std::move(message)});
}

bool isHex64(const std::string& text) {
    if (text.size() != 64) {
        return false;
    }
    for (const char c : text) {
        const bool digit = c >= '0' && c <= '9';
        const bool lower = c >= 'a' && c <= 'f';
        const bool upper = c >= 'A' && c <= 'F';
        if (!digit && !lower && !upper) {
            return false;
        }
    }
    return true;
}

} // namespace

bool FirmwarePackage::validate(const FirmwareManifest& manifest, std::vector<ValidationIssue>& issues) {
    bool ok = true;

    if (manifest.format != kFormatId) {
        addIssue(issues, "format", "formato '" + manifest.format + "' no soportado (se esperaba '" +
                                       kFormatId + "')");
        ok = false;
    }
    if (manifest.formatVersion != kSupportedFormatVersion) {
        addIssue(issues, "formatVersion", "version de formato " + std::to_string(manifest.formatVersion) +
                                              " no soportada (este loader entiende la " +
                                              std::to_string(kSupportedFormatVersion) + ")");
        ok = false;
    }
    if (manifest.id.empty()) {
        addIssue(issues, "id", "el id del firmware esta vacio");
        ok = false;
    }
    if (manifest.name.empty()) {
        addIssue(issues, "name", "el nombre del firmware esta vacio");
        ok = false;
    }

    if (!isKnownProfile(manifest.machine.profile)) {
        addIssue(issues, "machine.profile", "perfil '" + manifest.machine.profile + "' desconocido");
        ok = false;
    }
    if (manifest.machine.cpu.family != "mcs48") {
        addIssue(issues, "machine.cpu.family", "familia '" + manifest.machine.cpu.family +
                                                   "' no soportada (solo 'mcs48')");
        ok = false;
    }
    if (!isKnownCpuVariant(manifest.machine.cpu.variant)) {
        addIssue(issues, "machine.cpu.variant", "variante '" + manifest.machine.cpu.variant + "' desconocida");
        ok = false;
    }
    if (manifest.machine.cpu.clockHz == 0 || manifest.machine.cpu.clockHz > 20'000'000u) {
        addIssue(issues, "machine.cpu.clockHz", "reloj fuera de rango");
        ok = false;
    }

    // El mapa de memoria del core es el que manda: si el manifiesto describe
    // otra cosa, el paquete no se puede cargar en esta maquina.
    if (manifest.machine.programMemory.addressBits != core::ProgramMemory::kAddressBits) {
        addIssue(issues, "machine.programMemory.addressBits",
                 "este core implementa " + std::to_string(core::ProgramMemory::kAddressBits) +
                     " bits de direccion de programa");
        ok = false;
    }
    if (manifest.machine.programMemory.bankSizeBytes != core::ProgramMemory::kBankSize) {
        addIssue(issues, "machine.programMemory.bankSizeBytes",
                 "este core implementa bancos de " + std::to_string(core::ProgramMemory::kBankSize) +
                     " bytes");
        ok = false;
    }
    if (manifest.machine.programMemory.bankCount != core::ProgramMemory::kBankCount) {
        addIssue(issues, "machine.programMemory.bankCount",
                 "este core implementa " + std::to_string(core::ProgramMemory::kBankCount) + " bancos");
        ok = false;
    }

    // --- imagenes ---------------------------------------------------------
    std::set<std::string> imageIds;
    bool hasProgramImage = false;
    for (const ImageDescription& image : manifest.images) {
        if (image.id.empty()) {
            addIssue(issues, "images", "hay una imagen sin id");
            ok = false;
            continue;
        }
        if (!imageIds.insert(image.id).second) {
            addIssue(issues, "images." + image.id, "id de imagen duplicado");
            ok = false;
        }
        if (!isSafeRelativePath(image.file)) {
            addIssue(issues, "images." + image.id + ".file",
                     "la ruta '" + image.file + "' no es una ruta relativa segura");
            ok = false;
        }
        if (image.region != "program" && image.region != "data") {
            addIssue(issues, "images." + image.id + ".region",
                     "region '" + image.region + "' desconocida (se esperaba 'program' o 'data')");
            ok = false;
        }
        if (image.region == "program") {
            hasProgramImage = true;
            if (image.bank >= manifest.machine.programMemory.bankCount) {
                addIssue(issues, "images." + image.id + ".bank", "banco fuera de rango");
                ok = false;
            }
            const std::uint64_t end = static_cast<std::uint64_t>(image.offset) + image.size;
            if (end > manifest.machine.programMemory.bankSizeBytes) {
                addIssue(issues, "images." + image.id + ".size",
                         "offset + size (" + std::to_string(end) + ") supera el banco de " +
                             std::to_string(manifest.machine.programMemory.bankSizeBytes) + " bytes");
                ok = false;
            }
        }
        if (!image.sha256.empty() && !isHex64(image.sha256)) {
            addIssue(issues, "images." + image.id + ".sha256", "el hash debe ser 64 caracteres hex");
            ok = false;
        }
    }
    if (!hasProgramImage) {
        addIssue(issues, "images", "el paquete no declara ninguna imagen de programa");
        ok = false;
    }

    // Solapamiento dentro de la misma region y banco.
    for (std::size_t i = 0; i < manifest.images.size(); ++i) {
        for (std::size_t j = i + 1; j < manifest.images.size(); ++j) {
            const ImageDescription& a = manifest.images[i];
            const ImageDescription& b = manifest.images[j];
            if (a.region != b.region || a.bank != b.bank) {
                continue;
            }
            const std::uint64_t aEnd = static_cast<std::uint64_t>(a.offset) + a.size;
            const std::uint64_t bEnd = static_cast<std::uint64_t>(b.offset) + b.size;
            if (a.offset < bEnd && b.offset < aEnd) {
                addIssue(issues, "images." + a.id, "la imagen se solapa con '" + b.id + "'");
                ok = false;
            }
        }
    }

    // --- entradas / salidas / parametros ----------------------------------
    std::set<std::string> inputIds;
    for (const InputDescription& input : manifest.inputs) {
        if (input.id.empty()) {
            addIssue(issues, "inputs", "hay una entrada sin id");
            ok = false;
            continue;
        }
        if (!inputIds.insert(input.id).second) {
            addIssue(issues, "inputs." + input.id, "id de entrada duplicado");
            ok = false;
        }
        if (input.bits == 0 || input.bits > 32) {
            addIssue(issues, "inputs." + input.id + ".bits", "ancho fuera de rango");
            ok = false;
        }
    }

    std::set<std::string> outputIds;
    for (const OutputDescription& output : manifest.outputs) {
        if (output.id.empty()) {
            addIssue(issues, "outputs", "hay una salida sin id");
            ok = false;
            continue;
        }
        if (!outputIds.insert(output.id).second) {
            addIssue(issues, "outputs." + output.id, "id de salida duplicado");
            ok = false;
        }
    }

    std::set<std::string> parameterIds;
    for (const ParameterDescription& parameter : manifest.parameters) {
        if (parameter.id.empty()) {
            addIssue(issues, "parameters", "hay un parametro sin id");
            ok = false;
            continue;
        }
        if (!parameterIds.insert(parameter.id).second) {
            addIssue(issues, "parameters." + parameter.id, "id de parametro duplicado");
            ok = false;
        }
        if (parameter.minimum > parameter.maximum) {
            addIssue(issues, "parameters." + parameter.id, "minimo mayor que maximo");
            ok = false;
        }
        if (parameter.initial < parameter.minimum || parameter.initial > parameter.maximum) {
            addIssue(issues, "parameters." + parameter.id + ".initial",
                     "el valor inicial esta fuera del rango");
            ok = false;
        }
    }

    return ok;
}

} // namespace bdmcs48::firmware
