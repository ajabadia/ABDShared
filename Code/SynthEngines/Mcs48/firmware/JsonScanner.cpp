#include "firmware/JsonParserInternal.h"

#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <string>

namespace bdmcs48::firmware {
namespace detail {

bool Parser::parseString(std::string& out) {
        ++position_; // '"'
        out.clear();

        while (position_ < text_.size()) {
            const unsigned char c = static_cast<unsigned char>(text_[position_]);
            if (c == '"') {
                ++position_;
                return true;
            }
            if (c == '\\') {
                ++position_;
                if (position_ >= text_.size()) {
                    return fail("cadena sin cerrar");
                }
                const char escape = text_[position_++];
                switch (escape) {
                case '"': out.push_back('"'); break;
                case '\\': out.push_back('\\'); break;
                case '/': out.push_back('/'); break;
                case 'b': out.push_back('\b'); break;
                case 'f': out.push_back('\f'); break;
                case 'n': out.push_back('\n'); break;
                case 'r': out.push_back('\r'); break;
                case 't': out.push_back('\t'); break;
                case 'u': {
                    std::uint32_t code = 0;
                    if (!parseHex4(code)) {
                        return false;
                    }
                    if (code >= 0xd800 && code <= 0xdbff) {
                        // Par alto: se espera un par bajo.
                        if (position_ + 1 < text_.size() && text_[position_] == '\\' &&
                            text_[position_ + 1] == 'u') {
                            position_ += 2;
                            std::uint32_t low = 0;
                            if (!parseHex4(low)) {
                                return false;
                            }
                            if (low < 0xdc00 || low > 0xdfff) {
                                return fail("par UTF-16 invalido");
                            }
                            code = 0x10000 + ((code - 0xd800) << 10) + (low - 0xdc00);
                        } else {
                            return fail("par UTF-16 sin pareja");
                        }
                    }
                    appendUtf8(code, out);
                    break;
                }
                default:
                    return fail("escape desconocido");
                }
                continue;
            }
            if (c < 0x20) {
                return fail("caracter de control sin escapar en la cadena");
            }
            out.push_back(static_cast<char>(c));
            ++position_;
        }
        return fail("cadena sin cerrar");
    }
bool Parser::parseHex4(std::uint32_t& out) {
        if (position_ + 4 > text_.size()) {
            return fail("escape \\u incompleto");
        }
        std::uint32_t value = 0;
        for (int i = 0; i < 4; ++i) {
            const char c = text_[position_++];
            value <<= 4;
            if (c >= '0' && c <= '9') {
                value |= static_cast<std::uint32_t>(c - '0');
            } else if (c >= 'a' && c <= 'f') {
                value |= static_cast<std::uint32_t>(c - 'a' + 10);
            } else if (c >= 'A' && c <= 'F') {
                value |= static_cast<std::uint32_t>(c - 'A' + 10);
            } else {
                return fail("escape \\u invalido");
            }
        }
        out = value;
        return true;
    }
void Parser::appendUtf8(std::uint32_t code, std::string& out) {
        if (code < 0x80) {
            out.push_back(static_cast<char>(code));
        } else if (code < 0x800) {
            out.push_back(static_cast<char>(0xc0 | (code >> 6)));
            out.push_back(static_cast<char>(0x80 | (code & 0x3f)));
        } else if (code < 0x10000) {
            out.push_back(static_cast<char>(0xe0 | (code >> 12)));
            out.push_back(static_cast<char>(0x80 | ((code >> 6) & 0x3f)));
            out.push_back(static_cast<char>(0x80 | (code & 0x3f)));
        } else {
            out.push_back(static_cast<char>(0xf0 | (code >> 18)));
            out.push_back(static_cast<char>(0x80 | ((code >> 12) & 0x3f)));
            out.push_back(static_cast<char>(0x80 | ((code >> 6) & 0x3f)));
            out.push_back(static_cast<char>(0x80 | (code & 0x3f)));
        }
    }
bool Parser::parseNumber(JsonValue& out) {
        const std::size_t start = position_;
        if (position_ < text_.size() && text_[position_] == '-') {
            ++position_;
        }
        if (position_ >= text_.size() || !isDigit(text_[position_])) {
            return fail("numero invalido");
        }
        if (text_[position_] == '0') {
            ++position_;
        } else {
            while (position_ < text_.size() && isDigit(text_[position_])) {
                ++position_;
            }
        }
        if (position_ < text_.size() && text_[position_] == '.') {
            ++position_;
            if (position_ >= text_.size() || !isDigit(text_[position_])) {
                return fail("parte decimal invalida");
            }
            while (position_ < text_.size() && isDigit(text_[position_])) {
                ++position_;
            }
        }
        if (position_ < text_.size() && (text_[position_] == 'e' || text_[position_] == 'E')) {
            ++position_;
            if (position_ < text_.size() && (text_[position_] == '+' || text_[position_] == '-')) {
                ++position_;
            }
            if (position_ >= text_.size() || !isDigit(text_[position_])) {
                return fail("exponente invalido");
            }
            while (position_ < text_.size() && isDigit(text_[position_])) {
                ++position_;
            }
        }

        const std::string literal = text_.substr(start, position_ - start);
        out = JsonValue::makeNumber(std::strtod(literal.c_str(), nullptr));
        return true;
    }
} // namespace detail
} // namespace bdmcs48::firmware
