export function isNewerVersion(remote, local) {
  const splitVer = (v) => {
    const clean = String(v || '').trim().replace(/^v/i, '');
    const dash = clean.indexOf('-');
    const core = dash === -1 ? clean : clean.slice(0, dash);
    const pre = dash === -1 ? '' : clean.slice(dash + 1).trim();
    return { parts: core.split('.').map((n) => parseInt(n, 10) || 0), pre };
  };
  const r = splitVer(remote);
  const l = splitVer(local);
  for (let i = 0; i < Math.max(r.parts.length, l.parts.length); i++) {
    const rv = r.parts[i] || 0;
    const lv = l.parts[i] || 0;
    if (rv !== lv) return rv > lv;
  }
  if (r.pre === l.pre) return false;
  if (!r.pre) return true;
  if (!l.pre) return false;
  const rp = r.pre.split('.');
  const lp = l.pre.split('.');
  for (let i = 0; i < Math.max(rp.length, lp.length); i++) {
    const a = rp[i];
    const b = lp[i];
    if (a === undefined) return false;
    if (b === undefined) return true;
    const an = /^\d+$/.test(a) ? Number(a) : null;
    const bn = /^\d+$/.test(b) ? Number(b) : null;
    if (an !== null && bn !== null && an !== bn) return an > bn;
    if (a !== b) return a > b;
  }
  return false;
}

export function getSavedUpdateChannel(explicit, allowPrerelease = false) {
  if (explicit === 'prod' || explicit === 'beta' || explicit === 'alpha') return explicit;
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem('abdsynths.updateChannel');
      if (saved === 'prod' || saved === 'beta' || saved === 'alpha') return saved;
    }
  } catch { /* ignore */ }
  return allowPrerelease ? 'beta' : 'prod';
}

export function saveUpdateChannel(channel) {
  try {
    if (typeof localStorage !== 'undefined' && (channel === 'prod' || channel === 'beta' || channel === 'alpha')) {
      localStorage.setItem('abdsynths.updateChannel', channel);
    }
  } catch { /* ignore */ }
}
