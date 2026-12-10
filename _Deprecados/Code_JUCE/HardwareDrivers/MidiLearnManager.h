#pragma once

#include "MidiLearnCore.h"

#include <juce_core/juce_core.h>
#include <juce_data_structures/juce_data_structures.h>
#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <functional>
#include <mutex>
#include <string>
#include <string_view>
#include <vector>

namespace abd::hw {

/**
 * @brief Universal N:M MIDI Learn & CC/NRPN Mapping Manager for the ABDSynths suite.
 *
 * Audio-thread paths (isLearning, handleIncomingCC, handleIncomingNRPN,
 * handleIncomingSource, handleIncomingCCFast, handleIncomingSourceFast, getTableVersion)
 * delegate to lock-free RtMidiLearnEngine (0 mutexes, 0 heap allocations on audio thread).
 * Message-thread paths handle JSON/ValueTree persistence and commit captured learns.
 */
class MidiLearnManager {
public:
    using SourceType = MidiLearnSourceType;
    using CurveType = MidiLearnCurveType;
    using LearnMode = MidiLearnMode;

    struct Mapping {
        juce::String id;           // Unique binding ID (e.g. "ml_1")
        SourceType sourceType{SourceType::CC};
        int channel{0};            // 0 = Omni (All channels), 1..16 = specific MIDI channel
        int number{74};            // CC 0..127 or NRPN 0..16383
        int targetIndex{-1};       // Numeric parameter index (e.g. 0..444 in Axionik)
        juce::String targetKey;    // Canonical string parameter ID (optional, for APVTS string lookup)
        juce::String semanticRole; // Standard transversal role (e.g. "FilterCutoff", "AmpEnvAttack")
        float minNorm{0.0f};       // Normalized minimum output [0..1]
        float maxNorm{1.0f};       // Normalized maximum output [0..1]
        bool invert{false};        // Invert polarity (127 -> minNorm, 0 -> maxNorm)
        CurveType curve{CurveType::Linear};
    };

    struct LastMidiActivity {
        bool valid{false};
        SourceType sourceType{SourceType::CC};
        int channel{1};
        int number{0};
        float normalizedValue{0.0f};
        int rawValue{0};
    };

    MidiLearnManager() = default;

    /**
     * @brief Returns true if the CC is a reserved system controller that should not be
     * accidentally captured during interactive MIDI Learn unless explicitly assigned.
     */
    static bool isProtectedCC(int ccNumber) noexcept {
        return RtMidiLearnEngine::isProtectedCC(ccNumber);
    }

    /**
     * @brief Starts interactive MIDI Learn for a target parameter (message thread).
     */
    void startLearning(int targetIndex, const juce::String& targetKey = {}, LearnMode mode = LearnMode::Replace, const juce::String& semanticRole = {}) {
        commitPendingLearn();
        {
            std::scoped_lock lock(mutex_);
            learningTargetIndex_ = targetIndex;
            learningTargetKey_ = targetKey;
            learningSemanticRole_ = semanticRole;
            learnMode_ = mode;
        }
        const auto utf8 = targetKey.toRawUTF8();
        rtEngine_.setLearningArmed(true, targetIndex, utf8 ? std::string_view(utf8) : std::string_view{}, mode);
    }

    /**
     * @brief Cancels any active MIDI Learn wait state (message thread).
     */
    void cancelLearning() {
        commitPendingLearn();
        {
            std::scoped_lock lock(mutex_);
            learningTargetIndex_ = -1;
            learningTargetKey_.clear();
            learningSemanticRole_.clear();
            learnMode_ = LearnMode::None;
        }
        rtEngine_.cancelLearning();
    }

    [[nodiscard]] bool isLearning() const noexcept {
        return rtEngine_.isLearning();
    }

    [[nodiscard]] int getTableVersion() const noexcept {
        return rtEngine_.getTableVersion();
    }

    /**
     * @brief Evaluates NormalizedInput [0..1] through Mapping range, polarity and curve.
     */
    static float evaluateMappingValue(const Mapping& m, float inputNorm01) noexcept {
        RtMidiMapping pod {};
        pod.minNorm = m.minNorm;
        pod.maxNorm = m.maxNorm;
        pod.invert = m.invert;
        pod.curve = m.curve;
        return RtMidiLearnEngine::evaluateMappingValue(pod, inputNorm01);
    }

