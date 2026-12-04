export function createPortSocket({ id, direction = 'in', signal = 'audio', label = '' } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'preview-port';

  const jack = document.createElement('button');
  jack.type = 'button';
  jack.className = 'mod-jack';
  jack.dataset.jackId = String(id || '');
  jack.dataset.direction = direction;
  jack.dataset.signal = signal;
  jack.setAttribute('aria-label', label || String(id || ''));

  const lbl = document.createElement('span');
  lbl.className = 'mod-port-label';
  lbl.textContent = label || '';

  wrap.append(jack, lbl);
  return { el: wrap, jack, labelEl: lbl };
}
