// JsonParserInternal.h - Declaracion del analizador JSON (uso interno).
//
// El parser se define en dos unidades (estructura y escaneo) para que cada
// fichero quede corto. La clase no forma parte de la API: solo FirmwarePackage
// usa JsonParser.

#pragma once

#include <cstddef>
#include <cstdint>
#include <string>

#include "firmware/Json.h"

namespace bdmcs48::firmware::detail {

class Parser {
public:
    explicit Parser(const std::string& text) : text_(text) {}

    bool parse(JsonValue& out);
    const std::string& error() const { return error_; }

private:
    bool fail(const std::string& message);
    void skipWhitespace();
    bool parseValue(JsonValue& out, std::size_t depth);
    bool parseObject(JsonValue& out, std::size_t depth);
    bool parseArray(JsonValue& out, std::size_t depth);
    bool parseString(std::string& out);
    bool parseHex4(std::uint32_t& out);
    static void appendUtf8(std::uint32_t code, std::string& out);
    bool parseNumber(JsonValue& out);
    static bool isDigit(char c) { return c >= '0' && c <= '9'; }

    const std::string& text_;
    std::size_t position_ = 0;
    std::string error_;
};

} // namespace bdmcs48::firmware::detail