    /**
     * @brief Processes an incoming MIDI CC message (RT-safe, lock-free, 0 mutexes).
     */
    bool handleIncomingCC(
        int channel,
        int ccNumber,
        int rawValue,
        const std::function<void(int targetIndex, const juce::String& targetKey, float normVal)>& onParamChange) noexcept
    {
        return handleIncomingSource(
            SourceType::CC,
            channel,
            ccNumber,
            std::clamp(static_cast<float>(rawValue) / 127.0f, 0.0f, 1.0f),
            rawValue,
            onParamChange);
    }

    /**
     * @brief Processes an incoming 14-bit NRPN message (RT-safe, lock-free, 0 mutexes).
     */
    bool handleIncomingNRPN(
        int channel,
        int nrpnNumber,
        float normalizedValue,
        int rawValue14Bit,
        const std::function<void(int targetIndex, const juce::String& targetKey, float normVal)>& onParamChange) noexcept
    {
        return handleIncomingSource(
            SourceType::NRPN,
            channel,
            nrpnNumber,
            std::clamp(normalizedValue, 0.0f, 1.0f),
            rawValue14Bit,
            onParamChange);
    }

    /**
     * @brief Generic RT-safe handler (0 mutexes, 0 heap when mappings only use targetIndex).
     * For strictly zero-allocation string keys on the audio thread, prefer handleIncomingSourceFast().
     */
    bool handleIncomingSource(
        SourceType sourceType,
        int channel,
        int number,
        float normalizedValue,
        int rawValue,
        const std::function<void(int targetIndex, const juce::String& targetKey, float normVal)>& onParamChange) noexcept
    {
        static const juce::String kEmptyKey;
        return rtEngine_.handleIncomingSourceFast(
            sourceType, channel, number, normalizedValue, rawValue,
            [&onParamChange](int targetIndex, std::string_view key, float outNorm)
            {
                if (!onParamChange)
                    return;
                if (key.empty())
                    onParamChange(targetIndex, kEmptyKey, outNorm);
                else
                    onParamChange(targetIndex, juce::String::fromUTF8(key.data(), static_cast<int>(key.size())), outNorm);
            });
    }

    template <typename Callback>
    bool handleIncomingCCFast(int channel, int ccNumber, int rawValue, Callback&& onMatch) noexcept {
        return rtEngine_.handleIncomingCCFast(channel, ccNumber, rawValue, onMatch);
    }

    template <typename Callback>
    bool handleIncomingSourceFast(
        SourceType sourceType,
        int channel,
        int number,
        float normalizedValue,
        int rawValue,
        Callback&& onMatch) noexcept
    {
        return rtEngine_.handleIncomingSourceFast(
            sourceType, channel, number, normalizedValue, rawValue, onMatch);
    }

    /**
     * @brief Drains any audio-thread MIDI Learn capture into mappings_ and republishes RT snapshot.
     * Safe to call repeatedly on message thread.
     */
    void commitPendingLearn() {
        PendingLearnCapture cap {};
        if (!rtEngine_.consumePendingLearn(cap))
            return;

        std::scoped_lock lock(mutex_);
        if (learnMode_ == LearnMode::Replace) {
            mappings_.erase(
                std::remove_if(mappings_.begin(), mappings_.end(), [&](const Mapping& m) {
                    return (learningTargetIndex_ >= 0 && m.targetIndex == learningTargetIndex_) ||
                           (learningTargetKey_.isNotEmpty() && m.targetKey == learningTargetKey_);
                }),
                mappings_.end());
        }

        auto dupIt = std::find_if(mappings_.begin(), mappings_.end(), [&](const Mapping& m) {
            const bool sameTarget = (learningTargetIndex_ >= 0 && m.targetIndex == learningTargetIndex_) ||
                                    (learningTargetKey_.isNotEmpty() && m.targetKey == learningTargetKey_);
            return sameTarget && m.sourceType == cap.sourceType && m.number == cap.number &&
                   (m.channel == 0 || m.channel == cap.channel);
        });

        if (dupIt == mappings_.end()) {
            Mapping next;
            next.id = "ml_" + juce::String(++nextIdCounter_);
            next.sourceType = cap.sourceType;
            next.channel = 0; // Default to Omni so hardware works immediately on any channel
            next.number = cap.number;
            next.targetIndex = learningTargetIndex_;
            next.targetKey = learningTargetKey_;
            next.semanticRole = learningSemanticRole_;
            next.minNorm = 0.0f;
            next.maxNorm = 1.0f;
            next.invert = false;
            next.curve = CurveType::Linear;
            mappings_.push_back(next);
        }

        learningTargetIndex_ = -1;
        learningTargetKey_.clear();
        learningSemanticRole_.clear();
        learnMode_ = LearnMode::None;
        syncRtSnapshotUnlocked();
    }

