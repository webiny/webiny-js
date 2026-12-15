import { createAbstraction } from "@webiny/feature/api";
import type { NavigationSettingsField } from "~/api/contracts/index.js";

export interface ISettingsFieldRegistry {
    /** Exact field key first, then "*" patterns in registration order. */
    find(key: string): NavigationSettingsField.Interface | undefined;
    list(): NavigationSettingsField.Interface[];
}

export const SettingsFieldRegistry = createAbstraction<ISettingsFieldRegistry>(
    "NavigationMenus/SettingsFieldRegistry"
);

export namespace SettingsFieldRegistry {
    export type Interface = ISettingsFieldRegistry;
}
