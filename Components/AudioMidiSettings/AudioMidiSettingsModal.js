/**
 * Shared Standalone Audio & MIDI Settings Modal (0 window.__JUCE__ coupling).
 * Communicates exclusively via injected bridge (`window.__ABD_BRIDGE__`, embed by PluginWrapper).
 */
const STRINGS = {
    en: {
        title: 'Audio & MIDI Settings',
        audioDevice: 'Audio Output Device',
        defaultTag: 'Default',
        sampleRate: 'Sample Rate',
        bufferSize: 'Buffer Size',
        samples: 'samples',
        midiInputs: 'MIDI Inputs',
        noMidi: 'No MIDI input devices detected',
        cancel: 'Cancel',
        apply: 'Apply & Save',
    },
    es: {
        title: 'Ajustes de Audio y MIDI',
        audioDevice: 'Dispositivo de salida de audio',
        defaultTag: 'Predeterminado',
        sampleRate: 'Frecuencia de muestreo',
        bufferSize: 'Tamaño de buffer',
        samples: 'muestras',
        midiInputs: 'Entradas MIDI',
        noMidi: 'No se han detectado entradas MIDI',
        cancel: 'Cancelar',
        apply: 'Aplicar y guardar',
    },
};

function detectLocale() {
    try {
        const stored = localStorage.getItem('abdsynths.locale');
        const lang = (stored || document.documentElement?.lang || navigator.language || 'en').toLowerCase();
        return lang.startsWith('es') ? 'es' : 'en';
    } catch {
        return 'en';
    }
}

function detectLightTheme() {
    try {
        const docTheme = document.documentElement?.getAttribute('data-theme') || document.body?.getAttribute('data-theme');
        if (docTheme === 'light') return true;
        if (docTheme === 'dark') return false;
        if (document.documentElement?.classList.contains('theme-light') || document.body?.classList.contains('theme-light')) return true;
        const probes = [
            document.querySelector('.app-shell, .synth-shell, .studio-shell'),
            document.body,
            document.documentElement,
        ].filter(Boolean);
        for (const el of probes) {
            const bg = getComputedStyle(el).backgroundColor;
            const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
            if (!m || (m[4] !== undefined && parseFloat(m[4]) < 0.1)) continue;
            const lum = (0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3])) / 255;
            return lum > 0.52;
        }
        return false;
    } catch {
        return false;
    }
}

