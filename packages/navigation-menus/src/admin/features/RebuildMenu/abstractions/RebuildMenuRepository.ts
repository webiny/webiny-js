import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";

export interface IRebuildMenuRepositoryErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError = IRebuildMenuRepositoryErrors[keyof IRebuildMenuRepositoryErrors];

export interface IRebuildMenuRepository {
    execute(menuId: string): Promise<Result<boolean, RepositoryError>>;
}

export const RebuildMenuRepository = createAbstraction<IRebuildMenuRepository>(
    "NavigationMenus/RebuildMenuRepository"
);

export namespace RebuildMenuRepository {
    export type Interface = IRebuildMenuRepository;
    export type Params = string;
    export type Error = RepositoryError;
    export type Return = Promise<Result<boolean, RepositoryError>>;
}
