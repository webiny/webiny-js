import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    NavigationMenuNotAuthorizedError,
    NavigationMenuPersistenceError
} from "~/admin/domain/errors.js";
import type { NodeTypeInfo } from "~/admin/domain/NodeTypeInfo.js";

// Gateway

export interface IListNodeTypesGateway {
    execute(): Promise<NodeTypeInfo[]>;
}

export const ListNodeTypesGateway = createAbstraction<IListNodeTypesGateway>(
    "NavigationMenus/ListNodeTypesGateway"
);

export namespace ListNodeTypesGateway {
    export type Interface = IListNodeTypesGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<NodeTypeInfo[]>;
}

// Repository

export interface IListNodeTypesRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError = IListNodeTypesRepositoryErrors[keyof IListNodeTypesRepositoryErrors];

export interface IListNodeTypesRepository {
    execute(): Promise<Result<NodeTypeInfo[], RepositoryError>>;
}

export const ListNodeTypesRepository = createAbstraction<IListNodeTypesRepository>(
    "NavigationMenus/ListNodeTypesRepository"
);

export namespace ListNodeTypesRepository {
    export type Interface = IListNodeTypesRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<NodeTypeInfo[], RepositoryError>>;
}

// Use Case

export interface IListNodeTypesErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = IListNodeTypesErrors[keyof IListNodeTypesErrors];

export interface IListNodeTypesUseCase {
    execute(): Promise<Result<NodeTypeInfo[], UseCaseError>>;
}

export const ListNodeTypesUseCase = createAbstraction<IListNodeTypesUseCase>(
    "NavigationMenus/ListNodeTypesUseCase"
);

export namespace ListNodeTypesUseCase {
    export type Interface = IListNodeTypesUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<NodeTypeInfo[], UseCaseError>>;
}
