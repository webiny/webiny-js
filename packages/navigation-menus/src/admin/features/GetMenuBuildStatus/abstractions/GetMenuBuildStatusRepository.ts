import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";

export interface IGetMenuBuildStatusRepositoryErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError =
    IGetMenuBuildStatusRepositoryErrors[keyof IGetMenuBuildStatusRepositoryErrors];

export interface IGetMenuBuildStatusRepository {
    execute(menuId: string): Promise<Result<MenuBuildStatus, RepositoryError>>;
}

export const GetMenuBuildStatusRepository = createAbstraction<IGetMenuBuildStatusRepository>(
    "NavigationMenus/GetMenuBuildStatusRepository"
);

export namespace GetMenuBuildStatusRepository {
    export type Interface = IGetMenuBuildStatusRepository;
    export type Params = string;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuBuildStatus, RepositoryError>>;
}