    /**
     * @brief Adds or updates a mapping entry.
     */
    void upsertMapping(const Mapping& mapping) {
        commitPendingLearn();
        std::scoped_lock lock(mutex_);
        for (auto& existing : mappings_) {
            if (existing.id == mapping.id && mapping.id.isNotEmpty()) {
                existing = mapping;
                syncRtSnapshotUnlocked();
                return;
            }
        }
        Mapping copy = mapping;
        if (copy.id.isEmpty()) {
            copy.id = "ml_" + juce::String(++nextIdCounter_);
        }
        mappings_.push_back(copy);
        syncRtSnapshotUnlocked();
    }

    /**
     * @brief Removes a specific mapping by its unique ID.
     */
    void removeMappingById(const juce::String& id) {
        commitPendingLearn();
        std::scoped_lock lock(mutex_);
        mappings_.erase(
            std::remove_if(mappings_.begin(), mappings_.end(), [&](const Mapping& m) { return m.id == id; }),
            mappings_.end());
        syncRtSnapshotUnlocked();
    }

    /**
     * @brief Removes all mappings targeting a given parameter index.
     */
    void unbindTargetIndex(int targetIndex) {
        commitPendingLearn();
        std::scoped_lock lock(mutex_);
        mappings_.erase(
            std::remove_if(mappings_.begin(), mappings_.end(), [&](const Mapping& m) {
                return m.targetIndex == targetIndex;
            }),
            mappings_.end());
        syncRtSnapshotUnlocked();
    }

    /**
     * @brief Clears all MIDI Learn mappings.
     */
    void clearMappings() {
        PendingLearnCapture discarded {};
        (void) rtEngine_.consumePendingLearn(discarded);
        {
            std::scoped_lock lock(mutex_);
            mappings_.clear();
            learningTargetIndex_ = -1;
            learningTargetKey_.clear();
            learningSemanticRole_.clear();
            learnMode_ = LearnMode::None;
            syncRtSnapshotUnlocked();
        }
        rtEngine_.cancelLearning();
    }

    [[nodiscard]] std::vector<Mapping> getMappings() const {
        const_cast<MidiLearnManager*>(this)->commitPendingLearn();
        std::scoped_lock lock(mutex_);
        return mappings_;
    }

    /**
     * @brief Commits any pending audio-thread capture and drains the dirty flag for UI sync.
     */
    bool drainStateChangedFlag() noexcept {
        try {
            commitPendingLearn();
        } catch (...) {
        }
        return rtEngine_.drainStateChangedFlag();
    }

    /**
     * @brief Drains the most recent MIDI input activity for UI monitor display (lock-free).
     */
    bool drainLastMidiActivity(LastMidiActivity& out) noexcept {
        RtMidiActivity act {};
        if (!rtEngine_.drainLastActivity(act))
            return false;
        out.valid = act.valid;
        out.sourceType = act.sourceType;
        out.channel = act.channel;
        out.number = act.number;
        out.normalizedValue = act.normalizedValue;
        out.rawValue = act.rawValue;
        return true;
    }

    /**
     * @brief Serializes the full MIDI Learn state (active learning state + all N:M mappings) to JSON.
     */
    [[nodiscard]] juce::String toJson() const {
        const_cast<MidiLearnManager*>(this)->commitPendingLearn();
        std::scoped_lock lock(mutex_);
        auto* root = new juce::DynamicObject();
        root->setProperty("type", "MIDI_LEARN_STATE");
        root->setProperty("learningTargetIndex", learningTargetIndex_);
        root->setProperty("learningTargetKey", learningTargetKey_);
        root->setProperty("learnMode", static_cast<int>(learnMode_));

        juce::Array<juce::var> arr;
        for (const auto& m : mappings_) {
            auto* item = new juce::DynamicObject();
            item->setProperty("id", m.id);
            item->setProperty("sourceType", static_cast<int>(m.sourceType));
            item->setProperty("channel", m.channel);
            item->setProperty("number", m.number);
            item->setProperty("targetIndex", m.targetIndex);
            item->setProperty("targetKey", m.targetKey);
            if (m.semanticRole.isNotEmpty()) {
                item->setProperty("semanticRole", m.semanticRole);
            }
            item->setProperty("minNorm", m.minNorm);
            item->setProperty("maxNorm", m.maxNorm);
            item->setProperty("invert", m.invert);
            item->setProperty("curve", static_cast<int>(m.curve));
            arr.add(juce::var(item));
        }
        root->setProperty("mappings", arr);
        return juce::JSON::toString(juce::var(root), true);
    }

