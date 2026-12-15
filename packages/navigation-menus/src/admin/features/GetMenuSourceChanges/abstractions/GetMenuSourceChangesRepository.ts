import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotACopyError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { MenuSourceChange } from "~/admin/domain/MenuSourceChange.js";

export interface IGetMenuSourceChangesRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    notFound: NavigationMenuNotFoundError;
    notACopy: NavigationMenuNotACopyError;
    domain: DomainError;
}

type RepositoryError =
    IGetMenuSourceChangesRepositoryErrors[keyof IGetMenuSourceChangesRepositoryErrors];

export interface IGetMenuSourceChangesRepository {
    execute(menuId: string): Promise<Result<MenuSourceChange[], RepositoryError>>;
}

export const GetMenuSourceChangesRepository = createAbstraction<IGetMenuSourceChangesRepository>(
    "NavigationMenus/GetMenuSourceChangesRepository"
);

export namespace GetMenuSourceChangesRepository {
    export type Interface = IGetMenuSourceChangesRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuSourceChange[], RepositoryError>>;
}
