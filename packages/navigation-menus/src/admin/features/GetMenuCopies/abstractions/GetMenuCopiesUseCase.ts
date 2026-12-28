import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";

export interface IGetMenuCopiesErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = IGetMenuCopiesErrors[keyof IGetMenuCopiesErrors];

export interface IGetMenuCopiesUseCase {
    execute(menuId: string): Promise<Result<MenuCopiesData, UseCaseError>>;
}

export const GetMenuCopiesUseCase = createAbstraction<IGetMenuCopiesUseCase>(
    "NavigationMenus/GetMenuCopiesUseCase"
);

export namespace GetMenuCopiesUseCase {
    export type Interface = IGetMenuCopiesUseCase;
    export type Params = string;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuCopiesData, UseCaseError>>;
}
