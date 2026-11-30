/**
 * @fileoverview 'ms2000' Korg-flavoured vector control skin (knob rim/cap/dot,
 * token variants for toggle/select/segmented, and optional filmstrip slider).
 */

export const ms2000Skin = {
    knob (host, control)
    {
        const root = document.createElement('div');
        root.className = 'abd-skin abd-skin--ms2000';

        const size = control.options?.size ?? 64;

        root.innerHTML = `
            <svg viewBox="0 0 50 50" class="abd-ms2000-knob" width="${size}" height="${size}"
                 aria-hidden="true">
                <circle cx="25" cy="25" r="23" class="abd-ms2000-knob__rim"/>
                <circle cx="25" cy="25" r="19" class="abd-ms2000-knob__cap"/>
                <circle cx="25" cy="25" r="21.5" class="abd-ms2000-knob__mod-halo"
                        transform="rotate(135 25 25)"/>
                <circle cx="25" cy="25" r="21.5" class="abd-ms2000-knob__mod-ring"
                        transform="rotate(135 25 25)"/>
                <g class="abd-ms2000-knob__indicator-group">
                    <rect x="24" y="8" width="2" height="9" rx="1"
                          class="abd-ms2000-knob__tick"/>
                    <circle cx="25" cy="25" r="2.5" class="abd-ms2000-knob__dot"/>
                </g>
            </svg>`;

        const group = root.querySelector('.abd-ms2000-knob__indicator-group');
        const modHalo = root.querySelector('.abd-ms2000-knob__mod-halo');
        const modRing = root.querySelector('.abd-ms2000-knob__mod-ring');
        const ringCircumference = 2 * Math.PI * 21.5;

        host.appendChild(root);

        return {
            root,
            update ()
            {
                const v = typeof control.getValue === 'function' ? control.getValue() : 0;

                group.style.transform = `rotate(${-135 + v * 270}deg)`;
                group.style.transformOrigin = '25px 25px';

                const mod = typeof control.getModulation === 'function'
                    ? control.getModulation() : 0;
                const from = v * 270;
                const to = Math.min(1, Math.max(-1, mod)) * 270;

                if (Math.abs(to) < 1.0e-3)
                {
                    modHalo.style.display = 'none';
                    modRing.style.display = 'none';
                }
                else
                {
                    const begin = Math.min(from, from + to);
                    const span = Math.abs(to);

                    for (const el of [modHalo, modRing])
                    {
                        el.style.display = '';
                        el.style.strokeDasharray = `${(span / 360) * ringCircumference} ${ringCircumference}`;
                        el.style.strokeDashoffset = `${ringCircumference - (begin / 360) * ringCircumference}`;
                    }
                }
            },
            destroy () {},
        };
    },

    toggle (host, control)
    {
        control.button.classList.add('abd-toggle--ms2000');
        return { root: control.button, update () {}, destroy () {} };
    },

    select (host, control)
    {
        control.field.classList.add('abd-select__field--ms2000');
        return { root: control.wrapper, update () {}, destroy () {} };
    },

    segmented (host, control)
    {
        control.wrapper.classList.add('abd-segmented--ms2000');
        return { root: control.wrapper, update () {}, destroy () {} };
    },

    slider (host, control)
    {
        const vertical = control.options?.orientation === 'vertical';
        // Only bind a filmstrip sprite when explicitly passed; otherwise fall back cleanly to tokenized CSS.
        const spriteUrl = control.options?.spriteUrl ?? null;
        const frameWidth = control.options?.frameWidth ?? (vertical ? 58 : 230);
        const frameHeight = control.options?.frameHeight ?? (vertical ? 107 : 69);
        const frames = control.options?.frames ?? 128;

        control.wrapper.classList.add('abd-slider--ms2000');
        control.track.classList.add('abd-slider__track--ms2000');
        control.thumb.classList.add('abd-slider__thumb--ms2000');

        if (spriteUrl)
        {
            control.thumb.style.width = `${frameWidth}px`;
            control.thumb.style.height = `${frameHeight}px`;
            control.thumb.style.backgroundImage = `url('${spriteUrl}')`;
            control.thumb.style.backgroundRepeat = 'no-repeat';
            control.thumb.dataset.frames = `${frames}`;
            control.thumb.dataset.frameHeight = `${frameHeight}`;
        }

        return {
            root: control.wrapper,
            update ()
            {
                if (!spriteUrl) return;
                const v = typeof control.getValue === 'function' ? control.getValue() : 0;
                const frame = Math.round(v * (frames - 1));
                control.thumb.style.backgroundPosition = `0 -${frame * frameHeight}px`;
            },
            destroy () {},
        };
    },
};