    /**
     * @brief Loads the full mapping table from a JSON string or array sent by the WebUI.
     */
    bool loadFromJson(const juce::String& jsonText, bool notifyUi = false) {
        juce::var parsed = juce::JSON::parse(jsonText);
        if (parsed.isVoid()) return false;
        return loadFromVar(parsed, notifyUi);
    }

    bool loadFromVar(const juce::var& data, bool notifyUi = false) {
        const juce::Array<juce::var>* list = nullptr;
        const juce::DynamicObject* rootObj = data.getDynamicObject();
        if (data.isArray()) {
            list = data.getArray();
        } else if (rootObj != nullptr) {
            if (rootObj->hasProperty("mappings") && rootObj->getProperty("mappings").isArray()) {
                list = rootObj->getProperty("mappings").getArray();
            }
        }
        if (list == nullptr) return false;

        std::vector<Mapping> nextMappings;
        uint32_t maxId = nextIdCounter_;
        for (const auto& item : *list) {
            auto* mObj = item.getDynamicObject();
            if (!mObj) continue;

            Mapping m;
            m.id = mObj->getProperty("id").toString();
            if (m.id.isEmpty()) {
                m.id = "ml_" + juce::String(++maxId);
            }
            m.sourceType = static_cast<SourceType>(std::clamp(static_cast<int>(mObj->getProperty("sourceType")), 0, 3));
            m.channel = std::clamp(static_cast<int>(mObj->getProperty("channel")), 0, 16);
            m.number = std::clamp(static_cast<int>(mObj->getProperty("number")), 0, 16383);
            m.targetIndex = static_cast<int>(mObj->getProperty("targetIndex"));
            m.targetKey = mObj->getProperty("targetKey").toString();
            m.semanticRole = mObj->hasProperty("semanticRole") ? mObj->getProperty("semanticRole").toString() : juce::String();
            m.minNorm = mObj->hasProperty("minNorm") ? std::clamp(static_cast<float>(mObj->getProperty("minNorm")), 0.0f, 1.0f) : 0.0f;
            m.maxNorm = mObj->hasProperty("maxNorm") ? std::clamp(static_cast<float>(mObj->getProperty("maxNorm")), 0.0f, 1.0f) : 1.0f;
            m.invert = static_cast<bool>(mObj->getProperty("invert"));
            m.curve = static_cast<CurveType>(std::clamp(static_cast<int>(mObj->getProperty("curve")), 0, 2));
            nextMappings.push_back(m);
        }

        int targetIdx = -1;
        juce::String targetKey;
        LearnMode mode = LearnMode::None;
        bool updateLearnState = false;

        {
            std::scoped_lock lock(mutex_);
            mappings_ = std::move(nextMappings);
            nextIdCounter_ = std::max(nextIdCounter_, maxId + 1);
            if (rootObj != nullptr && rootObj->hasProperty("learnMode")) {
                updateLearnState = true;
                learningTargetIndex_ = rootObj->hasProperty("learningTargetIndex")
                    ? static_cast<int>(rootObj->getProperty("learningTargetIndex"))
                    : -1;
                learningTargetKey_ = rootObj->getProperty("learningTargetKey").toString();
                auto modeVar = rootObj->getProperty("learnMode");
                if (modeVar.isString()) {
                    auto modeStr = modeVar.toString();
                    learnMode_ = (modeStr == "add") ? LearnMode::Add
                               : (modeStr == "replace") ? LearnMode::Replace
                               : LearnMode::None;
                } else {
                    int modeInt = static_cast<int>(modeVar);
                    learnMode_ = (modeInt == 2) ? LearnMode::Add
                               : (modeInt == 1) ? LearnMode::Replace
                               : LearnMode::None;
                }
                targetIdx = learningTargetIndex_;
                targetKey = learningTargetKey_;
                mode = learnMode_;
            }
            syncRtSnapshotUnlocked();
        }

        if (updateLearnState) {
            const auto utf8 = targetKey.toRawUTF8();
            rtEngine_.setLearningArmed(mode != LearnMode::None, targetIdx, utf8 ? std::string_view(utf8) : std::string_view{}, mode);
        }
        if (!notifyUi) {
            (void) rtEngine_.drainStateChangedFlag();
        }
        return true;
    }

