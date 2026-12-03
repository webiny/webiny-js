import { createAbstraction } from "@webiny/feature/api";
import type { NavigationMenu } from "../../domain/NavigationMenu.js";
import type { NavigationBuildFingerprint } from "../../domain/resolvedMenu.js";

export interface FingerprintChange {
    part: "nodeTypes" | "nodeFields" | "settings" | "contributions";
    names: string[];
}

export interface IBuildFingerprint {
    compute(menu: NavigationMenu): Promise<NavigationBuildFingerprint>;
    diff(
        stored: NavigationBuildFingerprint,
        current: NavigationBuildFingerprint
    ): FingerprintChange[];
}

export const BuildFingerprint = createAbstraction<IBuildFingerprint>(
    "NavigationMenus/BuildFingerprint"
);

export namespace BuildFingerprint {
    export type Interface = IBuildFingerprint;
    export type Change = FingerprintChange;
}
