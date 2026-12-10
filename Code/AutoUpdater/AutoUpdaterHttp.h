#pragma once

#include <string>

#if defined(_WIN32)
  #ifndef NOMINMAX
    #define NOMINMAX
  #endif
  #include <windows.h>
  #include <winhttp.h>
  #include <shellapi.h>
#else
  #include <sys/types.h>
  #include <sys/wait.h>
  #include <unistd.h>
  #include <vector>
#endif

namespace ABDShared::detail
{

struct HttpGetResult
{
    bool transportOk = false;
    int statusCode   = 0;
    std::string body;
    std::string transportError;
};

[[nodiscard]] inline bool isAllowedHttpUrl(const std::string& url)
{
    return url.rfind("https://", 0) == 0 || url.rfind("http://", 0) == 0;
}

#if defined(_WIN32)

struct WinHttpHandle
{
    HINTERNET handle = nullptr;
    WinHttpHandle() = default;
    explicit WinHttpHandle(HINTERNET h) : handle(h) {}
    ~WinHttpHandle()
    {
        if (handle != nullptr)
            WinHttpCloseHandle(handle);
    }
    WinHttpHandle(const WinHttpHandle&)            = delete;
    WinHttpHandle& operator=(const WinHttpHandle&) = delete;
    explicit operator bool() const noexcept { return handle != nullptr; }
};

[[nodiscard]] inline std::wstring utf8ToWide(const std::string& s)
{
    if (s.empty())
        return {};
    const int needed = MultiByteToWideChar(CP_UTF8, 0, s.data(), static_cast<int>(s.size()), nullptr, 0);
    if (needed <= 0)
        return {};
    std::wstring out(static_cast<std::size_t>(needed), L'\0');
    MultiByteToWideChar(CP_UTF8, 0, s.data(), static_cast<int>(s.size()), out.data(), needed);
    return out;
}

[[nodiscard]] inline HttpGetResult httpGetUrl(const std::string& url,
                                              const std::string& userAgent,
                                              int timeoutMs)
{
    HttpGetResult res;
    if (!isAllowedHttpUrl(url))
    {
        res.transportError = "Invalid URL scheme";
        return res;
    }

    const std::wstring wUrl = utf8ToWide(url);
    URL_COMPONENTS parts {};
    parts.dwStructSize      = sizeof(parts);
    parts.dwHostNameLength  = static_cast<DWORD>(-1);
    parts.dwUrlPathLength   = static_cast<DWORD>(-1);
    parts.dwExtraInfoLength = static_cast<DWORD>(-1);

    if (!WinHttpCrackUrl(wUrl.c_str(), static_cast<DWORD>(wUrl.size()), 0, &parts))
    {
        res.transportError = "Failed to parse GitHub URL";
        return res;
    }

    const std::wstring host(parts.lpszHostName, parts.dwHostNameLength);
    std::wstring path(parts.lpszUrlPath, parts.dwUrlPathLength);
    if (parts.dwExtraInfoLength > 0 && parts.lpszExtraInfo != nullptr)
        path.append(parts.lpszExtraInfo, parts.dwExtraInfoLength);
    if (path.empty())
        path = L"/";

    const std::wstring wAgent = utf8ToWide(!userAgent.empty() ? userAgent : "ABDShared-AutoUpdater/1.0");
    WinHttpHandle session(WinHttpOpen(
        wAgent.c_str(), WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY, WINHTTP_NO_PROXY_NAME, WINHTTP_NO_PROXY_BYPASS, 0));
    if (!session)
    {
        res.transportError = "Failed to initialize WinHTTP session";
        return res;
    }

    const int safeTimeout = timeoutMs > 100 ? timeoutMs : 4000;
    WinHttpSetTimeouts(session.handle, safeTimeout, safeTimeout, safeTimeout, safeTimeout);

    WinHttpHandle connect(WinHttpConnect(session.handle, host.c_str(), parts.nPort, 0));
    if (!connect)
    {
        res.transportError = "Failed to connect to GitHub API";
        return res;
    }

    const DWORD flags = parts.nScheme == INTERNET_SCHEME_HTTPS ? WINHTTP_FLAG_SECURE : 0;
    WinHttpHandle request(WinHttpOpenRequest(
        connect.handle, L"GET", path.c_str(), nullptr, WINHTTP_NO_REFERER, WINHTTP_DEFAULT_ACCEPT_TYPES, flags));
    if (!request)
    {
        res.transportError = "Failed to create HTTP request";
        return res;
    }

    const wchar_t* headers = L"Accept: application/vnd.github.v3+json\r\n";
    if (!WinHttpSendRequest(request.handle, headers, static_cast<DWORD>(-1L), WINHTTP_NO_REQUEST_DATA, 0, 0, 0)
        || !WinHttpReceiveResponse(request.handle, nullptr))
    {
        res.transportError = "Failed to connect to GitHub API";
        return res;
    }

    DWORD statusCode = 0;
    DWORD statusSize = sizeof(statusCode);
    WinHttpQueryHeaders(
        request.handle, WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER,
        WINHTTP_HEADER_NAME_BY_INDEX, &statusCode, &statusSize, WINHTTP_NO_HEADER_INDEX);
    res.statusCode = static_cast<int>(statusCode);

    constexpr std::size_t kMaxBodyBytes = 4u * 1024u * 1024u;
    DWORD avail = 0;
    while (WinHttpQueryDataAvailable(request.handle, &avail) && avail > 0)
    {
        if (res.body.size() >= kMaxBodyBytes)
            break;
        const std::size_t prev = res.body.size();
        const std::size_t chunk = (prev + avail > kMaxBodyBytes) ? (kMaxBodyBytes - prev) : avail;
        res.body.resize(prev + chunk);
        DWORD readBytes = 0;
        if (!WinHttpReadData(request.handle, res.body.data() + prev, static_cast<DWORD>(chunk), &readBytes))
        {
            res.transportError = "HTTP read error";
            return res;
        }
        res.body.resize(prev + readBytes);
    }

    res.transportOk = true;
    return res;
}

inline bool openUrlPlatform(const std::string& url)
{
    if (!isAllowedHttpUrl(url))
        return false;
    const auto r = reinterpret_cast<INT_PTR>(ShellExecuteA(nullptr, "open", url.c_str(), nullptr, nullptr, SW_SHOWNORMAL));
    return r > 32;
}

#else

[[nodiscard]] inline HttpGetResult httpGetUrl(const std::string& url,
                                              const std::string& userAgent,
                                              int timeoutMs)
{
    HttpGetResult res;
    if (!isAllowedHttpUrl(url))
    {
        res.transportError = "Invalid URL scheme";
        return res;
    }

    int pipeFds[2] = { -1, -1 };
    if (pipe(pipeFds) != 0)
    {
        res.transportError = "Failed to create pipe for curl";
        return res;
    }

    const int secs = timeoutMs >= 1000 ? (timeoutMs + 999) / 1000 : 4;
    const std::string timeoutStr = std::to_string(secs);
    const std::string ua = !userAgent.empty() ? userAgent : "ABDShared-AutoUpdater/1.0";

    const pid_t pid = fork();
    if (pid == 0)
    {
        close(pipeFds[0]);
        dup2(pipeFds[1], STDOUT_FILENO);
        close(pipeFds[1]);

        const char* argv[] = {
            "curl",
            "-sS",
            "-L",
            "--max-time", timeoutStr.c_str(),
            "-H", "Accept: application/vnd.github.v3+json",
            "-A", ua.c_str(),
            "-w", "\n%{http_code}",
            url.c_str(),
            nullptr
        };
        execvp("curl", const_cast<char* const*>(argv));
        _exit(127);
    }

    close(pipeFds[1]);
    if (pid < 0)
    {
        close(pipeFds[0]);
        res.transportError = "Failed to spawn curl process";
        return res;
    }

    std::string raw;
    char buf[4096];
    ssize_t n = 0;
    constexpr std::size_t kMaxBodyBytes = 4u * 1024u * 1024u;
    while ((n = read(pipeFds[0], buf, sizeof(buf))) > 0)
    {
        if (raw.size() < kMaxBodyBytes)
            raw.append(buf, static_cast<std::size_t>(n));
    }
    close(pipeFds[0]);

    int status = 0;
    waitpid(pid, &status, 0);
    if (!WIFEXITED(status) || WEXITSTATUS(status) != 0)
    {
        res.transportError = "Failed to connect to GitHub API";
        return res;
    }

    const auto nl = raw.rfind('\n');
    if (nl != std::string::npos)
    {
        res.statusCode = std::atoi(raw.substr(nl + 1).c_str());
        res.body = raw.substr(0, nl);
    }
    else
    {
        res.body = std::move(raw);
    }

    res.transportOk = true;
    return res;
}

inline bool openUrlPlatform(const std::string& url)
{
    if (!isAllowedHttpUrl(url))
        return false;
    const pid_t pid = fork();
    if (pid == 0)
    {
#if defined(__APPLE__)
        const char* cmd = "open";
#else
        const char* cmd = "xdg-open";
#endif
        const char* argv[] = { cmd, url.c_str(), nullptr };
        execvp(cmd, const_cast<char* const*>(argv));
        _exit(127);
    }
    return pid > 0;
}

#endif

} // namespace ABDShared::detail
