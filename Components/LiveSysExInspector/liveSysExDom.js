/**
 * @file liveSysExDom.js
 * @brief Construccion segura del arbol DOM base para LiveSysExInspector.
 * Strictly < 150 lines. 0 #hex/rgb literals.
 */

function makeSpan(className, text = '') {
  const el = document.createElement('span');
  el.className = className;
  if (text) el.textContent = text;
  return el;
}

function makeButton(className, label, title, onClick, isHtml = false) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = className;
  if (isHtml) btn.innerHTML = label;
  else btn.textContent = label;
  if (title) btn.title = title;
  if (typeof onClick === 'function') btn.addEventListener('click', onClick);
  return btn;
}

export function buildSysExInspectorDom({ title, floating, handlers }) {
  if (typeof document === 'undefined') return null;

  const rootEl = document.createElement('div');
  rootEl.className = 'sysex-inspector';
  rootEl.setAttribute('role', 'region');
  rootEl.setAttribute('aria-label', title || 'Live SysEx Inspector');
  if (floating) {
    rootEl.classList.add('sysex-inspector--floating');
    rootEl.setAttribute('open', '');
  }

  const headerEl = document.createElement('div');
  headerEl.className = 'sysex-inspector__header';

  const titleArea = document.createElement('div');
  titleArea.className = 'sysex-inspector__title-area';

  const iconBadge = makeSpan('sysex-inspector__tag', 'SYS/EX');
  const titleText = makeSpan('sysex-inspector__title', title);
  const liveBadge = makeSpan('sysex-inspector__badge sysex-inspector__badge--live', 'LIVE');
  const sizeBadgeEl = makeSpan('sysex-inspector__badge sysex-inspector__badge--size', '0 B');
  const diffBadgeEl = makeSpan('sysex-inspector__badge sysex-inspector__badge--diff');
  diffBadgeEl.style.display = 'none';

  titleArea.append(iconBadge, titleText, liveBadge, sizeBadgeEl, diffBadgeEl);

  const actions = document.createElement('div');
  actions.className = 'sysex-inspector__actions';

  const snapABtn = makeButton('sysex-inspector__btn', 'Snap A', 'Capturar estado actual como Snapshot de referencia A', handlers.onSnapA);
  const diffBtnEl = makeButton('sysex-inspector__btn', 'Diff A/B', 'Alternar visualización de diferencias con Snapshot A', handlers.onDiff);
  const copyHexBtn = makeButton('sysex-inspector__btn', 'Copy Hex', '', handlers.onCopyHex);
  const copyArrBtn = makeButton('sysex-inspector__btn', 'Copy Array', '', handlers.onCopyArray);
  const exportBtn = makeButton('sysex-inspector__btn', 'Export .syx', '', handlers.onExport);

  actions.append(snapABtn, diffBtnEl, copyHexBtn, copyArrBtn, exportBtn);

  let popoutBtnEl = null;
  if (floating) {
    popoutBtnEl = makeButton(
      'sysex-inspector__btn sysex-inspector__btn--icon sysex-inspector__btn--popout',
      '&#x29C9;',
      'Abrir en ventana externa / Desacoplar a otra pantalla',
      handlers.onPopout,
      true,
    );
    const minBtn = makeButton('sysex-inspector__btn sysex-inspector__btn--icon', '&minus;', 'Minimizar / Restaurar', handlers.onMinimize, true);
    const closeBtn = makeButton('sysex-inspector__btn sysex-inspector__btn--icon sysex-inspector__btn--close', '&times;', 'Cerrar (Esc)', handlers.onClose, true);
    actions.append(popoutBtnEl, minBtn, closeBtn);
  }

  headerEl.append(titleArea, actions);

  const metaEl = document.createElement('div');
  metaEl.className = 'sysex-inspector__meta-bar';

  const bodyEl = document.createElement('div');
  bodyEl.className = 'sysex-inspector__body';

  const footerEl = document.createElement('div');
  footerEl.className = 'sysex-inspector__footer';

  const infoTextEl = makeSpan('sysex-inspector__info-text', 'Byte mutators emit visual pulse on mutation.');
  const feedbackEl = makeSpan('sysex-inspector__feedback');
  footerEl.append(infoTextEl, feedbackEl);

  rootEl.append(headerEl, metaEl, bodyEl, footerEl);

  return {
    rootEl,
    headerEl,
    metaEl,
    bodyEl,
    footerEl,
    infoTextEl,
    feedbackEl,
    sizeBadgeEl,
    diffBadgeEl,
    diffBtnEl,
    popoutBtnEl,
  };
}
