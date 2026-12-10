/**
 * @file FileDropRouter.js
 * @brief Enrutador declarativo de drag-and-drop para archivos (.syx, .wav, .abdbank, etc.).
 */

function normalizeExtension(name = '') {
  const idx = String(name).lastIndexOf('.');
  return idx >= 0 ? String(name).slice(idx).toLowerCase() : '';
}

async function readHeaderBytes(file, byteCount = 16) {
  if (!file || typeof file.slice !== 'function') return new Uint8Array(0);
  const blob = file.slice(0, byteCount);
  if (typeof blob.arrayBuffer === 'function') {
    return new Uint8Array(await blob.arrayBuffer());
  }
  return new Uint8Array(0);
}

/**
 * Crea un enrutador de arrastrar y soltar archivos sobre un elemento DOM.
 */
export function createFileDropRouter(targetEl, options = {}) {
  const routes = Array.isArray(options.routes) ? options.routes.slice() : [];
  const maxFileBytes = Number(options.maxFileBytes ?? 32 * 1024 * 1024);
  const dragOverClass = options.dragOverClass || 'is-drag-over';
  const onDropStart = typeof options.onDropStart === 'function' ? options.onDropStart : null;
  const onDropError = typeof options.onDropError === 'function' ? options.onDropError : null;
  const onUnhandled = typeof options.onUnhandled === 'function' ? options.onUnhandled : null;

  let dragDepth = 0;

  const setDragState = (active) => {
    if (!targetEl?.classList) return;
    targetEl.classList.toggle(dragOverClass, Boolean(active));
  };

  const matchRoute = async (file) => {
    const ext = normalizeExtension(file?.name);
    let cachedHeader = null;
    for (const route of routes) {
      if (!route || typeof route.handle !== 'function') continue;
      if (Array.isArray(route.extensions) && route.extensions.length > 0) {
        const normalized = route.extensions.map((e) => String(e).toLowerCase());
        if (!normalized.includes(ext)) continue;
      }
      if (typeof route.match === 'function') {
        if (cachedHeader === null) {
          cachedHeader = await readHeaderBytes(file, 16);
        }
        if (!route.match(file, cachedHeader)) continue;
      }
      return route;
    }
    return null;
  };

  const routeFiles = async (fileList, context = {}) => {
    const files = Array.from(fileList || []);
    const results = [];
    for (const file of files) {
      const fileSize = Number(file?.size ?? 0);
      if (maxFileBytes > 0 && fileSize > maxFileBytes) {
        const err = new Error(`File "${file?.name ?? 'unknown'}" exceeds maxFileBytes (${fileSize} > ${maxFileBytes})`);
        onDropError?.(err, file);
        results.push({ file, handled: false, error: err });
        continue;
      }
      try {
        const route = await matchRoute(file);
        if (!route) {
          onUnhandled?.(file);
          results.push({ file, handled: false });
          continue;
        }
        onDropStart?.(file, route);
        const value = await route.handle(file, { ...context, routeId: route.id });
        results.push({ file, handled: true, routeId: route.id, value });
      } catch (err) {
        onDropError?.(err, file);
        results.push({ file, handled: false, error: err });
      }
    }
    return results;
  };

  const onDragEnter = (ev) => {
    ev.preventDefault?.();
    dragDepth += 1;
    setDragState(true);
  };

  const onDragOver = (ev) => {
    ev.preventDefault?.();
    if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'copy';
  };

  const onDragLeave = (ev) => {
    ev.preventDefault?.();
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) setDragState(false);
  };

  const onDrop = (ev) => {
    ev.preventDefault?.();
    dragDepth = 0;
    setDragState(false);
    const files = ev.dataTransfer?.files;
    if (files && files.length > 0) {
      return routeFiles(files, { event: ev });
    }
    return Promise.resolve([]);
  };

  if (targetEl && typeof targetEl.addEventListener === 'function') {
    targetEl.addEventListener('dragenter', onDragEnter);
    targetEl.addEventListener('dragover', onDragOver);
    targetEl.addEventListener('dragleave', onDragLeave);
    targetEl.addEventListener('drop', onDrop);
  }

  return {
    registerRoute(route) {
      if (route && typeof route.handle === 'function') routes.push(route);
    },
    routeFiles,
    destroy() {
      dragDepth = 0;
      setDragState(false);
      if (targetEl && typeof targetEl.removeEventListener === 'function') {
        targetEl.removeEventListener('dragenter', onDragEnter);
        targetEl.removeEventListener('dragover', onDragOver);
        targetEl.removeEventListener('dragleave', onDragLeave);
        targetEl.removeEventListener('drop', onDrop);
      }
    },
  };
}
