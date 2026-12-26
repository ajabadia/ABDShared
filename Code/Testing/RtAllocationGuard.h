#pragma once

#include <atomic>
#include <cstddef>
#include <cstdint>
#include <cstdlib>
#include <new>

namespace abd::testing::detail
{

inline std::atomic<std::uint64_t> gAllocCount { 0 };
inline std::atomic<std::uint64_t> gAllocBytes { 0 };

inline void recordAllocation(std::size_t bytes) noexcept
{
    gAllocCount.fetch_add(1, std::memory_order_relaxed);
    gAllocBytes.fetch_add(static_cast<std::uint64_t>(bytes), std::memory_order_relaxed);
}

inline void* alignedAllocFallback(std::size_t size, std::size_t align) noexcept
{
#if defined(_WIN32)
    return _aligned_malloc(size, align);
#else
    const std::size_t effectiveAlign = align < sizeof(void*) ? sizeof(void*) : align;
    const std::size_t roundedSize = ((size + effectiveAlign - 1) / effectiveAlign) * effectiveAlign;
    return std::aligned_alloc(effectiveAlign, roundedSize > 0 ? roundedSize : effectiveAlign);
#endif
}

inline void alignedFreeFallback(void* ptr) noexcept
{
#if defined(_WIN32)
    _aligned_free(ptr);
#else
    std::free(ptr);
#endif
}

} // namespace abd::testing::detail

namespace abd::testing
{

/**
 * @brief Lightweight RAII scope measuring heap allocations between construction
 *        and query time (requires ABD_INSTALL_GLOBAL_RT_NEW_HOOKS() in the test binary).
 */
class RtAllocationGuard
{
public:
    RtAllocationGuard() noexcept { reset(); }

    void reset() noexcept
    {
        startCount_ = detail::gAllocCount.load(std::memory_order_acquire);
        startBytes_ = detail::gAllocBytes.load(std::memory_order_acquire);
    }

    [[nodiscard]] std::uint64_t allocCount() const noexcept
    {
        return detail::gAllocCount.load(std::memory_order_acquire) - startCount_;
    }

    [[nodiscard]] std::uint64_t allocBytes() const noexcept
    {
        return detail::gAllocBytes.load(std::memory_order_acquire) - startBytes_;
    }

    [[nodiscard]] bool isZeroAlloc() const noexcept
    {
        return allocCount() == 0;
    }

private:
    std::uint64_t startCount_ { 0 };
    std::uint64_t startBytes_ { 0 };
};

} // namespace abd::testing

/**
 * @brief Installs global operator new/delete overrides once per test/benchmark binary.
 */
#if defined(__SANITIZE_ADDRESS__)
#define ABD_ASAN_ACTIVE 1
#elif defined(__has_feature)
#if __has_feature(address_sanitizer)
#define ABD_ASAN_ACTIVE 1
#endif
#endif

#ifdef ABD_ASAN_ACTIVE
#define ABD_INSTALL_GLOBAL_RT_NEW_HOOKS()
#else
#define ABD_INSTALL_GLOBAL_RT_NEW_HOOKS()                                                      \
    void* operator new(std::size_t size)                                                       \
    {                                                                                          \
        abd::testing::detail::recordAllocation(size);                                          \
        if (void* p = std::malloc(size))                                                       \
            return p;                                                                          \
        throw std::bad_alloc();                                                                \
    }                                                                                          \
    void* operator new[](std::size_t size)                                                     \
    {                                                                                          \
        abd::testing::detail::recordAllocation(size);                                          \
        if (void* p = std::malloc(size))                                                       \
            return p;                                                                          \
        throw std::bad_alloc();                                                                \
    }                                                                                          \
    void* operator new(std::size_t size, const std::nothrow_t&) noexcept                       \
    {                                                                                          \
        abd::testing::detail::recordAllocation(size);                                          \
        return std::malloc(size);                                                              \
    }                                                                                          \
    void* operator new[](std::size_t size, const std::nothrow_t&) noexcept                     \
    {                                                                                          \
        abd::testing::detail::recordAllocation(size);                                          \
        return std::malloc(size);                                                              \
    }                                                                                          \
    void* operator new(std::size_t size, std::align_val_t align)                               \
    {                                                                                          \
        abd::testing::detail::recordAllocation(size);                                          \
        if (void* p = abd::testing::detail::alignedAllocFallback(size, static_cast<std::size_t>(align))) \
            return p;                                                                          \
        throw std::bad_alloc();                                                                \
    }                                                                                          \
    void* operator new[](std::size_t size, std::align_val_t align)                             \
    {                                                                                          \
        abd::testing::detail::recordAllocation(size);                                          \
        if (void* p = abd::testing::detail::alignedAllocFallback(size, static_cast<std::size_t>(align))) \
            return p;                                                                          \
        throw std::bad_alloc();                                                                \
    }                                                                                          \
    void* operator new(std::size_t size, std::align_val_t align, const std::nothrow_t&) noexcept \
    {                                                                                          \
        abd::testing::detail::recordAllocation(size);                                          \
        return abd::testing::detail::alignedAllocFallback(size, static_cast<std::size_t>(align)); \
    }                                                                                          \
    void* operator new[](std::size_t size, std::align_val_t align, const std::nothrow_t&) noexcept \
    {                                                                                          \
        abd::testing::detail::recordAllocation(size);                                          \
        return abd::testing::detail::alignedAllocFallback(size, static_cast<std::size_t>(align)); \
    }                                                                                          \
    void operator delete(void* p) noexcept { std::free(p); }                                   \
    void operator delete[](void* p) noexcept { std::free(p); }                                 \
    void operator delete(void* p, std::size_t) noexcept { std::free(p); }                      \
    void operator delete[](void* p, std::size_t) noexcept { std::free(p); }                    \
    void operator delete(void* p, std::align_val_t) noexcept { abd::testing::detail::alignedFreeFallback(p); } \
    void operator delete[](void* p, std::align_val_t) noexcept { abd::testing::detail::alignedFreeFallback(p); } \
    void operator delete(void* p, std::size_t, std::align_val_t) noexcept { abd::testing::detail::alignedFreeFallback(p); } \
    void operator delete[](void* p, std::size_t, std::align_val_t) noexcept { abd::testing::detail::alignedFreeFallback(p); }
#endif
