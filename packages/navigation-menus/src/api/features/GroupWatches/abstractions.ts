import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

// "released": another task owns the group; nothing more was written.
export type GroupWatchesOutcome = "done" | "released";

export interface GroupWatchesInput {
    groupKey: string;
    ownerToken: string;
    watchIds: string[];
}

export interface GroupWatchesSettleInput extends GroupWatchesInput {
    remove: boolean;
}

export interface IGroupWatches {
    add(
        input: GroupWatchesInput
    ): Promise<Result<GroupWatchesOutcome, NavigationMenuPersistenceError>>;
    // Every id of `watchIds` must have gone through `add`, or it stays on its record forever.
    settle(
        input: GroupWatchesSettleInput
    ): Promise<Result<GroupWatchesOutcome, NavigationMenuPersistenceError>>;
}

export const GroupWatches = createAbstraction<IGroupWatches>("NavigationMenus/GroupWatches");

export namespace GroupWatches {
    export type Interface = IGroupWatches;
    export type Input = GroupWatchesInput;
    export type SettleInput = GroupWatchesSettleInput;
    export type Outcome = GroupWatchesOutcome;
}
