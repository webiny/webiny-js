import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { RoleNotAuthorizedError } from "~/domain/role/errors.js";
import type { RoleNotFoundError } from "~/domain/role/errors.js";
import type { Role } from "../../types.js";

// Use Case

export interface IGetRoleErrors {
    notFound: RoleNotFoundError;
    notAuthorized: RoleNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetRoleErrors[keyof IGetRoleErrors];

export interface IGetRoleUseCase {
    execute(id: string): Promise<Result<Role, UseCaseError>>;
}

export const GetRoleUseCase = createAbstraction<IGetRoleUseCase>("AccessManagement/GetRoleUseCase");

export namespace GetRoleUseCase {
    export type Interface = IGetRoleUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Role, UseCaseError>>;
}

// Repository

export interface IGetRoleRepositoryErrors {
    notFound: RoleNotFoundError;
    notAuthorized: RoleNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IGetRoleRepositoryErrors[keyof IGetRoleRepositoryErrors];

export interface IGetRoleRepository {
    execute(id: string): Promise<Result<Role, RepositoryError>>;
}

export const GetRoleRepository = createAbstraction<IGetRoleRepository>(
    "AccessManagement/GetRoleRepository"
);

export namespace GetRoleRepository {
    export type Interface = IGetRoleRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<Role, RepositoryError>>;
}

// Gateway

export interface IGetRoleGateway {
    /** Resolves to `null` when the API returns no role and no error. */
    execute(id: string): Promise<Role | null>;
}

export const GetRoleGateway = createAbstraction<IGetRoleGateway>("AccessManagement/GetRoleGateway");

export namespace GetRoleGateway {
    export type Interface = IGetRoleGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<Role | null>;
}
