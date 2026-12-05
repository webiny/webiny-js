import { createAbstraction, type Result } from "@webiny/feature/api";
import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuGroupOwner } from "~/api/domain/NavigationMenuGroupOwner.js";
import type { NavigationMenuSettingsRecord } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuSyncState } from "~/api/domain/NavigationMenuSyncState.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

/** The copy's source as published, through `toSourceTree`. */
export interface CopySyncSource {
    menuId: string;
    tree: NavigationMenuNode[];
    hash: string;
}

/** A sync of the copy in this turn. */
export interface CopySyncPlan {
    source: CopySyncSource;
    /** The source tree the copy last synced from, when a revision still has it (Decision 3). */
    previousSourceTree?: NavigationMenuNode[];
    /** The `syncRequestedAt` value of a pending forced sync. */
    forcedAt?: string;
}

/** A re-map of the copy's missing and dead targets in this turn (spec 5.5). */
export interface CopyRemapPlan {
    source: CopySyncSource;
    /** Copy node ids with a `notLive` issue in the copy's build. */
    deadNodeIds: string[];
}

export interface SyncCopyInBuildInput {
    groupKey: string;
    ownerToken: string;
    record: NavigationMenuSettingsRecord;
    latest: NavigationMenu;
    published: NavigationMenu | null;
    state: NavigationMenuSyncState | null;
    /** The latest owner record the step has seen. */
    owner: NavigationMenuGroupOwner;
    /** Null: the copy does not sync in this turn. */
    plan: CopySyncPlan | null;
    /** Null: the copy is not re-mapped in this turn. */
    remap: CopyRemapPlan | null;
    /** The step already wrote in this call: from here on the turn never fails. */
    wroteBefore: boolean;
    /** The copy has a build: its sync state watches the built tree's ids. */
    hasBuild: boolean;
}

export interface SyncCopyInBuildOutput {
    /**
     * done: go on with the next copy; changed: an editor saved after the step's read (the copy
     * is left unhandled); released: the owner record is not ours; continue: a storage failure
     * after a write, the step stops for this iteration.
     */
    status: "done" | "changed" | "released" | "continue";
    owner: NavigationMenuGroupOwner;
    state: NavigationMenuSyncState | null;
    /** The copy's latest revision after the turn. */
    latest: NavigationMenu;
    /** Set when the turn published the copy. */
    published: NavigationMenu | null;
    /** A system write or publish happened in this turn. */
    wrote: boolean;
}

export interface ISyncCopyInBuild {
    /** One copy's turn in the build's sync step: state, sync, re-map, adopt, publish (spec 5.9). */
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
