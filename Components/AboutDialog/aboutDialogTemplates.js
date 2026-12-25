import {
  bindDownloadClick,
  clearAboutResultTimeout,
  escapeAboutHtml as esc,
} from './aboutDialogUpdater.js';

function setElVisible(el, visible) {
  if (!el) return;
  el.hidden = !visible;
  el.style.display = visible ? '' : 'none';
}

function buildChannelSelectHtml(activeChannel = 'prod') {
  return `<select class="abd-kit-select abd-about-channel-select" aria-label="Update channel">
    <option value="prod"${activeChannel === 'prod' ? ' selected' : ''}>Prod</option>
    <option value="beta"${activeChannel === 'beta' ? ' selected' : ''}>Beta</option>
    <option value="alpha"${activeChannel === 'alpha' ? ' selected' : ''}>Alpha</option>
  </select>`;
}

export function buildSplitAboutHtml({
  appName, imageSrc, category, subtitle, fullVer, buildFull, details, copyright, statusText,
  showUpdates = true, channel = 'prod', checkLabel = 'CHECK FOR UPDATES', downloadLabel = 'DOWNLOAD UPDATE', retryLabel = 'RETRY',
}) {
  const buildSuffix = buildFull ? `<span class="abd-about-build-inline"> • ${esc(buildFull)}</span>` : '';
  const updateFooter = showUpdates ? `
        <div class="abd-about-footer-row">
          ${buildChannelSelectHtml(channel)}
          <button type="button" class="abd-kit-btn abd-btn-check-updates">${esc(checkLabel)}</button>
          <span class="abd-about-status" aria-live="polite">${esc(statusText)}</span>
          <div class="abd-about-action" hidden style="display:none">
            <a class="abd-kit-btn is-primary btn-update-avail abd-btn-download-update" href="#" target="_blank" rel="noopener noreferrer" hidden style="display:none">${esc(downloadLabel)}</a>
            <button type="button" class="abd-kit-btn abd-btn-retry-update" hidden style="display:none">${esc(retryLabel)}</button>
          </div>
        </div>` : (statusText ? `<div class="abd-about-footer-row"><span class="abd-about-status" aria-live="polite">${esc(statusText)}</span></div>` : '');

  return `
    <div class="abd-about-box abd-about-split">
      <div class="abd-about-media">
        <img src="${esc(imageSrc)}" alt="${esc(appName)}" class="abd-about-img" />
      </div>
      <div class="abd-about-content">
        ${category ? `<div class="abd-about-category">${esc(category)}</div>` : ''}
        <h3 class="abd-about-title">${esc(appName)}</h3>
        <p class="abd-about-sub"${subtitle ? '' : ' hidden'}>${esc(subtitle)}</p>
        <p class="abd-about-version-line"><span class="abd-about-version">${esc(fullVer)}</span>${buildSuffix}</p>
        <p class="abd-about-details"${details ? '' : ' hidden'}>${esc(details)}</p>
        <p class="abd-about-copyright"${copyright ? '' : ' hidden'}>${esc(copyright)}</p>${updateFooter}
      </div>
    </div>
  `;
}

export function buildStandardAboutHtml({
  subtitle, description, details, buildStr, fullVer, metaText,
  showUpdates = true, channel = 'prod', versionLabel = 'Version:', checkLabel = 'CHECK FOR UPDATES',
  downloadLabel = 'DOWNLOAD UPDATE', retryLabel = 'RETRY',
}) {
  const checkBtnHtml = showUpdates
    ? `${buildChannelSelectHtml(channel)}<button type="button" class="abd-kit-btn abd-btn-check-updates">${esc(checkLabel)}</button>`
    : '';
  const updateStateHtml = showUpdates ? `
        <div class="about-update-status abd-about-status" aria-live="polite"></div>
        <div class="about-update-action abd-about-action" hidden style="display:none">
          <a class="abd-kit-btn is-primary btn-update-avail abd-btn-download-update" href="#" target="_blank" rel="noopener noreferrer" hidden style="display:none">${esc(downloadLabel)}</a>
          <button type="button" class="abd-kit-btn abd-btn-retry-update" hidden style="display:none">${esc(retryLabel)}</button>
        </div>` : '';

  return `
    <div class="abd-about-box">
      <p class="abd-about-sub"${subtitle ? '' : ' hidden'}>${esc(subtitle)}</p>
      <p class="abd-about-desc"${description ? '' : ' hidden'}>${esc(description)}</p>
      <p class="abd-about-details"${details ? '' : ' hidden'}>${esc(details)}</p>
      <p class="abd-about-build"${buildStr ? '' : ' hidden'}>${esc(buildStr)}</p>
      <div class="about-update-section abd-about-update-section">
        <div class="about-update-row">
          <div class="about-update-ver-group">
            <span class="about-update-label">${esc(versionLabel)}</span>
            <span class="about-update-val abd-about-version">${esc(fullVer)}</span>
          </div>${checkBtnHtml}
        </div>${updateStateHtml}
      </div>
      <p class="abd-about-meta"${metaText ? '' : ' hidden'}>${esc(metaText)}</p>
    </div>
  `;
}

