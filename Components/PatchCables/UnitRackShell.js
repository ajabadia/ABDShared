export function createUnitRackShell({ instanceId, moduleId, title = '', hp = 8, skin = 'inherit', onRemove = null } = {}) {
  const chassis = document.createElement('section');
  chassis.className = 'module-chassis';
  chassis.dataset.instanceId = String(instanceId || '');
  if (moduleId) chassis.dataset.moduleId = String(moduleId);
  chassis.dataset.hp = String(hp);
  chassis.dataset.skin = skin;

  for (const pos of ['tl', 'tr', 'bl', 'br']) {
    const screw = document.createElement('span');
    screw.className = `mod-screw mod-screw--${pos}`;
    chassis.appendChild(screw);
  }

  const header = document.createElement('header');
  header.className = 'mod-header';
  const nameEl = document.createElement('span');
  nameEl.className = 'mod-header__name';
  nameEl.textContent = title || moduleId || '';
  const hpEl = document.createElement('span');
  hpEl.className = 'mod-header__hp';
  hpEl.textContent = `${hp}HP`;
  header.append(nameEl, hpEl);

  if (typeof onRemove === 'function') {
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'mod-header__remove';
    rm.textContent = 'x';
    rm.addEventListener('click', (ev) => { ev.stopPropagation(); onRemove(instanceId); });
    header.appendChild(rm);
  }

  const controls = document.createElement('div');
  controls.className = 'mod-controls-grid';
  const jacks = document.createElement('div');
  jacks.className = 'mod-jacks-bay';
  chassis.append(header, controls, jacks);

  return { el: chassis, header, controls, jacks };
}
