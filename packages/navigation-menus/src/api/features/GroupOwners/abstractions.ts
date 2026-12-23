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
    // With `expectedOwnerToken`, `null` means the stored token differs and nothing was written.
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
