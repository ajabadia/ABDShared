/**
 * @file noticeService.js
 * @brief Servicio de avisos accesibles (aria-live), deduplicación (xN), cola acotada y log de sesión.
 */

const SEVERITIES = new Set(['info', 'success', 'warning', 'error']);
const normalizeSeverity = (severity) => (SEVERITIES.has(severity) ? severity : 'info');

const DEFAULT_MESSAGES = {
  dismiss: 'Dismiss notification',
  unknownReason: 'unknown error',
  loadError: 'Failed to load {file}: {reason}',
  moreErrorsOne: '(+1 more error)',
  moreErrors: '(+{n} more errors)',
  view: 'View',
};

function formatMessage(template, vars = {}) {
  return String(template ?? '').replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}

export function createNoticeLog(limit = 120) {
  const maxEntries = Math.max(1, Math.floor(limit));
  const entries = [];
  return {
    add(entry) {
      entries.push(entry);
      if (entries.length > maxEntries) {
        entries.splice(0, entries.length - maxEntries);
      }
      return entry;
    },
    list: () => entries.slice(),
    clear: () => { entries.length = 0; },
  };
}

export function createNoticeService(options = {}) {
  const {
    doc = typeof document !== 'undefined' ? document : null,
    host = null,
    autoHideMs = 4500,
    maxVisible = 3,
    logLimit = 120,
    classPrefix = 'abd-notice',
    rootClass = 'abd-notices',
    now = () => Date.now(),
    t = null,
    messages = {},
  } = options;

  const translate = (key, vars) => {
    const cleanKey = key.replace(/^notice\./, '');
    if (typeof t === 'function') {
      const res = t(key, vars);
      if (res && res !== key) return res;
    }
    const tpl = messages[cleanKey] ?? DEFAULT_MESSAGES[cleanKey] ?? key;
    return formatMessage(tpl, vars);
  };

  const log = createNoticeLog(logLimit);
  const live = [];
  const timers = new Map();
  let seq = 0;

  let root = null;
  if (doc && typeof doc.createElement === 'function') {
    root = doc.createElement('div');
    root.className = rootClass;
    root.setAttribute('role', 'status');
    root.setAttribute('aria-live', 'polite');
    root.setAttribute('aria-atomic', 'false');
    const mountTarget = host ?? doc.body ?? doc.documentElement;
    mountTarget?.appendChild?.(root);
  }

  const clearTimer = (id) => {
    const tm = timers.get(id);
    if (tm) {
      clearTimeout(tm);
      timers.delete(id);
    }
  };

  const renderItem = (notice) => {
    const el = doc.createElement('div');
    el.className = `${classPrefix} ${classPrefix}--${notice.severity}`;
    el.setAttribute('data-severity', notice.severity);
    el.setAttribute('data-notice-id', String(notice.id));

    const text = doc.createElement('span');
    text.className = `${classPrefix}__text`;
    text.textContent = notice.count > 1 ? `${notice.message} (x${notice.count})` : notice.message;

    if (notice.details?.length) {
      const list = doc.createElement('ul');
      list.className = `${classPrefix}__detail`;
      for (const item of notice.details) {
        const li = doc.createElement('li');
        li.textContent = String(item);
        list.appendChild(li);
      }
      text.appendChild(list);
    }
    el.appendChild(text);

    for (const action of notice.actions ?? []) {
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = `${classPrefix}__action ${classPrefix}__action--${action.id}`;
      btn.textContent = action.label;
      btn.addEventListener('click', () => {
        action.run?.();
        if (action.dismiss !== false) dismiss(notice.id);
      });
      el.appendChild(btn);
    }

    const close = doc.createElement('button');
    close.type = 'button';
    close.className = `${classPrefix}__close`;
    close.setAttribute('aria-label', translate('notice.dismiss'));
    close.textContent = 'x';
    close.addEventListener('click', () => dismiss(notice.id));
    el.appendChild(close);
    return el;
  };

  const render = () => {
    if (!root) return;
    if (typeof root.replaceChildren === 'function') {
      root.replaceChildren();
    } else {
      root.innerHTML = '';
    }
    for (const notice of live.slice(-maxVisible)) {
      root.appendChild(renderItem(notice));
    }
  };

  const dismiss = (id) => {
    clearTimer(id);
    const idx = live.findIndex((n) => n.id === id);
    if (idx < 0) return false;
    live.splice(idx, 1);
    render();
    return true;
  };

  const schedule = (notice) => {
    if (notice.sticky || autoHideMs <= 0) return;
    timers.set(notice.id, setTimeout(() => dismiss(notice.id), autoHideMs));
  };

  const keyOf = (notice) =>
    `${notice.severity}|${notice.message}|${(notice.actions ?? []).map((a) => a.id).join(',')}|${JSON.stringify(notice.details ?? [])}`;

  const push = ({ severity = 'info', message = '', details = [], actions = [], sticky = severity === 'error' } = {}) => {
    if (!message) return null;
    const sev = normalizeSeverity(severity);
    const key = keyOf({ severity: sev, message, actions, details });
    const existing = live.find((n) => n.key === key);
    if (existing) {
      existing.count += 1;
      log.add({
        id: existing.id,
        at: now(),
        severity: existing.severity,
        message: existing.message,
        actions: (existing.actions ?? []).map((a) => a.id),
        repeat: true,
      });
      clearTimer(existing.id);
      schedule(existing);
      render();
      return existing;
    }

    const notice = {
      id: ++seq,
      key,
      severity: sev,
      message,
      details,
      actions,
      sticky,
      count: 1,
      at: now(),
    };
    live.push(notice);
    if (live.length > maxVisible) {
      const dropped = live.shift();
      if (dropped) clearTimer(dropped.id);
    }
    log.add({
      id: notice.id,
      at: notice.at,
      severity: sev,
      message,
      actions: actions.map((a) => a.id),
    });
    schedule(notice);
    render();
    return notice;
  };

  const record = (message, severity = 'info') => {
    if (!message) return null;
    return log.add({ id: 0, at: now(), severity: normalizeSeverity(severity), message, actions: [] });
  };

  const reportLoadFailure = (file, errors = [], { onView } = {}) => {
    const list = (Array.isArray(errors) ? errors : [errors]).map(String);
    const [reason = translate('notice.unknownReason'), ...rest] = list;
    let suffix = '';
    if (rest.length === 1) suffix = ` ${translate('notice.moreErrorsOne')}`;
    else if (rest.length > 1) suffix = ` ${translate('notice.moreErrors', { n: rest.length })}`;
    const actions = onView ? [{ id: 'view', label: translate('notice.view'), run: onView }] : [];
    return push({
      severity: 'error',
      message: `${translate('notice.loadError', { file, reason })}${suffix}`,
      details: rest,
      sticky: true,
      actions,
    });
  };

  const destroy = () => {
    for (const tm of timers.values()) clearTimeout(tm);
    timers.clear();
    live.length = 0;
    root?.remove?.();
  };

  return {
    push,
    dismiss,
    record,
    reportLoadFailure,
    list: () => live.slice(),
    getLog: () => log.list(),
    clearLog: () => log.clear(),
    getRoot: () => root,
    destroy,
  };
}
