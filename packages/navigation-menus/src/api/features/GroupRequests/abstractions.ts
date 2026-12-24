import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuGroupRequest } from "~/api/domain/NavigationMenuGroupRequest.js";
import type { NavigationMenuGroupRequestPatch } from "~/api/domain/NavigationMenuGroupRequest.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface IGroupRequestRepository {
    get(
        groupKey: string
    ): Promise<Result<NavigationMenuGroupRequest | null, NavigationMenuPersistenceError>>;
    update(
        groupKey: string,
        patch: NavigationMenuGroupRequestPatch
    ): Promise<Result<NavigationMenuGroupRequest, NavigationMenuPersistenceError>>;
}

export const GroupRequestRepository = createAbstraction<IGroupRequestRepository>(
    "NavigationMenus/GroupRequestRepository"
);

export namespace GroupRequestRepository {
    export type Interface = IGroupRequestRepository;
}
