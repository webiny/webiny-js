import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface IWatchRecordRepository {
    /** Unique group keys that watch any of the ids. One batched get by ids. */
    listGroupKeys(watchIds: string[]): Promise<Result<string[], NavigationMenuPersistenceError>>;
    /** The given watch ids whose record names the group. One batched get by ids. */
    listNaming(
        groupKey: string,
        watchIds: string[]
    ): Promise<Result<string[], NavigationMenuPersistenceError>>;
    /** Empty for a group without a record. */
    getWatchedIds(groupKey: string): Promise<Result<string[], NavigationMenuPersistenceError>>;
    saveWatchedIds(
        groupKey: string,
        watchIds: string[]
    ): Promise<Result<void, NavigationMenuPersistenceError>>;
    /** Reads each record right before writing it; creates missing records. */
    addGroup(
        groupKey: string,
        watchIds: string[]
    ): Promise<Result<void, NavigationMenuPersistenceError>>;
    /** Reads each record right before writing it; keeps a record left empty. */
    removeGroup(
        groupKey: string,
        watchIds: string[]
    ): Promise<Result<void, NavigationMenuPersistenceError>>;
}

export const WatchRecordRepository = createAbstraction<IWatchRecordRepository>(
    "NavigationMenus/WatchRecordRepository"
);

export namespace WatchRecordRepository {
    export type Interface = IWatchRecordRepository;
}
