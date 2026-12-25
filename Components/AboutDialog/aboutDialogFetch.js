export function detectBrowserPlatform() {
  if (typeof navigator === 'undefined') return '';
  const ua = `${navigator.userAgent || ''} ${navigator.platform || ''}`.toLowerCase();
  if (ua.includes('win')) return 'windows';
  if (ua.includes('mac') || ua.includes('darwin')) return 'macos';
  if (ua.includes('linux') || ua.includes('x11')) return 'linux';
  return '';
}

const CHANNEL_RANK = { prod: 0, beta: 1, alpha: 2 };

export function normalizeUpdateChannel(channel, allowPrerelease = false) {
  const clean = String(channel || '').trim().toLowerCase();
  if (clean === 'alpha' || clean === 'beta' || clean === 'prod') return clean;
  return allowPrerelease ? 'beta' : 'prod';
}

export function selectChannelCandidate(manifest, channel, allowPrerelease, isNewerVersion) {
  const activeChannel = normalizeUpdateChannel(channel, allowPrerelease);
  const maxRank = CHANNEL_RANK[activeChannel] ?? 0;
  const channels = manifest?.channels && typeof manifest.channels === 'object' ? manifest.channels : null;
  if (!channels) return { selected: manifest, activeChannel };

  let best = null;
  for (const ch of ['prod', 'beta', 'alpha']) {
    if ((CHANNEL_RANK[ch] ?? 0) > maxRank) continue;
    const entry = channels[ch];
    if (!entry || typeof entry !== 'object' || !entry.version) continue;
    if (!best || isNewerVersion(entry.version, best.version)) {
      best = { ...entry, channel: ch };
    }
  }
  return { selected: best || manifest, activeChannel };
}

export function parseManifestRelease(manifest, options, isNewerVersion) {
  const { selected, activeChannel } = selectChannelCandidate(
    manifest,
    options.channel,
    options.allowPrerelease === true,
    isNewerVersion,
  );
  const remoteVer = String(selected?.version || manifest?.version || options.version || '').trim();
  const isPrerelease = selected?.prerelease === true;
  const maxRank = CHANNEL_RANK[activeChannel] ?? 0;
  const entryRank = isPrerelease ? (selected?.channel === 'alpha' || /-alpha/i.test(remoteVer) ? 2 : 1) : 0;
  const newer = entryRank <= maxRank && isNewerVersion(remoteVer, options.version);
  const platformKey = detectBrowserPlatform();
  const assetsObj = selected?.assets || manifest?.assets;
  const assetUrl = platformKey && assetsObj && typeof assetsObj === 'object'
    ? String(assetsObj[platformKey] || '').trim()
    : '';
  const fallbackRepoUrl = options.repo ? `https://github.com/${options.repo}/releases` : '';
  const downloadUrl = assetUrl || String(selected?.downloadUrl || selected?.releaseUrl || manifest?.downloadUrl || manifest?.releaseUrl || fallbackRepoUrl).trim();
  return {
    currentVersion: options.version,
    latestVersion: remoteVer || options.version,
    channel: selected?.channel || activeChannel,
    isUpdateAvailable: newer,
    downloadUrl,
    releaseNotes: String(selected?.releaseNotes || manifest?.releaseNotes || ''),
  };
}

export function fetchRemoteUpdateInfo({ options, onResult, onError, isNewerVersion }) {
  if (typeof fetch !== 'function') { onError('unsupported'); return; }
  const manifestUrl = String(options.manifestUrl || '').trim();
  const repo = String(options.repo || '').trim();
  if (!manifestUrl && !repo) { onError('unsupported'); return; }

  const isManifest = Boolean(manifestUrl);
  const url = isManifest ? manifestUrl : `https://api.github.com/repos/${repo}/releases/latest`;
  const headers = isManifest ? { Accept: 'application/json' } : { Accept: 'application/vnd.github.v3+json' };
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = setTimeout(() => { controller?.abort(); }, options.fetchTimeoutMs ?? 10000);

  fetch(url, { headers, signal: controller?.signal })
    .then((res) => {
      if (res.ok) return res.json();
      const err = new Error(`HTTP ${res.status}`);
      err.reason = res.status === 403 ? 'rateLimit' : res.status === 404 ? 'notFound' : 'network';
      throw err;
    })
    .then((data) => {
      clearTimeout(timer);
      if (data && typeof data === 'object' && 'version' in data && !('tag_name' in data)) {
        onResult(parseManifestRelease(data, options, isNewerVersion));
        return;
      }
      const remoteTag = data?.tag_name || options.version;
      onResult({
        currentVersion: options.version,
        latestVersion: remoteTag,
        isUpdateAvailable: isNewerVersion(remoteTag, options.version),
        downloadUrl: data?.html_url || (repo ? `https://github.com/${repo}/releases` : ''),
        releaseNotes: String(data?.body || ''),
      });
    })
    .catch((err) => {
      clearTimeout(timer);
      onError(err?.name === 'AbortError' ? 'timeout' : (err?.reason || 'network'));
    });
}
