import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { MenuBuildStatus } from "~/api/domain/MenuBuildStatus.js";
import type { GetMenuUseCase } from "~/api/features/GetMenu/abstractions/index.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface GetMenuBuildStatusInput {
    menuId: string;
}

type IGetMenuBuildStatusError = GetMenuUseCase.Error | NavigationMenuPersistenceError;

export interface IGetMenuBuildStatusUseCase {
    execute(
        input: GetMenuBuildStatusInput
    ): Promise<Result<MenuBuildStatus, IGetMenuBuildStatusError>>;
}

export const GetMenuBuildStatusUseCase = createAbstraction<IGetMenuBuildStatusUseCase>(
    "NavigationMenus/GetMenuBuildStatusUseCase"
);

export namespace GetMenuBuildStatusUseCase {
    export type Interface = IGetMenuBuildStatusUseCase;
    export type Input = GetMenuBuildStatusInput;
    export type Output = MenuBuildStatus;
    export type Error = IGetMenuBuildStatusError;
}
