import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationMenuHasCopiesError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";

export interface IDeleteMenuGateway {
    execute(menuId: string): Promise<void>;
}

export const DeleteMenuGateway = createAbstraction<IDeleteMenuGateway>(
    "NavigationMenus/DeleteMenuGateway"
);

export namespace DeleteMenuGateway {
    export type Interface = IDeleteMenuGateway;
    export type Params = string;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}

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

export interface IDeleteMenuErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    hasCopies: NavigationMenuHasCopiesError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = IDeleteMenuErrors[keyof IDeleteMenuErrors];

export interface IDeleteMenuUseCase {
    execute(menuId: string): Promise<Result<void, UseCaseError>>;
}

export const DeleteMenuUseCase = createAbstraction<IDeleteMenuUseCase>(
    "NavigationMenus/DeleteMenuUseCase"
);

export namespace DeleteMenuUseCase {
    export type Interface = IDeleteMenuUseCase;
    export type Params = string;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
