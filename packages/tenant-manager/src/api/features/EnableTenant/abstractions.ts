import { createAbstraction } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import { NotAuthorizedError } from "@webiny/api-core/features/security/shared/errors.js";
import { TenantModelNotFoundError } from "../../domain/errors.js";
import { TenantNotChildError } from "../../domain/errors.js";
import { TenantNotFoundError } from "../../domain/errors.js";
import { TenantPersistenceError } from "../../domain/errors.js";

export interface IEnableTenantUseCase {
    execute(tenantId: string): Promise<Result<void, EnableTenantUseCase.Error>>;
}

export interface IEnableTenantUseCaseErrors {
    notAuthorized: NotAuthorizedError;
    notFound: TenantNotFoundError;
    notChild: TenantNotChildError;
    persistence: TenantPersistenceError;
    modelNotFound: TenantModelNotFoundError;
}

type UseCaseError = IEnableTenantUseCaseErrors[keyof IEnableTenantUseCaseErrors];

export const EnableTenantUseCase = createAbstraction<IEnableTenantUseCase>(
    "TenantManager/EnableTenantUseCase"
);

export namespace EnableTenantUseCase {
    export type Interface = IEnableTenantUseCase;
    export type Error = UseCaseError;
}
