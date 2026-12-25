/**
 * jsdom lacks PointerEvent (and setPointerCapture). The control family is built
 * on pointer events, so the tests polyfill them minimally — enough semantics for
 * the drag-core: constructor with clientX/clientY, bubbling, and capture no-ops.
 */

class PointerEventPolyfill extends MouseEvent
{
  constructor (type, params = {})
  {
    super(type, params);
    this.pointerId = params.pointerId ?? 1;
    this.pointerType = params.pointerType ?? 'mouse';
    this.isPrimary = params.isPrimary ?? true;
  }
}

if (typeof globalThis.PointerEvent === 'undefined')
  globalThis.PointerEvent = PointerEventPolyfill;

if (typeof HTMLElement !== 'undefined' && ! HTMLElement.prototype.setPointerCapture)
{
  HTMLElement.prototype.setPointerCapture = function setPointerCapture () {};
  HTMLElement.prototype.releasePointerCapture = function releasePointerCapture () {};
}

if (typeof HTMLCanvasElement !== 'undefined')
{
  const noop = () => {};
  const makeCtx2d = () => {
    const base = {
      clearRect: noop,
      fillRect: noop,
      strokeRect: noop,
      beginPath: noop,
      moveTo: noop,
      lineTo: noop,
      bezierCurveTo: noop,
      quadraticCurveTo: noop,
      arc: noop,
      roundRect: noop,
      closePath: noop,
      stroke: noop,
      fill: noop,
      save: noop,
      restore: noop,
      translate: noop,
      scale: noop,
      setTransform: noop,
      setLineDash: noop,
      fillText: noop,
      measureText: (t) => ({ width: String(t || '').length * 6 }),
      createLinearGradient: () => ({ addColorStop: noop }),
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      font: '',
      textAlign: 'left',
      textBaseline: 'alphabetic',
      globalAlpha: 1,
    };
    return new Proxy(base, {
      get(target, prop) {
        if (prop in target) return target[prop];
        return noop;
      },
    });
  };
  HTMLCanvasElement.prototype.getContext = function getContext (kind) {
    return kind === '2d' ? makeCtx2d() : null;
  };
}
