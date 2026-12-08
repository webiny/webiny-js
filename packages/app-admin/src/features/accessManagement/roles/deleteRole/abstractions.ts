import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CannotDeletePluginRolesError } from "~/domain/role/errors.js";
import type { CannotDeleteSystemRolesError } from "~/domain/role/errors.js";
import type { RoleNotAuthorizedError } from "~/domain/role/errors.js";
import type { RoleNotFoundError } from "~/domain/role/errors.js";
import type { RoleStorageError } from "~/domain/role/errors.js";

// Use Case

export interface IDeleteRoleErrors {
    notFound: RoleNotFoundError;
    notAuthorized: RoleNotAuthorizedError;
    cannotDeletePlugin: CannotDeletePluginRolesError;
    cannotDeleteSystem: CannotDeleteSystemRolesError;
    storage: RoleStorageError;
    domain: DomainError;
}

type UseCaseError = IDeleteRoleErrors[keyof IDeleteRoleErrors];

export interface IDeleteRoleUseCase {
    execute(id: string): Promise<Result<void, UseCaseError>>;
}

export const DeleteRoleUseCase = createAbstraction<IDeleteRoleUseCase>(
    "AccessManagement/DeleteRoleUseCase"
);

export namespace DeleteRoleUseCase {
    export type Interface = IDeleteRoleUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}

// Repository

export interface IDeleteRoleRepositoryErrors {
    notFound: RoleNotFoundError;
    notAuthorized: RoleNotAuthorizedError;
    cannotDeletePlugin: CannotDeletePluginRolesError;
    cannotDeleteSystem: CannotDeleteSystemRolesError;
    storage: RoleStorageError;
    domain: DomainError;
}

type RepositoryError = IDeleteRoleRepositoryErrors[keyof IDeleteRoleRepositoryErrors];

export interface IDeleteRoleRepository {
    execute(id: string): Promise<Result<void, RepositoryError>>;
}

export const DeleteRoleRepository = createAbstraction<IDeleteRoleRepository>(
    "AccessManagement/DeleteRoleRepository"
);

export namespace DeleteRoleRepository {
    export type Interface = IDeleteRoleRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

// Gateway

export interface IDeleteRoleGateway {
    execute(id: string): Promise<void>;
}

export const DeleteRoleGateway = createAbstraction<IDeleteRoleGateway>(
    "AccessManagement/DeleteRoleGateway"
);

export namespace DeleteRoleGateway {
    export type Interface = IDeleteRoleGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}
