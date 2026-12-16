import { createAbstraction } from "@webiny/feature/api";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationResolvedSettings } from "~/api/contracts/index.js";
import type { NavigationSettings } from "~/api/domain/NavigationSettings.js";
import type { NavigationSettingsValues } from "~/api/domain/settings.js";

export interface MenuSettingsCascadeInput {
    /** Global + languages. */
    settings: NavigationSettings;
    menuSettings: NavigationSettingsValues;
    language?: string;
}

export interface ISettingsCascade {
    /** Levels: menu, language (when the menu has a language with an entry), global. */
    forMenu(input: MenuSettingsCascadeInput): NavigationResolvedSettings;
    /** Reuses the menu's parsed levels and adds the node level first. */
    forNode(menu: NavigationResolvedSettings, node: NavigationMenuNode): NavigationResolvedSettings;
}

export const SettingsCascade = createAbstraction<ISettingsCascade>(
    "NavigationMenus/SettingsCascade"
);

export namespace SettingsCascade {
    export type Interface = ISettingsCascade;
    export type Input = MenuSettingsCascadeInput;
}
