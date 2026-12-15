import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";

export interface IStopMenuBuildRepositoryErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError = IStopMenuBuildRepositoryErrors[keyof IStopMenuBuildRepositoryErrors];

export interface IStopMenuBuildRepository {
    execute(menuId: string): Promise<Result<boolean, RepositoryError>>;
}

export const StopMenuBuildRepository = createAbstraction<IStopMenuBuildRepository>(
    "NavigationMenus/StopMenuBuildRepository"
);

export namespace StopMenuBuildRepository {
    export type Interface = IStopMenuBuildRepository;
    export type Params = string;
    export type Error = RepositoryError;
    export type Return = Promise<Result<boolean, RepositoryError>>;
}
