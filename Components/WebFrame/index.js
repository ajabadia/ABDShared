/**
 * ABDShared — Components/WebFrame/index.js
 * Central entry point for universal Web Frontend Framework components.
 * Strict line limit: < 60 lines.
 */

export { attachDialogDrag, attachLightDismissFallback, bringToFront, registerFloatingDialog } from './dialogDragCore.js';
export { attachDialogResize } from './dialogResizeCore.js';
export { createModalDialog, MODAL_ICON_CLOSE } from './ModalDialog.js';
export { createSynthNavBar, SynthNavBar } from '../SynthNavBar/index.js';
export { createDrawer } from '../Drawer/index.js';
