export function attachPianoRollResize(dialogEl, onResize, minW = 560, minH = 420) {
  if (!dialogEl || dialogEl.dataset.prResize === '1') return () => {};
  dialogEl.dataset.prResize = '1';

  const makeHandle = (cls, mode) => {
    const h = document.createElement('div');
    h.className = `abd-pr-resize ${cls}`;
    h.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const rect = dialogEl.getBoundingClientRect();
      const sx = e.clientX, sy = e.clientY;
      dialogEl.style.maxWidth = 'none';
      dialogEl.style.maxHeight = 'none';
      dialogEl.style.width = `${rect.width}px`;
      dialogEl.style.height = `${rect.height}px`;
      const onMove = (ev) => {
        if (mode === 'r' || mode === 'br') {
          const maxW = Math.max(minW, (window.innerWidth || 1024) - rect.left - 4);
          const w = Math.max(minW, Math.min(maxW, rect.width + (ev.clientX - sx)));
          dialogEl.style.width = `${Math.round(w)}px`;
        }
        if (mode === 'b' || mode === 'br') {
          const maxH = Math.max(minH, (window.innerHeight || 768) - rect.top - 4);
          const hPx = Math.max(minH, Math.min(maxH, rect.height + (ev.clientY - sy)));
          dialogEl.style.height = `${Math.round(hPx)}px`;
        }
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });
    dialogEl.appendChild(h);
    return h;
  };

  const handles = [
    makeHandle('abd-pr-resize--r', 'r'),
    makeHandle('abd-pr-resize--b', 'b'),
    makeHandle('abd-pr-resize--br', 'br'),
  ];
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => onResize?.()) : null;
  ro?.observe(dialogEl);
  return () => { ro?.disconnect(); handles.forEach((h) => h.remove()); };
}
