import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuHasCopiesError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";

export interface IDeleteMenuRepositoryErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    hasCopies: NavigationMenuHasCopiesError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError = IDeleteMenuRepositoryErrors[keyof IDeleteMenuRepositoryErrors];

export interface IDeleteMenuRepository {
    execute(menuId: string): Promise<Result<void, RepositoryError>>;
}

export const DeleteMenuRepository = createAbstraction<IDeleteMenuRepository>(
    "NavigationMenus/DeleteMenuRepository"
);

export namespace DeleteMenuRepository {
    export type Interface = IDeleteMenuRepository;
    export type Params = string;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}
