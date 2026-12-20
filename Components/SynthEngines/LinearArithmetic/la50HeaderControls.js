/**
 * ABDShared — Components/SynthEngines/LinearArithmetic/la50HeaderControls.js
 * Compact header partial LED mutes (U1/U2/L1/L2) and inline Patch/Tone name editor.
 * Strictly < 130 lines. 0 #hex/rgb literals. Zero emojis.
 */

const PARTIAL_MUTES = [
  { key: 'u.p1.enabled', label: 'U1', title: 'Upper Partial 1 On/Off' },
  { key: 'u.p2.enabled', label: 'U2', title: 'Upper Partial 2 On/Off' },
  { key: 'l.p1.enabled', label: 'L1', title: 'Lower Partial 1 On/Off' },
  { key: 'l.p2.enabled', label: 'L2', title: 'Lower Partial 2 On/Off' },
];

export function mountLa50HeaderControls(hostEl, bridge, options = {}) {
  if (!hostEl) return null;
  const wrap = document.createElement('div');
  wrap.className = 'abd-kit-row la50-header-ctrls';

  const muteGroup = document.createElement('div');
  muteGroup.className = 'abd-kit-row la50-partial-mutes';
  muteGroup.setAttribute('role', 'group');
  muteGroup.setAttribute('aria-label', 'Partial On-Off');
  const muteBtns = PARTIAL_MUTES.map((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'abd-engine-btn la50-mute-led';
    btn.dataset.partialMute = item.key;
    btn.textContent = item.label;
    btn.title = item.title;
    btn.addEventListener('click', () => {
      const cur = Number(bridge?.getParam?.(item.key) ?? 1) >= 0.5 ? 1 : 0;
      bridge?.setParam?.(item.key, cur ? 0 : 1);
    });
    muteGroup.appendChild(btn);
    return { ...item, btn };
  });

  const nameBtn = document.createElement('button');
  nameBtn.type = 'button';
  nameBtn.className = 'abd-engine-btn la50-name-btn';
  nameBtn.dataset.act = 'edit-names';
  nameBtn.title = options.locale === 'es' ? 'Editar nombres Patch / Upper / Lower' : 'Edit Patch / Upper / Lower Names';

  const pop = document.createElement('div');
  pop.className = 'la50-name-popover';
  pop.hidden = true;
  const mkInput = (target, label, maxLen) => {
    const row = document.createElement('label');
    row.className = 'la50-name-row';
    const span = document.createElement('span');
    span.textContent = label;
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.maxLength = maxLen;
    inp.dataset.nameTarget = target;
    inp.addEventListener('change', () => bridge?.setPatchOrToneName?.(target, inp.value));
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { bridge?.setPatchOrToneName?.(target, inp.value); pop.hidden = true; }
      else if (e.key === 'Escape') pop.hidden = true;
    });
    row.append(span, inp);
    pop.appendChild(row);
    return inp;
  };
  const inPatch = mkInput('patch', 'PATCH', 18);
  const inUpper = mkInput('u', 'UPPER', 10);
  const inLower = mkInput('l', 'LOWER', 10);

  nameBtn.addEventListener('click', () => { pop.hidden = !pop.hidden; });
  wrap.append(muteGroup, nameBtn, pop);
  hostEl.appendChild(wrap);

  const sync = (state = {}) => {
    const st = state && Object.keys(state).length ? state : (bridge?.getState?.() || {});
    for (const m of muteBtns) {
      const val = st[m.key] !== undefined ? st[m.key] : bridge?.getParam?.(m.key);
      const on = val === undefined ? true : Number(val) >= 0.5;
      m.btn.setAttribute('aria-pressed', String(on));
      m.btn.classList.toggle('is-active', on);
    }
    const pName = String(st.patchName || bridge?.getPresetName?.() || 'Fantasia').slice(0, 18);
    const uName = String(st['u.toneName'] || 'Upper').slice(0, 10);
    const lName = String(st['l.toneName'] || 'Lower').slice(0, 10);
    nameBtn.textContent = `U:${uName} L:${lName}`;
    if (document.activeElement !== inPatch) inPatch.value = pName;
    if (document.activeElement !== inUpper) inUpper.value = uName;
    if (document.activeElement !== inLower) inLower.value = lName;
  };
  sync();

  return { el: wrap, sync, destroy: () => wrap.remove() };
}
