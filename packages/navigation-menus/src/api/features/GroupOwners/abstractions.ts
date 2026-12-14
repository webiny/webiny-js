import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuGroupOwner } from "~/api/domain/NavigationMenuGroupOwner.js";
import type { NavigationMenuGroupOwnerPatch } from "~/api/domain/NavigationMenuGroupOwner.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface IGroupOwnerRepository {
    get(
        groupKey: string
    ): Promise<Result<NavigationMenuGroupOwner | null, NavigationMenuPersistenceError>>;
    getMany(
        groupKeys: string[]
    ): Promise<Result<NavigationMenuGroupOwner[], NavigationMenuPersistenceError>>;
    /**
     * Re-reads the stored record and applies the patch; creates the record when missing.
     * With `expectedOwnerToken` the patch is applied only when the stored token equals it:
     * `null` means the token did not match and nothing was written.
     */
    update(
        groupKey: string,
        patch: NavigationMenuGroupOwnerPatch,
        expectedOwnerToken?: string
    ): Promise<Result<NavigationMenuGroupOwner | null, NavigationMenuPersistenceError>>;
}

export const GroupOwnerRepository = createAbstraction<IGroupOwnerRepository>(
    "NavigationMenus/GroupOwnerRepository"
);

export namespace GroupOwnerRepository {
    export type Interface = IGroupOwnerRepository;
}
