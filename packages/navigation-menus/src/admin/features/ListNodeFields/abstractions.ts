import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    NavigationMenuNotAuthorizedError,
    NavigationMenuPersistenceError
} from "~/admin/domain/errors.js";
import type { NodeFieldsData } from "~/admin/domain/NodeFieldDefinition.js";

// Gateway

export interface IListNodeFieldsGateway {
    execute(): Promise<NodeFieldsData>;
}

export const ListNodeFieldsGateway = createAbstraction<IListNodeFieldsGateway>(
    "NavigationMenus/ListNodeFieldsGateway"
);

export namespace ListNodeFieldsGateway {
    export type Interface = IListNodeFieldsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<NodeFieldsData>;
}

// Repository

export interface IListNodeFieldsRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError = IListNodeFieldsRepositoryErrors[keyof IListNodeFieldsRepositoryErrors];

export interface IListNodeFieldsRepository {
    execute(): Promise<Result<NodeFieldsData, RepositoryError>>;
}

export const ListNodeFieldsRepository = createAbstraction<IListNodeFieldsRepository>(
    "NavigationMenus/ListNodeFieldsRepository"
);

export namespace ListNodeFieldsRepository {
    export type Interface = IListNodeFieldsRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<NodeFieldsData, RepositoryError>>;
}

// Use Case

export interface IListNodeFieldsErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = IListNodeFieldsErrors[keyof IListNodeFieldsErrors];

export interface IListNodeFieldsUseCase {
    execute(): Promise<Result<NodeFieldsData, UseCaseError>>;
}

export const ListNodeFieldsUseCase = createAbstraction<IListNodeFieldsUseCase>(
    "NavigationMenus/ListNodeFieldsUseCase"
);

export namespace ListNodeFieldsUseCase {
    export type Interface = IListNodeFieldsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<NodeFieldsData, UseCaseError>>;
}
