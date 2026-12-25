#include "PolymorphicFxChassis.h"

#include <algorithm>
#include <cstdio>
#include <cstdlib>
#include <cstring>

namespace abd::dsp
{

namespace
{
int parseJsonInt(const char* block, const char* key, int fallback) noexcept
{
    if (!block || !key) return fallback;
    const char* p = std::strstr(block, key);
    if (!p) return fallback;
    return std::atoi(p + std::strlen(key));
}

float parseJsonFloat(const char* block, const char* key, float fallback) noexcept
{
    if (!block || !key) return fallback;
    const char* p = std::strstr(block, key);
    if (!p) return fallback;
    return static_cast<float>(std::atof(p + std::strlen(key)));
}
} // namespace

int PolymorphicFxChassis::serializeJson(char* outBuffer, int maxBytes) const noexcept
{
    if (!outBuffer || maxBytes <= 16) return 0;
    int written = std::snprintf(outBuffer, static_cast<std::size_t>(maxBytes), "{\"topology\":%d,\"slotCount\":%d,\"limiterEnabled\":%s,\"limiterCeilingDb\":%.5f,\"slots\":[", static_cast<int>(topology_), slotCount_, limiter_.isEnabled() ? "true" : "false", limiter_.getCeilingDb());
    for (int i = 0; i < slotCount_; ++i)
    {
        const auto& s = states_[static_cast<std::size_t>(i)];
        const int n = std::snprintf(
            outBuffer + written, static_cast<std::size_t>(std::max(0, maxBytes - written)),
            "%s{\"idx\":%d,\"engine\":%d,\"algoId\":\"%s\",\"name\":\"%s\","
            "\"bypass\":%d,\"duck\":%d,\"duckAmt\":%.5f,\"chain\":%d,\"mix\":%.5f,"
            "\"p1\":%.5f,\"p2\":%.5f,\"p3\":%.5f,\"p4\":%.5f,\"p5\":%.5f,"
            "\"p6\":%.5f,\"p7\":%.5f,\"p8\":%.5f,\"p9\":%.5f,\"p10\":%.5f,\"p11\":%.5f,\"p12\":%.5f,\"mode\":%d,\"preset\":%d}",
            (i > 0 ? "," : ""), s.slotIndex, static_cast<int>(s.engineType), s.algoId, s.customName,
            s.bypassed ? 1 : 0, s.scDuckEnabled ? 1 : 0, s.scDuckAmount, s.chainTargetSlot, s.dryWetMix,
            s.p1, s.p2, s.p3, s.p4, s.p5,
            s.p6, s.p7, s.p8, s.p9, s.p10, s.p11, s.p12, s.mode, s.presetIdx);
        if (n <= 0 || written + n >= maxBytes) break;
        written += n;
    }
    const int endN = std::snprintf(outBuffer + written, static_cast<std::size_t>(std::max(0, maxBytes - written)), "]}");
    return (endN > 0) ? (written + endN) : written;
}

bool PolymorphicFxChassis::deserializeJson(const char* jsonText) noexcept
{
    if (!jsonText || jsonText[0] == '\0') return false;
    if (const char* topo = std::strstr(jsonText, "\"topology\":")) setTopologyInt(std::atoi(topo + 11));
    if (const char* lim = std::strstr(jsonText, "\"limiterEnabled\":")) {
        const char* v = lim + 17; while (*v == ' ' || *v == '\t') ++v;
        setLimiterEnabled(std::strncmp(v, "true", 4) == 0 || std::atoi(v) != 0);
    }
    if (const char* ceil = std::strstr(jsonText, "\"limiterCeilingDb\":")) setLimiterCeilingDb(std::atof(ceil + 19));

    if (!std::strstr(jsonText, "\"idx\":")) {
        const char* algoArr = std::strstr(jsonText, "\"algoIds\"");
        if (algoArr && (algoArr = std::strchr(algoArr, '[')) != nullptr) {
            const char* p = algoArr + 1;
            for (int i = 0; i < slotCount_; ++i) {
                const char* q1 = std::strchr(p, '\"');
                if (!q1) break;
                const char* q2 = std::strchr(q1 + 1, '\"');
                if (!q2) break;
                char id[32] {};
                const int len = std::min(static_cast<int>(sizeof(id) - 1), static_cast<int>(q2 - (q1 + 1)));
                std::memcpy(id, q1 + 1, static_cast<std::size_t>(len));
                if (id[0] && std::strcmp(id, "bypass") != 0) setSlotAlgorithm(i, id, 0, nullptr);
                p = q2 + 1;
                while (*p && *p != ',' && *p != ']') ++p;
                if (*p != ',') break;
                ++p;
            }
        }
        if (const char* muteArr = std::strstr(jsonText, "\"busMutes\"")) {
            if ((muteArr = std::strchr(muteArr, '[')) != nullptr) {
                const char* p = muteArr + 1;
                for (int i = 0; i < slotCount_; ++i) {
                    while (*p == ' ' || *p == ',') ++p;
                    if (*p == ']' || !*p) break;
                    const bool muted = std::strncmp(p, "true", 4) == 0 || *p == '1';
                    setSlotBypass(i, muted);
                    while (*p && *p != ',' && *p != ']') ++p;
                    if (*p == ',') ++p;
                }
            }
        }
        return true;
    }

    for (int i = 0; i < slotCount_; ++i)
    {
        char pat[32];
        std::snprintf(pat, sizeof(pat), "\"idx\":%d", i);
        const char* p = std::strstr(jsonText, pat);
        if (!p) continue;

        const char* nextP = std::strstr(p + 6, "\"idx\":");
        const std::size_t blockLen = nextP ? static_cast<std::size_t>(nextP - p) : std::strlen(p);
        char block[1024] {};
        const std::size_t copyLen = std::min(blockLen, sizeof(block) - 1);
        std::memcpy(block, p, copyLen);
        block[copyLen] = '\0';

        const int eng = parseJsonInt(block, "\"engine\":", 0);
        const int byp = parseJsonInt(block, "\"bypass\":", 0);
        const int duck = parseJsonInt(block, "\"duck\":", 0);
        const float duckAmt = parseJsonFloat(block, "\"duckAmt\":", 0.6f);
        const int chain = parseJsonInt(block, "\"chain\":", -1);
        const float mix = parseJsonFloat(block, "\"mix\":", 1.0f);
        const float p1 = parseJsonFloat(block, "\"p1\":", 0.5f);
        const float p2 = parseJsonFloat(block, "\"p2\":", 0.5f);
        const float p3 = parseJsonFloat(block, "\"p3\":", 0.5f);
        const float p4 = parseJsonFloat(block, "\"p4\":", 0.8f);
        const float p5 = parseJsonFloat(block, "\"p5\":", 0.5f);
        const float p6 = parseJsonFloat(block, "\"p6\":", 0.5f);
        const float p7 = parseJsonFloat(block, "\"p7\":", 0.5f);
        const float p8 = parseJsonFloat(block, "\"p8\":", 0.5f);
        const float p9 = parseJsonFloat(block, "\"p9\":", 0.5f);
        const float p10 = parseJsonFloat(block, "\"p10\":", 0.5f);
        const float p11 = parseJsonFloat(block, "\"p11\":", 0.5f);
        const float p12 = parseJsonFloat(block, "\"p12\":", 0.5f);
        const int mode = parseJsonInt(block, "\"mode\":", 0);
        const int preset = parseJsonInt(block, "\"preset\":", -1);
        // Un patch actual guarda p1..p12: esos ajustes mandan aunque haya preset.
        // Solo se aplica el preset si el JSON no trae parametros (formato antiguo).
        const bool hasExplicitParams = std::strstr(block, "\"p1\":") != nullptr;

        char name[32] = "";
        if (const char* nameP = std::strstr(block, "\"name\":\""))
        {
            if (const char* nameEnd = std::strchr(nameP + 8, '\"'))
            {
                const int len = std::min(static_cast<int>(sizeof(name) - 1), static_cast<int>(nameEnd - (nameP + 8)));
                std::memcpy(name, nameP + 8, static_cast<std::size_t>(len));
                name[len] = '\0';
            }
        }

        char algoId[32] = "";
        if (const char* algoP = std::strstr(block, "\"algoId\":\""))
        {
            if (const char* algoEnd = std::strchr(algoP + 10, '\"'))
            {
                const int len = std::min(static_cast<int>(sizeof(algoId) - 1), static_cast<int>(algoEnd - (algoP + 10)));
                std::memcpy(algoId, algoP + 10, static_cast<std::size_t>(len));
                algoId[len] = '\0';
            }
        }

        setSlotEngine(i, static_cast<PolymorphicFxEngine>(eng), name[0] ? name : nullptr);
        auto& st = states_[static_cast<std::size_t>(i)];
        if (algoId[0]) std::strncpy(st.algoId, algoId, sizeof(st.algoId) - 1);
        st.p3 = std::clamp(p3, 0.0f, 1.0f);
        st.p4 = std::clamp(p4, 0.0f, 1.0f);
        st.p5 = std::clamp(p5, 0.0f, 1.0f);
        st.p6 = std::clamp(p6, 0.0f, 1.0f);
        st.p7 = std::clamp(p7, 0.0f, 1.0f);
        st.p8 = std::clamp(p8, 0.0f, 1.0f);
        st.p9 = std::clamp(p9, 0.0f, 1.0f);
        st.p10 = std::clamp(p10, 0.0f, 1.0f);
        st.p11 = std::clamp(p11, 0.0f, 1.0f);
        st.p12 = std::clamp(p12, 0.0f, 1.0f);
        st.mode = std::clamp(mode, 0, 15);
        setSlotChainTarget(i, chain);
        setSlotBypass(i, byp != 0);
        setSlotDucking(i, duck != 0, duckAmt);
        setSlotParams(i, p1, p2, mix);
        st.presetIdx = preset;
        if (st.presetIdx >= 0 && !hasExplicitParams)
            applyPresetToSlot(i, st.presetIdx);
    }
    return true;
}

std::string PolymorphicFxChassis::toJsonString() const
{
    std::string out(16384, '\0');
    const int written = serializeJson(out.data(), static_cast<int>(out.size()));
    out.resize(static_cast<std::size_t>(std::max(0, written)));
    return out;
}

bool PolymorphicFxChassis::fromJsonString(std::string_view jsonText) noexcept
{
    const std::string copy(jsonText);
    return deserializeJson(copy.c_str());
}

} // namespace abd::dsp
