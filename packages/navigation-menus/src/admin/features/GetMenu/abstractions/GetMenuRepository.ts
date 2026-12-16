import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";

export interface IGetMenuRepositoryErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError = IGetMenuRepositoryErrors[keyof IGetMenuRepositoryErrors];

export interface IGetMenuRepository {
    execute(menuId: string, revision: string): Promise<Result<MenuDetails, RepositoryError>>;
}

export const GetMenuRepository = createAbstraction<IGetMenuRepository>(
    "NavigationMenus/GetMenuRepository"
);

export namespace GetMenuRepository {
    export type Interface = IGetMenuRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuDetails, RepositoryError>>;
}
