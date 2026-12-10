/**
 * @file Shortcuts.js
 * @brief Registro declarativo de atajos de teclado (Ctrl/Cmd + Z/Y/S/O/E/N/I, F1) con exclusión de inputs editables.
 */

export const DEFAULT_SHORTCUTS = Object.freeze([
  { action: 'undo', key: 'z', primary: true },
  { action: 'redo', key: 'y', primary: true },
  { action: 'redo', key: 'z', primary: true, shift: true },
  { action: 'savePatchAs', key: 's', primary: true },
  { action: 'saveBank', key: 's', primary: true, shift: true },
  { action: 'loadPatch', key: 'o', primary: true },
  { action: 'exportSysEx', key: 'e', primary: true },
  { action: 'resetPatch', key: 'n', primary: true },
  { action: 'settingsSystem', key: ',', primary: true },
  { action: 'liveSysExInspector', key: 'i', primary: true },
  { action: 'manual', key: 'f1' },
]);

export function isEditableTarget(target) {
  if (!target || typeof target.tagName !== 'string') return false;
  const tag = target.tagName.toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable === true;
}

export function matchShortcut(event, shortcuts = DEFAULT_SHORTCUTS) {
  if (!event || typeof event.key !== 'string') return null;
  const key = event.key.toLowerCase();
  const primary = Boolean(event.ctrlKey || event.metaKey);
  const shift = Boolean(event.shiftKey);
  const alt = Boolean(event.altKey);

  for (const sc of shortcuts) {
    if (!sc || String(sc.key).toLowerCase() !== key) continue;
    if (Boolean(sc.primary) !== primary) continue;
    if (Boolean(sc.shift) !== shift) continue;
    if (Boolean(sc.alt) !== alt) continue;
    return sc.action;
  }
  return null;
}

export function createShortcutRegistry(options = {}) {
  const entries = Array.isArray(options.shortcuts) ? options.shortcuts.map((s) => ({ ...s })) : DEFAULT_SHORTCUTS.map((s) => ({ ...s }));
  const ignoreEditable = options.ignoreEditable !== false;
  let onAction = typeof options.onAction === 'function' ? options.onAction : null;
  let attachedTarget = null;

  const register = (shortcut) => {
    if (!shortcut || !shortcut.action || !shortcut.key) return false;
    entries.push({ ...shortcut });
    return true;
  };

  const unregister = (action) => {
    let removed = 0;
    for (let i = entries.length - 1; i >= 0; --i) {
      if (entries[i].action === action) {
        entries.splice(i, 1);
        removed += 1;
      }
    }
    return removed;
  };

  const handleKeyDown = (event) => {
    if (!event) return null;
    if (ignoreEditable && isEditableTarget(event.target)) return null;
    const action = matchShortcut(event, entries);
    if (!action) return null;
    event.preventDefault?.();
    onAction?.(action, event);
    return action;
  };

  const attach = (target = options.target ?? (typeof document !== 'undefined' ? document : null)) => {
    if (!target || typeof target.addEventListener !== 'function') return () => {};
    if (attachedTarget) detach();
    attachedTarget = target;
    target.addEventListener('keydown', handleKeyDown);
    return () => detach();
  };

  const detach = () => {
    if (!attachedTarget || typeof attachedTarget.removeEventListener !== 'function') return;
    attachedTarget.removeEventListener('keydown', handleKeyDown);
    attachedTarget = null;
  };

  return {
    register,
    unregister,
    setOnAction: (fn) => { onAction = typeof fn === 'function' ? fn : null; },
    list: () => entries.map((s) => ({ ...s })),
    handleKeyDown,
    attach,
    detach,
  };
}
