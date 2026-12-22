import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuBuild } from "~/api/domain/NavigationMenuBuild.js";
import type { NavigationMenuGroupOwner } from "~/api/domain/NavigationMenuGroupOwner.js";
import type { NavigationMenuGroupRequest } from "~/api/domain/NavigationMenuGroupRequest.js";
import type { NavigationMenuSettingsRecord } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuSyncState } from "~/api/domain/NavigationMenuSyncState.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface SyncGroupCopiesInput {
    groupKey: string;
    ownerToken: string;
    /** Menus of the pass, read by id. */
    records: NavigationMenuSettingsRecord[];
    published: NavigationMenu[];
    /** The sync states of the copies. */
    states: NavigationMenuSyncState[];
    /** The group's builds (node issues for re-map). */
    builds: NavigationMenuBuild[];
    request: NavigationMenuGroupRequest | null;
    owner: NavigationMenuGroupOwner;
    isCloseToTimeout(): boolean;
}

export interface SyncGroupCopiesOutput {
    status: "finished" | "continue" | "released";
    /** After system publishes. */
    published: NavigationMenu[];
    /** Published by the step in this call. */
    publishedMenuIds: string[];
    /** The copies' latest revisions, after the step's writes. */
    latest: NavigationMenu[];
}

export interface ISyncGroupCopies {
    /** Syncs the group's language copies from their sources, before the group is built. */
    execute(
        input: SyncGroupCopiesInput
    ): Promise<Result<SyncGroupCopiesOutput, NavigationMenuPersistenceError>>;
}

export const SyncGroupCopies = createAbstraction<ISyncGroupCopies>(
    "NavigationMenus/SyncGroupCopies"
);

export namespace SyncGroupCopies {
    export type Interface = ISyncGroupCopies;
    export type Input = SyncGroupCopiesInput;
    export type Output = SyncGroupCopiesOutput;
}
