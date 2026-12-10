#pragma once

#include <cstddef>
#include <cstdint>
#include <functional>
#include <string>
#include <vector>

namespace abd::bank
{

struct MigrationResult
{
    bool ok { false };
    std::uint32_t finalVersion { 0 };
    std::size_t stepsApplied { 0 };
    std::string error;
};

/**
 * @brief Sequential schema/preset forward-migration pipeline (pure C++20).
 */
template <typename StateT>
class PresetMigrationPipeline
{
public:
    using StepFn = std::function<bool(StateT&, std::string&)>;

    struct Step
    {
        std::uint32_t fromVersion { 0 };
        std::uint32_t toVersion { 0 };
        StepFn fn;
    };

    bool addStep(std::uint32_t fromVersion, std::uint32_t toVersion, StepFn fn)
    {
        if (toVersion <= fromVersion || !fn)
            return false;
        for (const auto& s : steps_)
        {
            if (s.fromVersion == fromVersion)
                return false;
        }
        steps_.push_back(Step { fromVersion, toVersion, std::move(fn) });
        return true;
    }

    MigrationResult migrate(StateT& state, std::uint32_t fromVersion, std::uint32_t targetVersion) const
    {
        if (fromVersion > targetVersion)
            return { false, fromVersion, 0u, "Downgrade migrations are not supported" };
        if (fromVersion == targetVersion)
            return { true, targetVersion, 0u, {} };

        std::uint32_t current = fromVersion;
        std::size_t applied = 0;

        while (current < targetVersion)
        {
            const Step* match = nullptr;
            for (const auto& s : steps_)
            {
                if (s.fromVersion == current && s.toVersion <= targetVersion)
                {
                    match = &s;
                    break;
                }
            }
            if (match == nullptr)
            {
                return { false, current, applied, "Missing migration step from version " + std::to_string(current) };
            }

            std::string err;
            if (!match->fn(state, err))
            {
                return { false, current, applied, err.empty() ? "Migration step failed" : err };
            }
            current = match->toVersion;
            ++applied;
        }

        return { true, current, applied, {} };
    }

private:
    std::vector<Step> steps_;
};

} // namespace abd::bank
