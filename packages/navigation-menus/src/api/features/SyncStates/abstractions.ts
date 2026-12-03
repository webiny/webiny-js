import { createAbstraction, type Result } from "@webiny/feature/api";
import type { NavigationMenuSyncState } from "~/api/domain/NavigationMenuSyncState.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface ISyncStateRepository {
    /** One batched get by ids; menus without a state are skipped. */
    getMany(
        menuIds: string[]
    ): Promise<Result<NavigationMenuSyncState[], NavigationMenuPersistenceError>>;
    /** States whose `systemWatchIds` contain one of the given ids exactly. */
    listByWatchIds(
        watchIds: string[]
    ): Promise<Result<NavigationMenuSyncState[], NavigationMenuPersistenceError>>;
    /** Creates or replaces. */
    save(state: NavigationMenuSyncState): Promise<Result<void, NavigationMenuPersistenceError>>;
    deleteMany(menuIds: string[]): Promise<Result<void, NavigationMenuPersistenceError>>;
}

export const SyncStateRepository = createAbstraction<ISyncStateRepository>(
    "NavigationMenus/SyncStateRepository"
);

export namespace SyncStateRepository {
    export type Interface = ISyncStateRepository;
}
