/**
 * @fileoverview Control skin registry and dispatcher decoupled from control logic.
 * Skins own DOM structure and CSS class names; controls own state and interaction.
 */

const registry = new Map();

/** @brief Tag a control instance with its kind ('knob' | 'slider' | 'toggle' | 'select' | 'segmented' | 'numberbox'). */
export const CONTROL_KIND = Symbol('abd.control.kind');

/** @brief Register a skin under a name. Overwriting is allowed on purpose. */
export function registerSkin (name, renderers)
{
    registry.set(name, renderers);
}

/** @brief Get a skin renderer map, or null when unknown (caller falls back). */
export function getSkin (name)
{
    return registry.get(name) ?? null;
}

/** @brief Names registered, for diagnostics and tests. */
export function skinNames ()
{
    return [...registry.keys()];
}

/**
 * @brief Apply a skin by name to a control, dispatching by its kind.
 * Falls back to the 'vector' renderer for kinds the skin omits,
 * and to the 'vector' skin entirely when the name is unknown.
 */
export function applySkin (name, host, control)
{
    const kind = control?.[CONTROL_KIND] ?? 'knob';
    const map = registry.get(name) ?? registry.get('vector');

    if (map == null)
        throw new Error('ABD skins: no skin registered (registry empty)');

    const fn = typeof map[kind] === 'function'
        ? map[kind]
        : registry.get('vector')?.[kind];

    if (typeof fn !== 'function')
        throw new Error(`ABD skins: no renderer for control kind '${kind}'`);

    return fn(host, control);
}
