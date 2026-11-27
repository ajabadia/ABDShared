/**
 * ABDShared — Components/WebFrame/index.d.ts
 * TypeScript declarations for universal Web Frontend Framework components.
 */

export interface ModalDialogOptions {
  id?: string;
  className?: string;
  title?: string;
  badge?: string;
  subtitle?: string;
  sub?: string;
  actions?: HTMLElement | string;
  content?: HTMLElement | string;
  draggable?: boolean;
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
  onClose?: () => void;
  onDragEnd?: (left: number, top: number) => void;
}

export interface ModalDialogInstance {
  dialog: HTMLDialogElement;
  head: HTMLElement;
  body: HTMLElement;
  titleEl: HTMLElement;
  badgeEl: HTMLElement;
  subEl: HTMLElement;
  actionsWrap: HTMLElement;
  closeBtn: HTMLButtonElement;
  isOpen(): boolean;
  open(bringFront?: boolean): void;
  close(): void;
  toggle(): void;
  setTitle(text: string): void;
  setBadge(text: string): void;
  setSubtitle(text: string): void;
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
export declare function bringToFront(dialog: HTMLElement | null, baseZ?: number): void;

export { createSynthNavBar, SynthNavBar } from '../SynthNavBar/index.js';
export { createDrawer } from '../Drawer/index.js';
