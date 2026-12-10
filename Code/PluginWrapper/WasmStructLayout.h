#pragma once

#include <cstddef>
#include <cstdint>
#include <span>

namespace abd::plugin::wasm
{

enum class FieldKind : std::uint8_t
{
    Float32 = 0,
    Int32 = 1,
    Float64 = 2
};

struct FieldDescriptor
{
    std::size_t offset { 0 };
    FieldKind kind { FieldKind::Float32 };
};

/**
 * @brief Computes a deterministic 64-bit FNV-1a ABI fingerprint from a POD struct's
 *        total size, field offsets, and field kinds to catch C++/JS worklet drift.
 */
[[nodiscard]] constexpr std::uint64_t computeLayoutFingerprint(
    std::span<const FieldDescriptor> fields,
    std::size_t structSize) noexcept
{
    std::uint64_t hash = 14695981039346656037ull;
    const auto mixByte = [&hash](std::uint8_t b) noexcept
    {
        hash ^= static_cast<std::uint64_t>(b);
        hash *= 1099511628211ull;
    };
    const auto mixSize = [&mixByte](std::size_t v) noexcept
    {
        for (int i = 0; i < 8; ++i)
            mixByte(static_cast<std::uint8_t>((v >> (i * 8)) & 0xffu));
    };

    mixSize(structSize);
    mixSize(fields.size());
    for (const auto& f : fields)
    {
        mixSize(f.offset);
        mixByte(static_cast<std::uint8_t>(f.kind));
    }
    return hash;
}

} // namespace abd::plugin::wasm
