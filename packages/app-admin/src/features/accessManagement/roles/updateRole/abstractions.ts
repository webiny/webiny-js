import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { Identity } from "~/domain/Identity.js";
import type { CannotUpdatePluginRolesError } from "~/domain/role/errors.js";
import type { CannotUpdateSystemRolesError } from "~/domain/role/errors.js";
import type { RoleNotAuthorizedError } from "~/domain/role/errors.js";
import type { RoleNotFoundError } from "~/domain/role/errors.js";
import type { RoleStorageError } from "~/domain/role/errors.js";
import type { RoleValidationError } from "~/domain/role/errors.js";
import type { Role } from "../../types.js";

export interface IUpdateRoleData {
    name: string;
    description?: string;
    permissions: Identity.Permission[];
}

// Use Case

export interface IUpdateRoleErrors {
    notFound: RoleNotFoundError;
    validation: RoleValidationError;
    notAuthorized: RoleNotAuthorizedError;
    cannotUpdatePlugin: CannotUpdatePluginRolesError;
    cannotUpdateSystem: CannotUpdateSystemRolesError;
    storage: RoleStorageError;
    domain: DomainError;
}

type UseCaseError = IUpdateRoleErrors[keyof IUpdateRoleErrors];

export interface IUpdateRoleUseCase {
    execute(id: string, data: IUpdateRoleData): Promise<Result<Role, UseCaseError>>;
}

export const UpdateRoleUseCase = createAbstraction<IUpdateRoleUseCase>(
    "AccessManagement/UpdateRoleUseCase"
);

export namespace UpdateRoleUseCase {
    export type Interface = IUpdateRoleUseCase;
    export type Params = IUpdateRoleData;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Role, UseCaseError>>;
}

// Repository

export interface IUpdateRoleRepositoryErrors {
    notFound: RoleNotFoundError;
    validation: RoleValidationError;
    notAuthorized: RoleNotAuthorizedError;
    cannotUpdatePlugin: CannotUpdatePluginRolesError;
    cannotUpdateSystem: CannotUpdateSystemRolesError;
    storage: RoleStorageError;
    domain: DomainError;
}

type RepositoryError = IUpdateRoleRepositoryErrors[keyof IUpdateRoleRepositoryErrors];

export interface IUpdateRoleRepository {
    execute(id: string, data: IUpdateRoleData): Promise<Result<Role, RepositoryError>>;
}

export const UpdateRoleRepository = createAbstraction<IUpdateRoleRepository>(
    "AccessManagement/UpdateRoleRepository"
);

export namespace UpdateRoleRepository {
    export type Interface = IUpdateRoleRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<Role, RepositoryError>>;
}

// Gateway

export interface IUpdateRoleGateway {
    execute(id: string, data: IUpdateRoleData): Promise<Role>;
}

export const UpdateRoleGateway = createAbstraction<IUpdateRoleGateway>(
    "AccessManagement/UpdateRoleGateway"
);

export namespace UpdateRoleGateway {
    export type Interface = IUpdateRoleGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<Role>;
}
