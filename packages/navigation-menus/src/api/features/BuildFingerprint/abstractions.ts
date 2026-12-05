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
    /**
     * Hashes of every registered type, node field and settings hashes, and one `fingerprint`
     * call per type over the nodes of all menus.
     */
    computeCurrent(menus: NavigationMenu[]): Promise<NavigationBuildFingerprint>;
    /**
     * Node types: the stored keys plus the registered types `menu`'s tree uses, so a type
     * registered again after the build is a change. Contributions: the stored keys only.
     * A stored key missing from `current` is a change.
     */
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
    export type Change = FingerprintChange;
}
