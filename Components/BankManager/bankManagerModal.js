/**
 * ABDShared — Components/BankManager/bankManagerModal.js
 * Universal Modal Dialog for embedding BankManagerView (Zero-Iframe).
 * Strict line limit: < 150 lines.
 */

import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { BankManagerView } from './bankManagerView.js';

export class BankManagerModal {
  constructor(options = {}) {
    this.options = options;
    this.modelId = options.modelId || options.descriptor?.typeId || 'universal';
    this.title = options.title || options.modelName || 'ABD Bank Manager';
    this.dialog = null;
    this.viewInstance = null;
  }

  isOpen() {
    return this.dialog !== null;
  }

  open() {
    if (this.dialog) return;

    this.dialog = createModalDialog({
      id: `abd-bank-modal-${this.modelId}`,
      title: this.title,
      badge: this.modelId.toUpperCase(),
      closeLabel: this.options.locale === 'es' ? 'Cerrar' : 'Close',
      className: 'abdbank-modal-dialog',
      modal: true,
      onClose: () => {
        this.close();
      },
    });

    this.viewInstance = new BankManagerView(this.dialog.body, {
      ...this.options,
      onSelectPatch: (item, label, openEditor) => {
        this.options.onSelectPatch?.(item, label, openEditor);
        if (this.options.closeOnSelect) {
          this.close();
        }
      },
    });
  }

  close() {
    if (!this.dialog) return;
    const dlg = this.dialog;
    this.dialog = null;
    this.viewInstance?.destroy?.();
    this.viewInstance = null;
    dlg.close();
    this.options.onClose?.();
  }

  destroy() {
    this.close();
  }
}

/**
 * Direct mounting helper for backward compatibility with hosts
 * expecting mountBankManager(containerElement, options).
 */
export async function mountBankManager(containerElement, options = {}) {
  if (!containerElement) {
    throw new Error('[mountBankManager] Container element is required.');
  }
  const view = new BankManagerView(containerElement, options);
  return {
    unmount: () => view.destroy(),
    view,
  };
}
