import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { IListCache } from "~/features/listCache/index.js";
import type { RoleNotAuthorizedError } from "~/domain/role/errors.js";
import type { Role } from "../../types.js";

export const RolesListCache = createAbstraction<IListCache<Role>>(
    "AccessManagement/RolesListCache"
);

export namespace RolesListCache {
    export type Interface = IListCache<Role>;
}

export interface IListRolesGatewayResult {
    data: Role[];
}

// Use Case

export interface IListRolesErrors {
    notAuthorized: RoleNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListRolesErrors[keyof IListRolesErrors];

export interface IListRolesUseCase {
    execute(): Promise<Result<IListRolesGatewayResult, UseCaseError>>;
}

export const ListRolesUseCase = createAbstraction<IListRolesUseCase>(
    "AccessManagement/ListRolesUseCase"
);

export namespace ListRolesUseCase {
    export type Interface = IListRolesUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IListRolesGatewayResult, UseCaseError>>;
}

// Repository

export interface IListRolesRepositoryErrors {
    notAuthorized: RoleNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IListRolesRepositoryErrors[keyof IListRolesRepositoryErrors];

export interface IListRolesRepository {
    execute(): Promise<Result<IListRolesGatewayResult, RepositoryError>>;
}

export const ListRolesRepository = createAbstraction<IListRolesRepository>(
    "AccessManagement/ListRolesRepository"
);

export namespace ListRolesRepository {
    export type Interface = IListRolesRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<IListRolesGatewayResult, RepositoryError>>;
}

// Gateway

export interface IListRolesGateway {
    execute(): Promise<IListRolesGatewayResult>;
}

export const ListRolesGateway = createAbstraction<IListRolesGateway>(
    "AccessManagement/ListRolesGateway"
);

export namespace ListRolesGateway {
    export type Interface = IListRolesGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IListRolesGatewayResult>;
}