export function buildAboutContentHtml(options, txt, dict, showUpdates = true) {
  const retryLabel = options.retryLabel || dict.retryCheck;
  const channel = options.channel || (options.allowPrerelease ? 'beta' : 'prod');
  if (options.imageSrc) {
    return buildSplitAboutHtml({
      appName: options.appName, imageSrc: options.imageSrc, category: txt.category,
      subtitle: txt.subtitle, fullVer: txt.fullVer, buildFull: txt.buildLine,
      details: txt.details, copyright: options.copyright, statusText: txt.statusText,
      showUpdates, channel, checkLabel: dict.checkForUpdates, downloadLabel: dict.downloadUpdate, retryLabel,
    });
  }
  return buildStandardAboutHtml({
    subtitle: txt.subtitle, description: txt.description, details: txt.details,
    buildStr: txt.buildLine, fullVer: txt.fullVer, metaText: txt.metaText,
    showUpdates, channel, versionLabel: dict.versionLabel, checkLabel: dict.checkForUpdates,
    downloadLabel: dict.downloadUpdate, retryLabel,
  });
}

export function cacheAboutDomRefs(dialog) {
  dialog.boxEl = dialog.rootEl.querySelector('.abd-about-box');
  dialog.statusEl = dialog.rootEl.querySelector('.abd-about-status');
  dialog.actionEl = dialog.rootEl.querySelector('.abd-about-action');
  dialog.downloadBtn = dialog.rootEl.querySelector('.abd-btn-download-update');
  dialog.retryBtn = dialog.rootEl.querySelector('.abd-btn-retry-update');
  dialog.checkBtn = dialog.rootEl.querySelector('.abd-btn-check-updates');
  dialog.versionTextEl = dialog.rootEl.querySelector('.abd-about-version');
}

export function hideAboutActions(dialog) {
  setElVisible(dialog.actionEl, false);
  setElVisible(dialog.downloadBtn, false);
  setElVisible(dialog.retryBtn, false);
}

export function paintAboutUpdateResult(dialog, data, dict) {
  if (data && data.checkFailed) {
    dialog.renderUpdateError(/timeout/i.test(data.errorMessage || '') ? 'timeout' : 'network');
    if (dialog.statusEl && data.errorMessage) dialog.statusEl.textContent = data.errorMessage;
    return false;
  }
  clearAboutResultTimeout(dialog);
  dialog.isChecking = false;
  if (dialog.checkBtn) dialog.checkBtn.disabled = false;
  if (!dialog.statusEl) return true;

  const curVer = String((data && data.currentVersion) || dialog.options.version || '');
  const formattedVer = curVer.startsWith('v') ? curVer : `v${curVer}`;
  if (dialog.versionTextEl) dialog.versionTextEl.textContent = formattedVer;
  dialog.shell?.setSubtitle?.(formattedVer);

  if (data && data.isUpdateAvailable) {
    const latest = data.latestVersion || 'latest';
    dialog.statusEl.className = 'about-update-status abd-about-status success';
    dialog.statusEl.textContent = dict.newVersionAvailable.replace('{version}', latest);
    if (dialog.actionEl && dialog.downloadBtn) {
      setElVisible(dialog.actionEl, true);
      setElVisible(dialog.downloadBtn, true);
      setElVisible(dialog.retryBtn, false);
      dialog.downloadBtn.textContent = dict.downloadVersion.replace('{version}', latest);
      dialog.downloadBtn.href = data.downloadUrl || (dialog.options.repo ? `https://github.com/${dialog.options.repo}/releases/latest` : '#');
      bindDownloadClick(dialog.downloadBtn, dialog.options.getJuceBackend);
    }
  } else {
    dialog.statusEl.className = 'about-update-status abd-about-status';
    dialog.statusEl.textContent = dict.upToDate;
    hideAboutActions(dialog);
  }
  return true;
}

export function paintAboutUpdateError(dialog, reason, dict) {
  clearAboutResultTimeout(dialog);
  dialog.isChecking = false;
  if (dialog.checkBtn) dialog.checkBtn.disabled = false;
  if (!dialog.statusEl) return;

  const messages = {
    timeout: dialog.options.timeoutMessage || dict.updateCheckTimeout,
    rateLimit: dialog.options.rateLimitMessage || dict.updateCheckRateLimited || dict.updateCheckFailed,
    notFound: dialog.options.notFoundMessage || dict.updateCheckNotFound || dict.updateCheckFailed,
    network: dialog.options.errorMessage || dict.updateCheckFailed,
    unsupported: dialog.options.errorMessage || dict.updateCheckFailed,
  };
  if (reason === 'notFound') {
    dialog.statusEl.className = 'about-update-status abd-about-status info';
    dialog.statusEl.textContent = messages.notFound;
    hideAboutActions(dialog);
    return;
  }
  dialog.statusEl.className = 'about-update-status abd-about-status error';
  dialog.statusEl.textContent = messages[reason] || dict.updateCheckFailed;
  setElVisible(dialog.actionEl, true);
  setElVisible(dialog.downloadBtn, false);
  if (dialog.retryBtn) {
    setElVisible(dialog.retryBtn, true);
    dialog.retryBtn.textContent = dialog.options.retryLabel || dict.retryCheck;
  }
}
