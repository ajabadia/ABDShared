#pragma once

#include <cstdint>
#include <optional>
#include <vector>

namespace abd::plugin
{

/**
 * @brief Hierarchical DAW parameter group descriptor (VST3 UnitInfo / CLAP module path).
 */
struct ParamGroupDescriptor
{
    std::uint32_t groupId { 0 };
    const char* name { "" };
    std::uint32_t parentGroupId { 0 }; // 0 = root
};

struct ParamGroupMember
{
    std::uint32_t paramId { 0 };
    std::uint32_t groupId { 0 };
};

/**
 * @brief Init-time registry mapping parameters into validated hierarchical DAW parameter groups.
 */
class ParamGroupRegistry
{
public:
    void clear()
    {
        groups_.clear();
        members_.clear();
    }

    bool addGroup(ParamGroupDescriptor desc)
    {
        if (desc.groupId == 0 || desc.name == nullptr || findGroup(desc.groupId).has_value())
            return false;
        groups_.push_back(desc);
        return true;
    }

    bool assignParam(std::uint32_t paramId, std::uint32_t groupId)
    {
        if (groupId == 0)
            return false;
        for (auto& m : members_)
        {
            if (m.paramId == paramId)
            {
                m.groupId = groupId;
                return true;
            }
        }
        members_.push_back(ParamGroupMember { paramId, groupId });
        return true;
    }

    std::optional<ParamGroupDescriptor> findGroup(std::uint32_t groupId) const noexcept
    {
        for (const auto& g : groups_)
        {
            if (g.groupId == groupId)
                return g;
        }
        return std::nullopt;
    }

    std::uint32_t groupForParam(std::uint32_t paramId) const noexcept
    {
        for (const auto& m : members_)
        {
            if (m.paramId == paramId)
                return m.groupId;
        }
        return 0;
    }

    const std::vector<ParamGroupDescriptor>& groups() const noexcept { return groups_; }
    const std::vector<ParamGroupMember>& members() const noexcept { return members_; }

    bool validate() const noexcept
    {
        for (const auto& g : groups_)
        {
            if (g.groupId == 0 || g.name == nullptr)
                return false;
            std::uint32_t cur = g.parentGroupId;
            std::size_t hops = 0;
            while (cur != 0)
            {
                if (cur == g.groupId || hops > groups_.size())
                    return false;
                const auto parent = findGroup(cur);
                if (!parent.has_value())
                    return false;
                cur = parent->parentGroupId;
                ++hops;
            }
        }
        for (const auto& m : members_)
        {
            if (!findGroup(m.groupId).has_value())
                return false;
        }
        return true;
    }

private:
    std::vector<ParamGroupDescriptor> groups_;
    std::vector<ParamGroupMember> members_;
};

} // namespace abd::plugin
