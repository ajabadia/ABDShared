/**
 * ABDShared — Components/WebFrame/index.d.ts
 * TypeScript declarations for universal Web Frontend Framework components.
 */

export type ModalDialogSize = 'sm' | 'md' | 'lg' | 'xl';
export type ModalDialogMode = 'modal' | 'modeless';
export type ModalDialogClosedBy = 'any' | 'closerequest' | 'none';

export interface ModalDialogOptions {
  id?: string;
  className?: string;
  title?: string;
  badge?: string;
  subtitle?: string;
  sub?: string;
  actions?: HTMLElement | string;
  subbar?: HTMLElement | string;
  content?: HTMLElement | string;
  footer?: HTMLElement | string;
  size?: ModalDialogSize;
  mode?: ModalDialogMode;
  closedby?: ModalDialogClosedBy;
  draggable?: boolean;
  resizable?: boolean;
  minWidth?: number;
  minHeight?: number;
  modal?: boolean;
  backdropClose?: boolean;
  closeOnEsc?: boolean;
  closeLabel?: string;
  width?: number | string;
  maxWidth?: number | string;
  maxHeight?: number | string;
  baseZIndex?: number;
  host?: HTMLElement;
  onOpen?: () => void;
  onClose?: (returnValue?: string) => void;
  onDragEnd?: (left: number, top: number) => void;
  onResize?: (width: number, height: number) => void;
  onResizeEnd?: (width: number, height: number) => void;
}

export interface ModalDialogInstance {
  dialog: HTMLDialogElement;
  head: HTMLElement;
  subbar: HTMLElement;
  body: HTMLElement;
  footer: HTMLElement;
  titleEl: HTMLElement;
  badgeEl: HTMLElement;
  subEl: HTMLElement;
  actionsWrap: HTMLElement;
  closeBtn: HTMLButtonElement;
  mode: ModalDialogMode;
  isOpen(): boolean;
  open(bringFront?: boolean): void;
  close(returnValue?: string): void;
  toggle(): void;
  setTitle(text: string): void;
  setBadge(text: string): void;
  setSubtitle(text: string): void;
  setSize(size?: ModalDialogSize): void;
  setSubbar(content?: HTMLElement | string): void;
  setFooter(content?: HTMLElement | string): void;
  setContent(content: HTMLElement | string): void;
  destroy(): void;
}

export declare const MODAL_ICON_CLOSE: string;
export declare function createModalDialog(options?: ModalDialogOptions): ModalDialogInstance;
export declare function attachDialogDrag(
  dialog: HTMLElement | null,
  handle: HTMLElement | null,
  opts?: { baseZIndex?: number; clampToWindow?: boolean; onDragEnd?: (left: number, top: number) => void }
): (() => void) | undefined;
export declare function attachDialogResize(
  dialog: HTMLElement | null,
  opts?: {
    baseZIndex?: number;
    minWidth?: number;
    minHeight?: number;
    maxWidth?: number | string;
    maxHeight?: number | string;
    clampToWindow?: boolean;
    onResize?: (width: number, height: number) => void;
    onResizeEnd?: (width: number, height: number) => void;
  }
): () => void;
export declare function attachLightDismissFallback(dialog: HTMLElement | null, closeFn: () => void): () => void;
export declare function registerFloatingDialog(dialog: HTMLElement | null, closeFn: () => void): () => void;
export declare function bringToFront(dialog: HTMLElement | null, baseZ?: number): void;

export { createSynthNavBar, SynthNavBar } from '../SynthNavBar/index.js';
export { createDrawer } from '../Drawer/index.js';
