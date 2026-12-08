import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { TenantModelNotFoundError } from "~/admin/domain/errors.js";
import type { TenantNotAuthorizedError } from "~/admin/domain/errors.js";
import type { TenantNotChildError } from "~/admin/domain/errors.js";
import type { TenantNotFoundError } from "~/admin/domain/errors.js";
import type { TenantPersistenceError } from "~/admin/domain/errors.js";

// Use Case

export interface IDisableTenantErrors {
    notFound: TenantNotFoundError;
    notAuthorized: TenantNotAuthorizedError;
    notChild: TenantNotChildError;
    persistence: TenantPersistenceError;
    modelNotFound: TenantModelNotFoundError;
    domain: DomainError;
}

type UseCaseError = IDisableTenantErrors[keyof IDisableTenantErrors];

export interface IDisableTenantUseCase {
    execute(tenantId: string): Promise<Result<void, UseCaseError>>;
}

export const DisableTenantUseCase =
    createAbstraction<IDisableTenantUseCase>("DisableTenantUseCase");

export namespace DisableTenantUseCase {
    export type Interface = IDisableTenantUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}

// Repository

export interface IDisableTenantRepositoryErrors {
    notFound: TenantNotFoundError;
    notAuthorized: TenantNotAuthorizedError;
    notChild: TenantNotChildError;
    persistence: TenantPersistenceError;
    modelNotFound: TenantModelNotFoundError;
    domain: DomainError;
}

type RepositoryError = IDisableTenantRepositoryErrors[keyof IDisableTenantRepositoryErrors];

export interface IDisableTenantRepository {
    execute(tenantId: string): Promise<Result<void, RepositoryError>>;
}

export const DisableTenantRepository =
    createAbstraction<IDisableTenantRepository>("DisableTenantRepository");

export namespace DisableTenantRepository {
    export type Interface = IDisableTenantRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

// Gateway

export interface IDisableTenantGateway {
    disableTenant(tenantId: string): Promise<void>;
}

export const DisableTenantGateway =
    createAbstraction<IDisableTenantGateway>("DisableTenantGateway");

export namespace DisableTenantGateway {
    export type Interface = IDisableTenantGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}
