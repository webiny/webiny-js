import { createAbstraction } from "@webiny/feature/api";
import type { FingerprintChange } from "~/api/domain/FingerprintChange.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationBuildFingerprint } from "~/api/domain/resolvedMenu.js";

export interface IBuildFingerprint {
    compute(menu: NavigationMenu): Promise<NavigationBuildFingerprint>;
    computeCurrent(menus: NavigationMenu[]): Promise<NavigationBuildFingerprint>;
    diffStored(
        stored: NavigationBuildFingerprint,
        current: NavigationBuildFingerprint,
        menu: NavigationMenu
    ): FingerprintChange[];
}

export const BuildFingerprint = createAbstraction<IBuildFingerprint>(
    "NavigationMenus/BuildFingerprint"
);

export namespace BuildFingerprint {
    export type Interface = IBuildFingerprint;
}
