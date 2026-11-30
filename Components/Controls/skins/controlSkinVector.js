/**
 * @fileoverview Default 'vector' control skin: pure CSS/SVG knob arc+pointer
 * with bipolar center fill and modulation halo/ring, plus tag-only renderers.
 */

function tagControl (el)
{
    el.classList.add('abd-skin--vector');
    return { root: el, update () {}, destroy () {} };
}

export const vectorSkin = {
    knob (host, control)
    {
        const root = document.createElement('div');
        root.className = 'abd-skin abd-skin--vector';

        const size = control.options?.size ?? 64;
        const sweep = 270;
        const start = -135;
        const bipolar = control.options?.bipolar === true;
        const origin = bipolar ? 0.5 : 0;

        root.innerHTML = `
            <svg class="abd-knob__svg" viewBox="0 0 50 50" width="${size}" height="${size}"
                 aria-hidden="true">
                <circle class="abd-knob__track" cx="25" cy="25" r="20.5"></circle>
                <circle class="abd-knob__arc" cx="25" cy="25" r="20.5"></circle>
                <circle class="abd-knob__mod-halo" cx="25" cy="25" r="20.5"></circle>
                <circle class="abd-knob__mod-ring" cx="25" cy="25" r="20.5"></circle>
                ${bipolar ? '<circle class="abd-knob__rest" cx="25" cy="10" r="1.3"></circle>' : ''}
                <line class="abd-knob__pointer" x1="25" y1="25" x2="25" y2="12"></line>
            </svg>`;

        const arc = root.querySelector('.abd-knob__arc');
        const pointer = root.querySelector('.abd-knob__pointer');
        const modHalo = root.querySelector('.abd-knob__mod-halo');
        const modRing = root.querySelector('.abd-knob__mod-ring');
        const circumference = 2 * Math.PI * 20.5;

        // Rotate the 270-degree window via CSS so it overrides any SVG attribute transform consistently.
        for (const el of [arc, modHalo, modRing])
        {
            el.style.transform = `rotate(${-start}deg)`;
            el.style.transformOrigin = '25px 25px';
        }

        host.appendChild(root);

        return {
            root,
            update ()
            {
                const v = typeof control.getValue === 'function' ? control.getValue() : 0;
                const from = Math.min(v, origin) * sweep;
                const len = Math.abs(v - origin) * sweep;

                // Hide zero-length strokes so rounded linecaps do not render a center/start dot.
                arc.style.display = len < 1.0e-6 ? 'none' : '';
                arc.style.strokeDasharray = `${(len / 360) * circumference} ${circumference}`;
                arc.style.strokeDashoffset = `${-(from / 360) * circumference}`;
                pointer.style.transform = `rotate(${start + v * sweep}deg)`;
                pointer.style.transformOrigin = '25px 25px';

                const mod = typeof control.getModulation === 'function'
                    ? control.getModulation() : 0;
                const modFrom = v * sweep;
                const to = Math.min(1, Math.max(-1, mod)) * sweep;

                if (Math.abs(to) < 1.0e-3)
                {
                    modHalo.style.display = 'none';
                    modRing.style.display = 'none';
                }
                else
                {
                    const begin = Math.min(modFrom, modFrom + to);
                    const span = Math.abs(to);

                    for (const el of [modHalo, modRing])
                    {
                        el.style.display = '';
                        el.style.strokeDasharray = `${(span / 360) * circumference} ${circumference}`;
                        el.style.strokeDashoffset = `${-(begin / 360) * circumference}`;
                    }
                }
            },
            destroy () {},
        };
    },

    slider (host, control) { return tagControl(control.wrapper); },
    toggle (host, control) { return tagControl(control.button); },
    select (host, control) { return tagControl(control.wrapper); },
    segmented (host, control) { return tagControl(control.wrapper); },
    numberbox (host, control) { return tagControl(control.wrapper); },
};