    /**
     * @brief Serializes mappings to a juce::ValueTree for DAW project state persistence.
     */
    [[nodiscard]] juce::ValueTree saveState() const {
        const_cast<MidiLearnManager*>(this)->commitPendingLearn();
        std::scoped_lock lock(mutex_);
        juce::ValueTree vt("MidiLearn");
        for (const auto& m : mappings_) {
            juce::ValueTree entry("Mapping");
            entry.setProperty("id", m.id, nullptr);
            entry.setProperty("sourceType", static_cast<int>(m.sourceType), nullptr);
            entry.setProperty("channel", m.channel, nullptr);
            entry.setProperty("number", m.number, nullptr);
            entry.setProperty("targetIndex", m.targetIndex, nullptr);
            entry.setProperty("targetKey", m.targetKey, nullptr);
            if (m.semanticRole.isNotEmpty()) {
                entry.setProperty("semanticRole", m.semanticRole, nullptr);
            }
            entry.setProperty("minNorm", m.minNorm, nullptr);
            entry.setProperty("maxNorm", m.maxNorm, nullptr);
            entry.setProperty("invert", m.invert, nullptr);
            entry.setProperty("curve", static_cast<int>(m.curve), nullptr);
            vt.addChild(entry, -1, nullptr);
        }
        return vt;
    }

    /**
     * @brief Restores mappings from a juce::ValueTree saved in DAW project state.
     */
    void loadState(const juce::ValueTree& vt) {
        if (!vt.isValid() || !vt.hasType("MidiLearn")) {
            return;
        }
        std::vector<Mapping> nextMappings;
        uint32_t maxId = nextIdCounter_;
        for (int i = 0; i < vt.getNumChildren(); ++i) {
            auto child = vt.getChild(i);
            if (!child.hasType("Mapping")) continue;
            Mapping m;
            m.id = child.getProperty("id", "ml_" + juce::String(++maxId)).toString();
            m.sourceType = static_cast<SourceType>(static_cast<int>(child.getProperty("sourceType", 0)));
            m.channel = std::clamp(static_cast<int>(child.getProperty("channel", 0)), 0, 16);
            m.number = std::clamp(static_cast<int>(child.getProperty("number", 0)), 0, 16383);
            m.targetIndex = static_cast<int>(child.getProperty("targetIndex", -1));
            m.targetKey = child.getProperty("targetKey", "").toString();
            m.semanticRole = child.getProperty("semanticRole", "").toString();
            m.minNorm = std::clamp(static_cast<float>(child.getProperty("minNorm", 0.0f)), 0.0f, 1.0f);
            m.maxNorm = std::clamp(static_cast<float>(child.getProperty("maxNorm", 1.0f)), 0.0f, 1.0f);
            m.invert = static_cast<bool>(child.getProperty("invert", false));
            m.curve = static_cast<CurveType>(std::clamp(static_cast<int>(child.getProperty("curve", 0)), 0, 2));
            nextMappings.push_back(m);
        }

        {
            std::scoped_lock lock(mutex_);
            mappings_ = std::move(nextMappings);
            nextIdCounter_ = std::max(nextIdCounter_, maxId + 1);
            syncRtSnapshotUnlocked();
        }
    }

private:
    void syncRtSnapshotUnlocked() {
        std::array<RtMidiMapping, RtMidiLearnEngine::kMaxMappings> snapshot {};
        const std::size_t count = std::min(mappings_.size(), RtMidiLearnEngine::kMaxMappings);
        for (std::size_t i = 0; i < count; ++i) {
            const auto& m = mappings_[i];
            auto& pod = snapshot[i];
            pod.sourceType = m.sourceType;
            pod.channel = m.channel;
            pod.number = m.number;
            pod.targetIndex = m.targetIndex;
            const auto utf8 = m.targetKey.toRawUTF8();
            RtMidiLearnEngine::copyTargetKey(pod.targetKey, utf8 ? std::string_view(utf8) : std::string_view{});
            pod.minNorm = m.minNorm;
            pod.maxNorm = m.maxNorm;
            pod.invert = m.invert;
            pod.curve = m.curve;
        }
        rtEngine_.publishMappings(std::span<const RtMidiMapping>(snapshot.data(), count));
    }

    mutable std::mutex mutex_;
    std::vector<Mapping> mappings_;
    int learningTargetIndex_{-1};
    juce::String learningTargetKey_;
    juce::String learningSemanticRole_;
    LearnMode learnMode_{LearnMode::None};
    uint32_t nextIdCounter_{100};
    RtMidiLearnEngine rtEngine_;
};

} // namespace abd::hw
