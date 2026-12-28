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
    records: NavigationMenuSettingsRecord[];
    published: NavigationMenu[];
    states: NavigationMenuSyncState[];
    builds: NavigationMenuBuild[];
    request: NavigationMenuGroupRequest | null;
    owner: NavigationMenuGroupOwner;
    isCloseToTimeout(): boolean;
}

export interface SyncGroupCopiesOutput {
    status: "finished" | "continue" | "released";
    published: NavigationMenu[];
    publishedMenuIds: string[];
    latest: NavigationMenu[];
}

export interface ISyncGroupCopies {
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
