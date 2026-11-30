#include "RolandS7xxSoundEngine.h"
#include "SynthCore/MiniJsonParser.h"

#include <sstream>

namespace abd::synth::roland_s7xx
{

std::string RolandS7xxSoundEngine::serializeStateJson() const
{
    std::ostringstream oss;
    oss << "{\"engine\":\"" << getEngineTypeId() << "\",\"preset\":\"" << currentPresetName_.data() << "\",\"params\":{";
    for (int i = 0; i < kParamCount; ++i)
    {
        if (i > 0) oss << ",";
        oss << "\"" << kParamInfo[i].key << "\":" << params_[static_cast<std::size_t>(i)];
    }
    oss << "}}";
    return oss.str();
}

bool RolandS7xxSoundEngine::deserializeStateJson(std::string_view jsonText)
{
    abd::synth::json::JsonValue root;
    abd::synth::json::Parser parser(jsonText);
    if (!parser.parse(root) || !root.isObject()) return false;

    if (const auto* preset = root.find("preset"); preset && preset->isString())
        setCurrentPresetName(preset->strVal);

    if (const auto* params = root.find("params"); params && params->isObject())
    {
        for (int i = 0; i < kParamCount; ++i)
        {
            if (const auto* v = params->find(kParamInfo[i].key); v && v->isNumber())
                setParamByKey(kParamInfo[i].key, static_cast<float>(v->numVal));
        }
    }
    return true;
}

} // namespace abd::synth::roland_s7xx
