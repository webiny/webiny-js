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

export interface IEnableTenantErrors {
    notFound: TenantNotFoundError;
    notAuthorized: TenantNotAuthorizedError;
    notChild: TenantNotChildError;
    persistence: TenantPersistenceError;
    modelNotFound: TenantModelNotFoundError;
    domain: DomainError;
}

type UseCaseError = IEnableTenantErrors[keyof IEnableTenantErrors];

export interface IEnableTenantUseCase {
    execute(tenantId: string): Promise<Result<void, UseCaseError>>;
}

export const EnableTenantUseCase = createAbstraction<IEnableTenantUseCase>("EnableTenantUseCase");

export namespace EnableTenantUseCase {
    export type Interface = IEnableTenantUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}

// Repository

export interface IEnableTenantRepositoryErrors {
    notFound: TenantNotFoundError;
    notAuthorized: TenantNotAuthorizedError;
    notChild: TenantNotChildError;
    persistence: TenantPersistenceError;
    modelNotFound: TenantModelNotFoundError;
    domain: DomainError;
}

type RepositoryError = IEnableTenantRepositoryErrors[keyof IEnableTenantRepositoryErrors];

export interface IEnableTenantRepository {
    execute(tenantId: string): Promise<Result<void, RepositoryError>>;
}

export const EnableTenantRepository =
    createAbstraction<IEnableTenantRepository>("EnableTenantRepository");

export namespace EnableTenantRepository {
    export type Interface = IEnableTenantRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

// Gateway

export interface IEnableTenantGateway {
    enableTenant(tenantId: string): Promise<void>;
}

export const EnableTenantGateway = createAbstraction<IEnableTenantGateway>("EnableTenantGateway");

export namespace EnableTenantGateway {
    export type Interface = IEnableTenantGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}
