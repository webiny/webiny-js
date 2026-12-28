import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface IWatchRecordRepository {
    listGroupKeys(watchIds: string[]): Promise<Result<string[], NavigationMenuPersistenceError>>;
    listNaming(
        groupKey: string,
        watchIds: string[]
    ): Promise<Result<string[], NavigationMenuPersistenceError>>;
    getWatchedIds(groupKey: string): Promise<Result<string[], NavigationMenuPersistenceError>>;
    saveWatchedIds(
        groupKey: string,
        watchIds: string[]
    ): Promise<Result<void, NavigationMenuPersistenceError>>;
    // Reads each record right before writing it.
    addGroup(
        groupKey: string,
        watchIds: string[]
    ): Promise<Result<void, NavigationMenuPersistenceError>>;
    // Reads each record right before writing it; keeps a record left empty.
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
