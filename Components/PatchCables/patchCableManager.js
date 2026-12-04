/* Gestor principal de cables: max 1 por entrada, fan-out libre, normalled y filtro por senal. */

import { JackRegistry } from './jackRegistry.js';
import { CableInteraction } from './cableInteraction.js';
import { renderCablePath, updateCablePositions, getSag, applyCableRepulsion } from './cableRenderer.js';
import { bindJackContextMenu } from './jackContextMenu.js';
import { CABLE_PHYSICS, CABLE_INTERACTION } from './cableConstants.js';

export class PatchCableManager {
    constructor(opts = {}) {
        this.svg = opts.svg;
        this.rackWrap = opts.rackWrap;
        this.cables = new Map();
        this.normalled = new Map();
        this.portTypes = new Map();
        this.jackRegistry = new JackRegistry();
        this.cablesHidden = false;
        this.showNormalled = true;
        this.cableTension = 0;
        this.signalPulse = CABLE_INTERACTION.SIGNAL_PULSE;
        this.rendered = [];
        this.hiddenTypes = new Set();
        this.selectedCable = null;
        this.onStateChange = opts.onStateChange || (() => {});
        this.interaction = new CableInteraction({
            manager: this,
            rackWrap: this.rackWrap,
            svg: this.svg,
        });
        if (this.rackWrap) {
            this.rackWrap.__abdmCableManager = this;
            this.rackWrap.addEventListener('pointermove', (e) => !this.cablesHidden && applyCableRepulsion(this.rendered, this.rackWrap, e.clientX, e.clientY));
            this.rackWrap.addEventListener('pointerleave', () => !this.cablesHidden && applyCableRepulsion(this.rendered, this.rackWrap, -9999, -9999));
            bindJackContextMenu(this);
        }
    }

    loadInitialState(cables, portTypesByJackId) {
        this.cables.clear();
        this.normalled.clear();
        this.portTypes = new Map(portTypesByJackId);
        for (const c of cables) {
            this.addCable(c.from.instance, c.from.port, c.to.instance, c.to.port,
                c.color || null, Boolean(c.normalled));
        }
    }

    createCable(fromId, toId, color = null) {
        const [fromInstance, ...fromRest] = String(fromId).split('.');
        const [toInstance, ...toRest] = String(toId).split('.');
        if (!fromInstance || !fromRest.length || !toInstance || !toRest.length) return false;
        return this.addCable(fromInstance, fromRest.join('.'), toInstance, toRest.join('.'), color, false);
    }

    addCable(fromInstance, fromPort, toInstance, toPort, color = null, normalled = false) {
        const fromId = `${fromInstance}.${fromPort}`;
        const toId = `${toInstance}.${toPort}`;

        // Regla: max 1 cable por entrada. El cable manual sustituye al existente
        // (incluidos normalled); un normalled no sobrescribe un cable manual.
        const existing = this.findCableByTo(toId);
        if (existing) {
            if (normalled && !existing.normalled) {
                return false;
            }
            this.removeCableByTo(toId);
        }

        const cable = {
            from: { instance: fromInstance, port: fromPort },
            to: { instance: toInstance, port: toPort },
            fromId,
            toId,
            color,
            normalled,
            id: `${fromId}->${toId}`,
        };
        this.cables.set(cable.id, cable);
        if (normalled) this.normalled.set(toId, cable);

        this.onStateChange();
        return cable;
    }

    markNormalledForInput(toId, cable) {
        this.normalled.set(toId, cable);
    }

    removeCableByTo(toId) {
        for (const [id, cable] of this.cables) {
            if (cable.toId === toId) {
                this.cables.delete(id);
                this.normalled.delete(toId);
                this.onStateChange();
                return cable;
            }
        }
        return null;
    }

    findCableByTo(toId) {
        for (const cable of this.cables.values()) {
            if (cable.toId === toId) return cable;
        }
        return null;
    }

    findCableByFrom(fromId) {
        const results = [];
        for (const cable of this.cables.values()) {
            if (cable.fromId === fromId) results.push(cable);
        }
        return results;
    }

    disconnectCable(cableId) {
        this.cables.delete(cableId);
        if (this.selectedCable === cableId) this.selectedCable = null;
        this.onStateChange();
    }

    selectCable(cableId) {
        this.selectedCable = cableId ?? null;
        this.onStateChange();
    }

    toggleCables() {
        this.cablesHidden = !this.cablesHidden;
        this.onStateChange();
        return this.cablesHidden;
    }

    setShowNormalled(show) {
        this.showNormalled = show;
        this.onStateChange();
    }

    setCableTension(tension) {
        this.cableTension = Math.max(0, Math.min(1, Number(tension) || 0));
        this.onStateChange();
    }

    setSignalPulse(enabled) {
        this.signalPulse = Boolean(enabled);
        this.onStateChange();
    }

    setSignalVisible(types, visible) {
        for (const t of Array.isArray(types) ? types : [types]) {
            if (visible) this.hiddenTypes.delete(t);
            else this.hiddenTypes.add(t);
        }
        this.onStateChange();
    }

    render(svg = this.svg, rackWrap = this.rackWrap) {
        if (!svg || !rackWrap) return;
        const hostRect = rackWrap.getBoundingClientRect();
        svg.setAttribute('viewBox', `0 0 ${Math.max(1, Math.round(hostRect.width))} ${Math.max(1, Math.round(hostRect.height))}`);
        svg.replaceChildren();
        this.rendered = [];

        if (this.cablesHidden) return;

        const positions = this.jackRegistry.getPositionsByIds(
            [...this.cables.values()].flatMap(c => [c.fromId, c.toId]),
            rackWrap
        );

        for (const cable of this.cables.values()) {
            const fromPos = positions[cable.fromId];
            const toPos = positions[cable.toId];
            if (!fromPos || !toPos) continue;

            const sag = getSag(Math.hypot(toPos.x - fromPos.x, toPos.y - fromPos.y), this.cableTension);
            const cableColor = cable.color || null;
            const portType = this.portTypes.get(cable.fromId) || 'audio';

            if ((cable.normalled && !this.showNormalled) || this.hiddenTypes.has(portType)) continue;

            const { path, flowPath } = renderCablePath(svg, fromPos.x, fromPos.y, toPos.x, toPos.y,
                portType, cableColor, cable.normalled, sag, this.signalPulse && !cable.normalled);
            path.setAttribute('data-cable-id', cable.id);
            this.rendered.push({ fromPos, toPos, sag, path, flowPath });
            if (this.selectedCable === cable.id) {
                path.setAttribute('stroke-width', String(CABLE_PHYSICS.STROKE_WIDTH + 2));
                path.classList.add('cable-path--selected');
            }
        }
    }

    attach() { this.interaction.attach(); }
    detach() { this.interaction.detach(); }
    getCableCount() { return this.cables.size; }
    get cablesArray() { return [...this.cables.values()]; }
}