export function createAudioMidiSettingsModal(bridge = globalThis.__ABD_BRIDGE__) {
    let backdrop = null;
    let themeObserver = null;

    function close() {
        if (themeObserver) {
            themeObserver.disconnect();
            themeObserver = null;
        }
        if (backdrop && backdrop.parentNode) {
            backdrop.parentNode.removeChild(backdrop);
        }
        backdrop = null;
    }

    async function show() {
        if (!bridge || typeof bridge.getAudioMidiDevices !== 'function') return;
        const raw = await bridge.getAudioMidiDevices();
        const state = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (!state || !state.isStandalone) return;

        close();

        const t = STRINGS[detectLocale()];
        const applyThemeClass = () => {
            if (backdrop) backdrop.classList.toggle('abd-am-light', detectLightTheme());
        };

        backdrop = document.createElement('div');
        backdrop.className = 'abd-am-backdrop';
        applyThemeClass();
        if (typeof MutationObserver !== 'undefined') {
            themeObserver = new MutationObserver(applyThemeClass);
            if (document.documentElement) themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
            if (document.body) themeObserver.observe(document.body, { attributes: true, attributeFilter: ['data-theme', 'class'] });
        }
        backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop) close();
        });

        const modal = document.createElement('div');
        modal.className = 'abd-am-modal';

        const header = document.createElement('div');
        header.className = 'abd-am-header';
        const title = document.createElement('h3');
        title.className = 'abd-am-title';
        title.textContent = t.title;
        const closeBtn = document.createElement('button');
        closeBtn.className = 'abd-am-close';
        closeBtn.type = 'button';
        closeBtn.textContent = '×';
        closeBtn.addEventListener('click', close);
        header.append(title, closeBtn);

        const body = document.createElement('div');
        body.className = 'abd-am-body';

        // Audio Output Device
        const devSelect = document.createElement('select');
        devSelect.className = 'abd-am-select';
        (state.audioDevices || []).forEach((d) => {
            const opt = document.createElement('option');
            opt.value = String(d.index);
            opt.textContent = d.isDefault ? `${d.name} (${t.defaultTag})` : d.name;
            if (d.index === state.currentAudioDevice) opt.selected = true;
            devSelect.appendChild(opt);
        });
        const devField = document.createElement('div');
        devField.className = 'abd-am-field';
        const devLabel = document.createElement('label');
        devLabel.className = 'abd-am-label';
        devLabel.textContent = t.audioDevice;
        devField.append(devLabel, devSelect);

        // Sample Rate & Buffer Size
        const row = document.createElement('div');
        row.className = 'abd-am-row';

        const srSelect = document.createElement('select');
        srSelect.className = 'abd-am-select';
        (state.sampleRates || [44100, 48000, 88200, 96000]).forEach((sr) => {
            const opt = document.createElement('option');
            opt.value = String(sr);
            opt.textContent = `${sr} Hz`;
            if (sr === state.currentSampleRate) opt.selected = true;
            srSelect.appendChild(opt);
        });
        const srField = document.createElement('div');
        srField.className = 'abd-am-field';
        const srLabel = document.createElement('label');
        srLabel.className = 'abd-am-label';
        srLabel.textContent = t.sampleRate;
        srField.append(srLabel, srSelect);

        const bufSelect = document.createElement('select');
        bufSelect.className = 'abd-am-select';
        (state.bufferSizes || [64, 128, 256, 512, 1024]).forEach((bs) => {
            const opt = document.createElement('option');
            opt.value = String(bs);
            opt.textContent = `${bs} ${t.samples}`;
            if (bs === state.currentBufferSize) opt.selected = true;
            bufSelect.appendChild(opt);
        });
        const bufField = document.createElement('div');
        bufField.className = 'abd-am-field';
        const bufLabel = document.createElement('label');
        bufLabel.className = 'abd-am-label';
        bufLabel.textContent = t.bufferSize;
        bufField.append(bufLabel, bufSelect);

        row.append(srField, bufField);

        // MIDI Inputs
        const midiField = document.createElement('div');
        midiField.className = 'abd-am-field';
        const midiLabel = document.createElement('label');
        midiLabel.className = 'abd-am-label';
        midiLabel.textContent = t.midiInputs;
        const midiList = document.createElement('div');
        midiList.className = 'abd-am-midi-list';

        const enabledSet = new Set(state.enabledMidiInputs || []);
        const checkboxes = [];
        const ports = state.midiInputPorts || [];
        if (ports.length === 0) {
            const empty = document.createElement('span');
            empty.textContent = t.noMidi;
            midiList.appendChild(empty);
        } else {
            ports.forEach((p) => {
                const lbl = document.createElement('label');
                lbl.className = 'abd-am-midi-item';
                const cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.value = String(p.index);
                cb.checked = enabledSet.size === 0 || enabledSet.has(p.name);
                checkboxes.push({ cb, name: p.name });
                lbl.append(cb, document.createTextNode(p.name));
                midiList.appendChild(lbl);
            });
        }
        midiField.append(midiLabel, midiList);

        body.append(devField, row, midiField);

        const footer = document.createElement('div');
        footer.className = 'abd-am-footer';
        const cancelBtn = document.createElement('button');
        cancelBtn.className = 'abd-am-btn';
        cancelBtn.type = 'button';
        cancelBtn.textContent = t.cancel;
        cancelBtn.addEventListener('click', close);

        const applyBtn = document.createElement('button');
        applyBtn.className = 'abd-am-btn abd-am-btn-primary';
        applyBtn.type = 'button';
        applyBtn.textContent = t.apply;
        applyBtn.addEventListener('click', async () => {
            const selectedMidi = checkboxes.filter((x) => x.cb.checked).map((x) => x.name);
            await bridge.setAudioMidiSettings({
                audioDeviceIndex: Number(devSelect.value),
                sampleRate: Number(srSelect.value),
                bufferSize: Number(bufSelect.value),
                enabledMidiInputs: selectedMidi,
            });
            close();
        });

        footer.append(cancelBtn, applyBtn);
        modal.append(header, body, footer);
        backdrop.appendChild(modal);
        document.body.appendChild(backdrop);
    }

    return { show, close };
}
