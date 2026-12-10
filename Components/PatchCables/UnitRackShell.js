export function createUnitRackShell({
  instanceId,
  moduleId,
  title = '',
  hp = 8,
  skin = 'inherit',
  onRemove = null,
  pinned = false,
  locked = false,
  bypassed = false,
  lockCustomSkin = false,
  screws = 4,
  screwStyle = 'phillips',
  plateVars = '',
  removeLabel = 'Quitar modulo',
  headerExtras = [],
  customFaceplate = false,
  columns,
  jackColumns,
  mountJacks = true,
} = {}) {
  const chassis = document.createElement('section');
  chassis.className = 'module-chassis';
  chassis.dataset.instanceId = String(instanceId || '');
  if (moduleId) chassis.dataset.moduleId = String(moduleId);
  chassis.dataset.hp = String(hp);
  chassis.dataset.skin = skin;
  chassis.dataset.pinned = String(Boolean(pinned));
  chassis.dataset.locked = String(Boolean(locked));
  chassis.dataset.bypassed = String(Boolean(bypassed));
  if (lockCustomSkin) chassis.setAttribute('data-lock-custom-skin', 'true');
  if (screwStyle && screwStyle !== 'phillips') chassis.setAttribute('data-screw-style', String(screwStyle));
  chassis.setAttribute('style', `--module-hp: ${hp};${plateVars ? ` ${plateVars}` : ''}`);

  const corners = screws === 0 ? [] : screws === 2 ? ['tl', 'br'] : ['tl', 'tr', 'bl', 'br'];
  for (const pos of corners) {
    const screw = document.createElement('span');
    screw.className = `mod-screw mod-screw--${pos}`;
    screw.setAttribute('aria-hidden', 'true');
    chassis.appendChild(screw);
  }

  const header = document.createElement('header');
  header.className = 'mod-header';
  const nameEl = document.createElement('span');
  nameEl.className = 'mod-header__name';
  nameEl.textContent = title || moduleId || '';
  header.appendChild(nameEl);

  for (const extra of headerExtras) {
    if (extra) header.appendChild(extra);
  }

  const hpEl = document.createElement('span');
  hpEl.className = 'mod-header__hp';
  hpEl.textContent = `${hp}HP`;
  header.appendChild(hpEl);

  if (typeof onRemove === 'function') {
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'mod-header__remove';
    rm.setAttribute('title', removeLabel);
    rm.setAttribute('aria-label', removeLabel);
    rm.textContent = 'x';
    rm.addEventListener('click', (ev) => { ev.stopPropagation(); onRemove(instanceId); });
    header.appendChild(rm);
  }

  const controls = document.createElement('div');
  if (customFaceplate) {
    controls.className = 'ui-faceplate-spacer';
  } else {
    controls.className = 'mod-controls-grid';
    controls.setAttribute('style', `--mod-columns: ${columns ?? (hp <= 6 ? 1 : 2)};`);
  }

  const jacks = document.createElement('div');
  jacks.className = 'mod-jacks-bay';
  const resolvedJackCols = jackColumns ?? (hp <= 6 ? 2 : hp <= 8 ? 3 : 4);
  jacks.setAttribute('style', `--mod-jack-columns: ${resolvedJackCols};`);

  chassis.append(header, controls);
  if (mountJacks) chassis.appendChild(jacks);

  return { el: chassis, header, titleEl: nameEl, hpEl, controls, jacks };
}
