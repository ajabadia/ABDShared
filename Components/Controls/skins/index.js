/**
 * @fileoverview Control skins public entry point.
 * Built-ins: 'vector' (default CSS/SVG), 'ms2000' (Korg-flavoured vector), 'junio' (Juno sprites).
 */

import {
    CONTROL_KIND,
    registerSkin,
    getSkin,
    skinNames,
    applySkin,
} from './controlSkinRegistry.js';
import { vectorSkin } from './controlSkinVector.js';
import { ms2000Skin } from './controlSkinMs2000.js';
import { junioSkin } from './controlSkinJunio.js';

registerSkin('vector', vectorSkin);
registerSkin('ms2000', ms2000Skin);
registerSkin('junio', junioSkin);

export { CONTROL_KIND, registerSkin, getSkin, skinNames, applySkin };
