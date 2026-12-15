import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuGroup } from "~/api/domain/NavigationMenuGroup.js";
import type { MenuBuildStatus } from "~/api/features/GetMenuBuildStatus/abstractions.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface GetMenuBuildStatusBySystemInput {
    menu: NavigationMenu;
    group: NavigationMenuGroup;
}

type IGetMenuBuildStatusBySystemError = NavigationMenuPersistenceError;

export interface IGetMenuBuildStatusBySystemUseCase {
    /** Internal: no permission check. The caller has already read the menu and its group. */
    execute(
        input: GetMenuBuildStatusBySystemInput
    ): Promise<Result<MenuBuildStatus, IGetMenuBuildStatusBySystemError>>;
}

export const GetMenuBuildStatusBySystemUseCase =
    createAbstraction<IGetMenuBuildStatusBySystemUseCase>(
        "NavigationMenus/GetMenuBuildStatusBySystemUseCase"
    );

export namespace GetMenuBuildStatusBySystemUseCase {
    export type Interface = IGetMenuBuildStatusBySystemUseCase;
    export type Input = GetMenuBuildStatusBySystemInput;
    export type Output = MenuBuildStatus;
    export type Error = IGetMenuBuildStatusBySystemError;
}
