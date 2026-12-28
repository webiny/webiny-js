import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";

export interface IGetMenuBuildStatusErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = IGetMenuBuildStatusErrors[keyof IGetMenuBuildStatusErrors];

export interface IGetMenuBuildStatusUseCase {
    execute(menuId: string): Promise<Result<MenuBuildStatus, UseCaseError>>;
}

export const GetMenuBuildStatusUseCase = createAbstraction<IGetMenuBuildStatusUseCase>(
    "NavigationMenus/GetMenuBuildStatusUseCase"
);

export namespace GetMenuBuildStatusUseCase {
    export type Interface = IGetMenuBuildStatusUseCase;
    export type Params = string;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuBuildStatus, UseCaseError>>;
}
