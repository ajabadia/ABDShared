/**
 * @fileoverview 'junio' Roland Juno-flavoured photographic sprite control skin.
 * Resolves default PNG sprites from Assets/assets/junio/ via import.meta.url.
 */

const JUNIO_KNOB_URL = new URL('../../../Assets/assets/junio/knob.png', import.meta.url).href;
const JUNIO_SLOT_URL = new URL('../../../Assets/assets/junio/slider_slot.png', import.meta.url).href;
const JUNIO_CAP_URL = new URL('../../../Assets/assets/junio/slider_cap.png', import.meta.url).href;

export const junioSkin = {
    knob (host, control)
    {
        const root = document.createElement('div');
        root.className = 'abd-knob-ring';

        const sprite = control.options?.spriteUrl ?? JUNIO_KNOB_URL;
        const size = control.options?.size ?? 64;

        root.style.cssText = `
            width: ${size}px;
            height: ${size}px;
            background: url('${sprite}') no-repeat center;
            background-size: contain;
            position: relative;
            cursor: grab;
            touch-action: none;
        `;

        const marker = document.createElement('div');
        marker.className = 'knob';
        marker.style.cssText = `
            position: absolute;
            width: 2px;
            height: 6px;
            background: var(--color-led-core, currentColor);
            left: 50%;
            top: 17px;
            transform: translateX(-50%);
            transform-origin: center 13px;
            box-shadow: 0 0 2px var(--color-bg-base);
            border-radius: 1px;
        `;

        root.appendChild(marker);
        host.appendChild(root);

        return {
            root,
            update ()
            {
                const v = typeof control.getValue === 'function' ? control.getValue() : 0;
                const angle = v * 270 - 135;
                marker.style.transform = `translateX(-50%) rotate(${angle}deg)`;
            },
            destroy () {},
        };
    },

    slider (host, control)
    {
        const isVertical = control.options?.orientation === 'vertical';
        const slotUrl = control.options?.slotUrl ?? JUNIO_SLOT_URL;
        const capUrl = control.options?.capUrl ?? JUNIO_CAP_URL;

        if (isVertical)
            control.wrapper.classList.add('v-slider');
        else
            control.wrapper.classList.add('v-slider', 'v-slider-mini');

        control.wrapper.style.cssText = `
            width: ${isVertical ? 32 : 160}px;
            height: ${isVertical ? 160 : 32}px;
            background: url('${slotUrl}') no-repeat center center;
            background-size: contain;
            position: relative;
            cursor: ${isVertical ? 'ns-resize' : 'ew-resize'};
        `;

        const track = document.createElement('div');
        track.className = 'track';
        track.style.cssText = isVertical
            ? 'position: absolute; top: 8px; bottom: 8px; width: 4px; left: 14px; background: transparent;'
            : 'position: absolute; left: 8px; right: 8px; top: 0; bottom: 0; height: 4px; background: transparent;';
        control.wrapper.appendChild(track);

        const handle = document.createElement('div');
        handle.className = 'handle';
        handle.style.cssText = `
            position: absolute;
            width: ${isVertical ? 32 : 16}px;
            height: ${isVertical ? 16 : 32}px;
            top: 0;
            left: 0;
            background: url('${capUrl}') no-repeat center center;
            background-size: contain;
            pointer-events: none;
        `;
        control.wrapper.appendChild(handle);

        const originalRender = control.render.bind(control);
        control.render = () =>
        {
            originalRender();
            const v = control.getValue();
            const trackEl = control.wrapper.querySelector('.track');
            const handleEl = control.wrapper.querySelector('.handle');
            const vertical = control.options?.orientation === 'vertical';
            const containerDim = vertical ? trackEl.clientHeight : trackEl.clientWidth;
            const handleDim = vertical ? handleEl.clientHeight : handleEl.clientWidth;
            const availableSpace = Math.max(0, containerDim - handleDim);

            if (availableSpace >= 0)
            {
                const pos = (1 - v) * availableSpace;
                handleEl.style.top = vertical ? `${pos}px` : '0';
                handleEl.style.left = vertical ? '0' : `${pos}px`;
            }
        };

        return {
            root: control.wrapper,
            update: () => control.render(),
            destroy () {},
        };
    },

    toggle (host, control)
    {
        control.button.classList.add('abd-toggle--junio');
        return { root: control.button, update () {}, destroy () {} };
    },
};
