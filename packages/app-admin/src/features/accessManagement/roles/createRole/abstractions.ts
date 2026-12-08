import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { Identity } from "~/domain/Identity.js";
import type { RoleExistsError } from "~/domain/role/errors.js";
import type { RoleNotAuthorizedError } from "~/domain/role/errors.js";
import type { RoleStorageError } from "~/domain/role/errors.js";
import type { RoleValidationError } from "~/domain/role/errors.js";
import type { Role } from "../../types.js";

export interface ICreateRoleData {
    name: string;
    slug: string;
    description?: string;
    permissions: Identity.Permission[];
}

// Use Case

export interface ICreateRoleErrors {
    validation: RoleValidationError;
    exists: RoleExistsError;
    notAuthorized: RoleNotAuthorizedError;
    storage: RoleStorageError;
    domain: DomainError;
}

type UseCaseError = ICreateRoleErrors[keyof ICreateRoleErrors];

export interface ICreateRoleUseCase {
    execute(data: ICreateRoleData): Promise<Result<Role, UseCaseError>>;
}

export const CreateRoleUseCase = createAbstraction<ICreateRoleUseCase>(
    "AccessManagement/CreateRoleUseCase"
);

export namespace CreateRoleUseCase {
    export type Interface = ICreateRoleUseCase;
    export type Params = ICreateRoleData;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Role, UseCaseError>>;
}

// Repository

export interface ICreateRoleRepositoryErrors {
    validation: RoleValidationError;
    exists: RoleExistsError;
    notAuthorized: RoleNotAuthorizedError;
    storage: RoleStorageError;
    domain: DomainError;
}

type RepositoryError = ICreateRoleRepositoryErrors[keyof ICreateRoleRepositoryErrors];

export interface ICreateRoleRepository {
    execute(data: ICreateRoleData): Promise<Result<Role, RepositoryError>>;
}

export const CreateRoleRepository = createAbstraction<ICreateRoleRepository>(
    "AccessManagement/CreateRoleRepository"
);

export namespace CreateRoleRepository {
    export type Interface = ICreateRoleRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<Role, RepositoryError>>;
}

// Gateway

export interface ICreateRoleGateway {
    execute(data: ICreateRoleData): Promise<Role>;
}

export const CreateRoleGateway = createAbstraction<ICreateRoleGateway>(
    "AccessManagement/CreateRoleGateway"
);

export namespace CreateRoleGateway {
    export type Interface = ICreateRoleGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<Role>;
}
