import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { NavigationMenuStaleError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";

export interface RestoreMenuNodesInput {
    menuId: string;
    nodeIds: string[];
    token: MenuEditToken;
}

export interface IRestoreMenuNodesGateway {
    execute(input: RestoreMenuNodesInput): Promise<MenuWriteResult>;
}

export const RestoreMenuNodesGateway = createAbstraction<IRestoreMenuNodesGateway>(
    "NavigationMenus/RestoreMenuNodesGateway"
);

export namespace RestoreMenuNodesGateway {
    export type Interface = IRestoreMenuNodesGateway;
    export type Params = RestoreMenuNodesInput;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuWriteResult>;
}

export interface IRestoreMenuNodesRepositoryErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    stale: NavigationMenuStaleError;
    validation: NavigationMenuValidationError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError = IRestoreMenuNodesRepositoryErrors[keyof IRestoreMenuNodesRepositoryErrors];

export interface IRestoreMenuNodesRepository {
    execute(input: RestoreMenuNodesInput): Promise<Result<MenuWriteResult, RepositoryError>>;
}

export const RestoreMenuNodesRepository = createAbstraction<IRestoreMenuNodesRepository>(
    "NavigationMenus/RestoreMenuNodesRepository"
);

export namespace RestoreMenuNodesRepository {
    export type Interface = IRestoreMenuNodesRepository;
    export type Params = RestoreMenuNodesInput;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuWriteResult, RepositoryError>>;
}

export interface IRestoreMenuNodesErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    stale: NavigationMenuStaleError;
    validation: NavigationMenuValidationError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = IRestoreMenuNodesErrors[keyof IRestoreMenuNodesErrors];

export interface IRestoreMenuNodesUseCase {
    execute(input: RestoreMenuNodesInput): Promise<Result<MenuWriteResult, UseCaseError>>;
}

export const RestoreMenuNodesUseCase = createAbstraction<IRestoreMenuNodesUseCase>(
    "NavigationMenus/RestoreMenuNodesUseCase"
);

export namespace RestoreMenuNodesUseCase {
    export type Interface = IRestoreMenuNodesUseCase;
    export type Params = RestoreMenuNodesInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuWriteResult, UseCaseError>>;
}
