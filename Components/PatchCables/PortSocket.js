export function createPortJack({
  id,
  direction = 'in',
  signal = 'audio',
  label = '',
  title = '',
  active = false,
  activity,
  tag = 'div',
} = {}) {
  const jack = document.createElement(tag);
  if (tag === 'button') jack.type = 'button';
  jack.className = 'mod-jack';
  const jackId = String(id || '');
  const resolvedLabel = label || jackId;
  const resolvedTitle = title || `${resolvedLabel} (${direction.toUpperCase()} - ${signal})`;
  const resolvedActivity = activity ?? (active ? '0.92' : '0.25');

  jack.dataset.jackId = jackId;
  jack.dataset.jackDirection = direction;
  jack.dataset.direction = direction;
  jack.dataset.portType = signal;
  jack.dataset.signal = signal;
  jack.setAttribute('aria-label', resolvedLabel);
  jack.setAttribute('title', resolvedTitle);
  jack.setAttribute('style', `--jack-signal-color: var(--sig-${signal}); --jack-activity: ${resolvedActivity};`);
  return jack;
}

export function createPortSocket(options = {}) {
  const { direction = 'in', label = '' } = options;
  const wrap = document.createElement('div');
  wrap.className = 'preview-port';

  const jack = createPortJack(options);
  const lbl = document.createElement('span');
  lbl.className = direction === 'out' ? 'mod-port-label mod-port-label--out' : 'mod-port-label';
  lbl.textContent = label || '';

  wrap.append(jack, lbl);
  return { el: wrap, jack, labelEl: lbl };
}
