import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";

export interface IGetMenuCopiesRepositoryErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError = IGetMenuCopiesRepositoryErrors[keyof IGetMenuCopiesRepositoryErrors];

export interface IGetMenuCopiesRepository {
    execute(menuId: string): Promise<Result<MenuCopiesData, RepositoryError>>;
}

export const GetMenuCopiesRepository = createAbstraction<IGetMenuCopiesRepository>(
    "NavigationMenus/GetMenuCopiesRepository"
);

export namespace GetMenuCopiesRepository {
    export type Interface = IGetMenuCopiesRepository;
    export type Params = string;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuCopiesData, RepositoryError>>;
}
