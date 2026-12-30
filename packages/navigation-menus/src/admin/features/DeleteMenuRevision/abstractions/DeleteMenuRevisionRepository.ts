import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { NavigationMenuPublishedRevisionDeleteError } from "~/admin/domain/errors.js";

export interface IDeleteMenuRevisionRepositoryErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    publishedRevisionDelete: NavigationMenuPublishedRevisionDeleteError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError =
    IDeleteMenuRevisionRepositoryErrors[keyof IDeleteMenuRevisionRepositoryErrors];

export interface IDeleteMenuRevisionRepository {
    execute(revisionId: string): Promise<Result<boolean, RepositoryError>>;
}

export const DeleteMenuRevisionRepository = createAbstraction<IDeleteMenuRevisionRepository>(
    "NavigationMenus/DeleteMenuRevisionRepository"
);

export namespace DeleteMenuRevisionRepository {
    export type Interface = IDeleteMenuRevisionRepository;
    export type Params = string;
    export type Error = RepositoryError;
    export type Return = Promise<Result<boolean, RepositoryError>>;
}
