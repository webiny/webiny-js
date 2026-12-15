import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";

export interface IGetMenuErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = IGetMenuErrors[keyof IGetMenuErrors];

export interface IGetMenuUseCase {
    execute(menuId: string, revision: string): Promise<Result<MenuDetails, UseCaseError>>;
}

export const GetMenuUseCase = createAbstraction<IGetMenuUseCase>("NavigationMenus/GetMenuUseCase");

export namespace GetMenuUseCase {
    export type Interface = IGetMenuUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuDetails, UseCaseError>>;
}
