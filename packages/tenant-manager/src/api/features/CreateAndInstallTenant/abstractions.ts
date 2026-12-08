import { createAbstraction } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import { NotAuthorizedError } from "@webiny/api-core/features/security/shared/errors.js";
import type { Tenant } from "~/shared/Tenant.js";
import type { TenantCreationError } from "../../domain/errors.js";
import type { TenantInstallationError } from "../../domain/errors.js";
import type { TenantUpdateError } from "../../domain/errors.js";
import type { TenantNotFoundError } from "../../domain/errors.js";
import type { TenantNotChildError } from "../../domain/errors.js";
import type { TenantPersistenceError } from "../../domain/errors.js";
import type { TenantModelNotFoundError } from "../../domain/errors.js";
import type { TenantStorageNotAvailableError } from "../../domain/errors.js";

/**
 * CreateAndInstallTenant Use Case
 */
export interface ICreateAndInstallTenantUseCase {
    execute(tenantId: string): Promise<Result<Tenant, UseCaseError>>;
}

export interface ICreateAndInstallTenantUseCaseErrors {
    tenantCreation: TenantCreationError;
    tenantInstallation: TenantInstallationError;
    notFound: TenantNotFoundError;
    notChild: TenantNotChildError;
    notAuthorized: NotAuthorizedError;
    persistence: TenantPersistenceError;
    tenantUpdate: TenantUpdateError;
    modelNotFoundError: TenantModelNotFoundError;
    storageNotAvailable: TenantStorageNotAvailableError;
}

type UseCaseError =
    ICreateAndInstallTenantUseCaseErrors[keyof ICreateAndInstallTenantUseCaseErrors];

export const CreateAndInstallTenantUseCase = createAbstraction<ICreateAndInstallTenantUseCase>(
    "TenantManager/CreateAndInstallTenantUseCase"
);

export namespace CreateAndInstallTenantUseCase {
    export type Interface = ICreateAndInstallTenantUseCase;
    export type Error = UseCaseError;
}
