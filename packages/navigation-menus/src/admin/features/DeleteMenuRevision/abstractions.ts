import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { NavigationMenuPublishedRevisionDeleteError } from "~/admin/domain/errors.js";

export interface IDeleteMenuRevisionGateway {
    execute(revisionId: string): Promise<boolean>;
}

export const DeleteMenuRevisionGateway = createAbstraction<IDeleteMenuRevisionGateway>(
    "NavigationMenus/DeleteMenuRevisionGateway"
);

export namespace DeleteMenuRevisionGateway {
    export type Interface = IDeleteMenuRevisionGateway;
    export type Params = string;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<boolean>;
}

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

export interface IDeleteMenuRevisionErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    publishedRevisionDelete: NavigationMenuPublishedRevisionDeleteError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = IDeleteMenuRevisionErrors[keyof IDeleteMenuRevisionErrors];

export interface IDeleteMenuRevisionUseCase {
    execute(revisionId: string): Promise<Result<boolean, UseCaseError>>;
}

export const DeleteMenuRevisionUseCase = createAbstraction<IDeleteMenuRevisionUseCase>(
    "NavigationMenus/DeleteMenuRevisionUseCase"
);

export namespace DeleteMenuRevisionUseCase {
    export type Interface = IDeleteMenuRevisionUseCase;
    export type Params = string;
    export type Error = UseCaseError;
    export type Return = Promise<Result<boolean, UseCaseError>>;
}
