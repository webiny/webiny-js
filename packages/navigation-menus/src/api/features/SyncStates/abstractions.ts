import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuSyncState } from "~/api/domain/NavigationMenuSyncState.js";
import type { NavigationMenuSyncStatePatch } from "~/api/domain/NavigationMenuSyncState.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface ISyncStateRepository {
    getMany(
        menuIds: string[]
    ): Promise<Result<NavigationMenuSyncState[], NavigationMenuPersistenceError>>;
    update(
        menuId: string,
        patch: NavigationMenuSyncStatePatch
    ): Promise<Result<NavigationMenuSyncState, NavigationMenuPersistenceError>>;
    deleteMany(menuIds: string[]): Promise<Result<void, NavigationMenuPersistenceError>>;
}

export const SyncStateRepository = createAbstraction<ISyncStateRepository>(
    "NavigationMenus/SyncStateRepository"
);

export namespace SyncStateRepository {
    export type Interface = ISyncStateRepository;
}
