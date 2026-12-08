import { createAbstraction } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import { NotAuthorizedError } from "@webiny/api-core/features/security/shared/errors.js";
import { TenantModelNotFoundError } from "../../domain/errors.js";
import { TenantNotChildError } from "../../domain/errors.js";
import { TenantNotFoundError } from "../../domain/errors.js";
import { TenantPersistenceError } from "../../domain/errors.js";

export interface IDisableTenantUseCase {
    execute(tenantId: string): Promise<Result<void, DisableTenantUseCase.Error>>;
}

export interface IDisableTenantUseCaseErrors {
    notAuthorized: NotAuthorizedError;
    notFound: TenantNotFoundError;
    notChild: TenantNotChildError;
    persistence: TenantPersistenceError;
    modelNotFound: TenantModelNotFoundError;
}

type UseCaseError = IDisableTenantUseCaseErrors[keyof IDisableTenantUseCaseErrors];

export const DisableTenantUseCase = createAbstraction<IDisableTenantUseCase>(
    "TenantManager/DisableTenantUseCase"
);

export namespace DisableTenantUseCase {
    export type Interface = IDisableTenantUseCase;
    export type Error = UseCaseError;
}
