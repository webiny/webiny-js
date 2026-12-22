import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

/** "released": another task owns the group; nothing more was written. */
export type GroupWatchesOutcome = "done" | "released";

export interface GroupWatchesInput {
    groupKey: string;
    ownerToken: string;
    watchIds: string[];
}

export interface GroupWatchesSettleInput extends GroupWatchesInput {
    /** Stop watching every id outside `watchIds`. */
    remove: boolean;
}

export interface IGroupWatches {
    /** Watches the ids on top of what the group watches already. */
    add(
        input: GroupWatchesInput
    ): Promise<Result<GroupWatchesOutcome, NavigationMenuPersistenceError>>;
    /** `watchIds` is the whole set, all of it added before. Repairs lost adds. */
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
