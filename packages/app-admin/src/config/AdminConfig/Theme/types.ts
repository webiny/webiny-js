import type { COLOR_PALLETS } from "./consts.js";
import type { COLOR_SHADES } from "./consts.js";

export type ColorPalette = (typeof COLOR_PALLETS)[number];
export type ColorShade = (typeof COLOR_SHADES)[number];
