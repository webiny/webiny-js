import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { TenantInstallationError } from "~/admin/domain/errors.js";
import type { TenantModelNotFoundError } from "~/admin/domain/errors.js";
import type { TenantNotAuthorizedError } from "~/admin/domain/errors.js";
import type { TenantNotFoundError } from "~/admin/domain/errors.js";
import type { TenantPersistenceError } from "~/admin/domain/errors.js";
import type { TenantStorageNotAvailableError } from "~/admin/domain/errors.js";

// Use Case

export interface IInstallTenantErrors {
    notFound: TenantNotFoundError;
    notAuthorized: TenantNotAuthorizedError;
    installation: TenantInstallationError;
    storageNotAvailable: TenantStorageNotAvailableError;
    persistence: TenantPersistenceError;
    modelNotFound: TenantModelNotFoundError;
    domain: DomainError;
}

type UseCaseError = IInstallTenantErrors[keyof IInstallTenantErrors];

export interface IInstallTenantUseCase {
    execute(tenantId: string): Promise<Result<void, UseCaseError>>;
}

export const InstallTenantUseCase =
    createAbstraction<IInstallTenantUseCase>("InstallTenantUseCase");

export namespace InstallTenantUseCase {
    export type Interface = IInstallTenantUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}

// Repository

export interface IInstallTenantRepositoryErrors {
    notFound: TenantNotFoundError;
    notAuthorized: TenantNotAuthorizedError;
    installation: TenantInstallationError;
    storageNotAvailable: TenantStorageNotAvailableError;
    persistence: TenantPersistenceError;
    modelNotFound: TenantModelNotFoundError;
    domain: DomainError;
}

type RepositoryError = IInstallTenantRepositoryErrors[keyof IInstallTenantRepositoryErrors];

export interface IInstallTenantRepository {
    execute(tenantId: string): Promise<Result<void, RepositoryError>>;
}

export const InstallTenantRepository =
    createAbstraction<IInstallTenantRepository>("InstallTenantRepository");

export namespace InstallTenantRepository {
    export type Interface = IInstallTenantRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

// Gateway

export interface IInstallTenantGateway {
    installTenant(tenantId: string): Promise<void>;
}

export const InstallTenantGateway =
    createAbstraction<IInstallTenantGateway>("InstallTenantGateway");

export namespace InstallTenantGateway {
    export type Interface = IInstallTenantGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}
