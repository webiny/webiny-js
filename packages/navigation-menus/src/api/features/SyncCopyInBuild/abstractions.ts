import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuGroupOwner } from "~/api/domain/NavigationMenuGroupOwner.js";
import type { NavigationMenuSettingsRecord } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuSyncState } from "~/api/domain/NavigationMenuSyncState.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

// Through `MenuTree.toSourceTree`.
export interface CopySyncSource {
    menuId: string;
    tree: NavigationMenuNode[];
    hash: string;
}

export interface CopySyncPlan {
    source: CopySyncSource;
    previousSourceTree?: NavigationMenuNode[];
    forcedAt?: string;
}

export interface CopyRemapPlan {
    source: CopySyncSource;
    deadNodeIds: string[];
}

export interface SyncCopyInBuildInput {
    groupKey: string;
    ownerToken: string;
    record: NavigationMenuSettingsRecord;
    latest: NavigationMenu;
    published: NavigationMenu | null;
    state: NavigationMenuSyncState | null;
    owner: NavigationMenuGroupOwner;
    plan: CopySyncPlan | null;
    // The step already wrote in this call: from here on the turn never fails.
    remap: CopyRemapPlan | null;
    wroteBefore: boolean;
}

export interface SyncCopyInBuildOutput {
    /*
     * changed: an editor saved after the step's read, the copy is left unhandled. continue: a
     * storage failure after a write, the step stops for this iteration.
     */
    status: "done" | "changed" | "released" | "continue";
    owner: NavigationMenuGroupOwner;
    state: NavigationMenuSyncState | null;
    latest: NavigationMenu;
    published: NavigationMenu | null;
    wrote: boolean;
}

export interface ISyncCopyInBuild {
    execute(
        input: SyncCopyInBuildInput
    ): Promise<Result<SyncCopyInBuildOutput, NavigationMenuPersistenceError>>;
}

export const SyncCopyInBuild = createAbstraction<ISyncCopyInBuild>(
    "NavigationMenus/SyncCopyInBuild"
);

export namespace SyncCopyInBuild {
    export type Interface = ISyncCopyInBuild;
    export type Input = SyncCopyInBuildInput;
    export type Output = SyncCopyInBuildOutput;
    export type Plan = CopySyncPlan;
    export type Remap = CopyRemapPlan;
    export type Source = CopySyncSource;
}
