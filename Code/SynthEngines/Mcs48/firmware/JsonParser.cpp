#include "firmware/JsonParserInternal.h"

#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <string>

namespace bdmcs48::firmware {
namespace detail {

bool Parser::parse(JsonValue& out) {
        skipWhitespace();
        if (!parseValue(out, 0)) {
            return false;
        }
        skipWhitespace();
        if (position_ != text_.size()) {
            fail("se esperaba el final del documento");
            return false;
        }
        return true;
    }
bool Parser::fail(const std::string& message) {
        char buffer[32];
        std::snprintf(buffer, sizeof(buffer), "%zu", position_);
        error_ = message + " (posicion " + buffer + ")";
        return false;
    }
void Parser::skipWhitespace() {
        while (position_ < text_.size()) {
            const char c = text_[position_];
            if (c == ' ' || c == '\t' || c == '\n' || c == '\r') {
                ++position_;
            } else {
                break;
            }
        }
    }
bool Parser::parseValue(JsonValue& out, std::size_t depth) {
        if (depth > JsonParser::kMaxDepth) {
            return fail("profundidad maxima superada");
        }
        if (position_ >= text_.size()) {
            return fail("documento incompleto");
        }

        const char c = text_[position_];
        switch (c) {
        case '{': return parseObject(out, depth);
        case '[': return parseArray(out, depth);
        case '"': {
            std::string value;
            if (!parseString(value)) {
                return false;
            }
            out = JsonValue::makeString(std::move(value));
            return true;
        }
        case 't':
            if (text_.compare(position_, 4, "true") == 0) {
                position_ += 4;
                out = JsonValue::makeBoolean(true);
                return true;
            }
            return fail("literal invalido");
        case 'f':
            if (text_.compare(position_, 5, "false") == 0) {
                position_ += 5;
                out = JsonValue::makeBoolean(false);
                return true;
            }
            return fail("literal invalido");
        case 'n':
            if (text_.compare(position_, 4, "null") == 0) {
                position_ += 4;
                out = JsonValue::makeNull();
                return true;
            }
            return fail("literal invalido");
        default:
            return parseNumber(out);
        }
    }
bool Parser::parseObject(JsonValue& out, std::size_t depth) {
        ++position_; // '{'
        JsonValue::Object object;

        skipWhitespace();
        if (position_ < text_.size() && text_[position_] == '}') {
            ++position_;
            out = JsonValue::makeObject(std::move(object));
            return true;
        }

        while (true) {
            skipWhitespace();
            if (position_ >= text_.size() || text_[position_] != '"') {
                return fail("se esperaba una clave de objeto");
            }
            std::string key;
            if (!parseString(key)) {
                return false;
            }
            skipWhitespace();
            if (position_ >= text_.size() || text_[position_] != ':') {
                return fail("se esperaba ':' tras la clave");
            }
            ++position_;
            skipWhitespace();

            JsonValue value;
            if (!parseValue(value, depth + 1)) {
                return false;
            }
            // Claves duplicadas: se rechazan. Un manifiesto con la misma clave
            // dos veces es ambiguo y no debe depender del orden del parser.
            for (const auto& member : object) {
                if (member.first == key) {
                    return fail("clave duplicada: " + key);
                }
            }
            object.emplace_back(std::move(key), std::move(value));

            skipWhitespace();
            if (position_ >= text_.size()) {
                return fail("objeto sin cerrar");
            }
            if (text_[position_] == ',') {
                ++position_;
                continue;
            }
            if (text_[position_] == '}') {
                ++position_;
                out = JsonValue::makeObject(std::move(object));
                return true;
            }
            return fail("se esperaba ',' o '}'");
        }
    }
bool Parser::parseArray(JsonValue& out, std::size_t depth) {
        ++position_; // '['
        JsonValue::Array array;

        skipWhitespace();
        if (position_ < text_.size() && text_[position_] == ']') {
            ++position_;
            out = JsonValue::makeArray(std::move(array));
            return true;
        }

        while (true) {
            skipWhitespace();
            JsonValue value;
            if (!parseValue(value, depth + 1)) {
                return false;
            }
            array.push_back(std::move(value));

            skipWhitespace();
            if (position_ >= text_.size()) {
                return fail("array sin cerrar");
            }
            if (text_[position_] == ',') {
                ++position_;
                continue;
            }
            if (text_[position_] == ']') {
                ++position_;
                out = JsonValue::makeArray(std::move(array));
                return true;
            }
            return fail("se esperaba ',' o ']'");
        }
    }
} // namespace detail

bool JsonParser::parse(const std::string& text, JsonValue& out, std::string& error) {
    detail::Parser parser(text);
    if (parser.parse(out)) {
        error.clear();
        return true;
    }
    error = parser.error();
    return false;
}

} // namespace bdmcs48::firmware
