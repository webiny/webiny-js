import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface MenuGroupDuplicateStatus {
    duplicating: boolean;
    /** The group's duplicate task is pending or running. */
    running: boolean;
    /** Menus the new group holds. */
    created: number;
    /** Menus the duplicated group holds. */
    total: number;
}

type IGetMenuGroupDuplicateStatusError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuNotFoundError
    | NavigationMenuPersistenceError;

export interface IGetMenuGroupDuplicateStatusUseCase {
    execute(
        groupId: string
    ): Promise<Result<MenuGroupDuplicateStatus, IGetMenuGroupDuplicateStatusError>>;
}

export const GetMenuGroupDuplicateStatusUseCase =
    createAbstraction<IGetMenuGroupDuplicateStatusUseCase>(
        "NavigationMenus/GetMenuGroupDuplicateStatusUseCase"
    );

export namespace GetMenuGroupDuplicateStatusUseCase {
    export type Interface = IGetMenuGroupDuplicateStatusUseCase;
    export type Output = MenuGroupDuplicateStatus;
    export type Error = IGetMenuGroupDuplicateStatusError;
}
