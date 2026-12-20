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
import { mc303Skin } from './controlSkinMc303.js';
import { pg1000Skin } from './controlSkinPg1000.js';

registerSkin('vector', vectorSkin);
registerSkin('ms2000', ms2000Skin);
registerSkin('junio', junioSkin);
registerSkin('mc303', mc303Skin);
registerSkin('pg1000', pg1000Skin);

export { CONTROL_KIND, registerSkin, getSkin, skinNames, applySkin };
