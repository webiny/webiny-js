import { createAbstraction } from "@webiny/feature/api";
import type { INavigationSettingsField } from "~/api/contracts/index.js";

export interface ISettingsFieldRegistry {
    /** Exact field key first, then "*" patterns in registration order. */
    find(key: string): INavigationSettingsField | undefined;
    list(): INavigationSettingsField[];
}

export const SettingsFieldRegistry = createAbstraction<ISettingsFieldRegistry>(
    "NavigationMenus/SettingsFieldRegistry"
);

export namespace SettingsFieldRegistry {
    export type Interface = ISettingsFieldRegistry;
}
