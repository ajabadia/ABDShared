/**
 * ABDShared — Components/BankManager/bankManagerEmbedLauncher.js
 * Universal same-origin modal launcher embedding ABDBankManager CRUD UI via window.__synthBridge.
 * Strictly < 95 lines. 0 #hex/rgb literals. Zero emojis.
 */

import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { UnifiedBankModal } from './unifiedBankModal.js';

export function resolveBankManagerUrl(hostModel = '', customSrc = '') {
  const base = customSrc || 'abdbank/root.html';
  const sep = base.includes('?') ? '&' : '?';
  const withModel = hostModel ? `${base}${sep}model=${encodeURIComponent(hostModel)}` : base;
  try {
    if (typeof window !== 'undefined' && window.location?.href) {
      return new URL(withModel, window.location.href).href;
    }
  } catch { /* fallback to relative URL */ }
  return withModel;
}

export function openUniversalBankManager({
  hostModel = '',
  title = 'ABD Bank Manager',
  hostBridge = null,
  iframeSrc = '',
  zeroIframe = false,
  locale = 'en',
  onClose = null,
  ...rest
} = {}) {
  if (zeroIframe || !iframeSrc) {
    const modal = new UnifiedBankModal({
      modelId: hostModel,
      title,
      locale,
      onClose,
      ...rest,
    });
    modal.open();
    return {
      dialog: modal.dialog,
      modal,
      iframe: null,
      url: '',
      close: () => modal.close(),
    };
  }
  const es = locale === 'es';
  const prevBridge = typeof window !== 'undefined' ? window.__synthBridge : undefined;
  if (typeof window !== 'undefined' && hostBridge) window.__synthBridge = hostBridge;

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    if (typeof window !== 'undefined') {
      if (prevBridge === undefined) delete window.__synthBridge;
      else window.__synthBridge = prevBridge;
    }
    onClose?.();
  };

  const url = resolveBankManagerUrl(hostModel, iframeSrc);
  const iframe = document.createElement('iframe');
  iframe.className = 'abdbank-iframe abdbank-embed-iframe';
  iframe.title = title;
  iframe.src = url;
  iframe.style.width = '100%';
  iframe.style.height = '76vh';

  const dlg = createModalDialog({
    id: `abd-bm-embed-${hostModel || 'universal'}`,
    title,
    badge: (hostModel || 'BANK').toUpperCase(),
    subtitle: es ? 'Gestor Universal de Bancos y Presets (CRUD)' : 'Universal Bank & Preset Manager (CRUD)',
    closeLabel: es ? 'Cerrar' : 'Close',
    className: 'abdbank-modal-dialog',
    size: 'xl',
    mode: 'modal',
    closedby: 'any',
    width: '92vw',
    maxWidth: 1240,
    modal: true,
    content: iframe,
    onClose: () => {
      cleanup();
      dlg.destroy();
    },
  });

  dlg.open();
  return {
    dialog: dlg,
    iframe,
    url,
    close: () => dlg.close(),
  };
}
