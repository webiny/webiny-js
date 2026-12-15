import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuSyncState } from "~/api/domain/NavigationMenuSyncState.js";
import type { NavigationMenuSyncStatePatch } from "~/api/domain/NavigationMenuSyncState.js";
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
    /** Re-reads the stored state, applies the patch and writes it; creates it when missing. */
    update(
        menuId: string,
        patch: NavigationMenuSyncStatePatch
    ): Promise<Result<NavigationMenuSyncState, NavigationMenuPersistenceError>>;
    /** `update` for many menus with one batched read; the first failed write is returned. */
    updateMany(
        menuIds: string[],
        patch: NavigationMenuSyncStatePatch
    ): Promise<Result<void, NavigationMenuPersistenceError>>;
    deleteMany(menuIds: string[]): Promise<Result<void, NavigationMenuPersistenceError>>;
}

export const SyncStateRepository = createAbstraction<ISyncStateRepository>(
    "NavigationMenus/SyncStateRepository"
);

export namespace SyncStateRepository {
    export type Interface = ISyncStateRepository;
}
