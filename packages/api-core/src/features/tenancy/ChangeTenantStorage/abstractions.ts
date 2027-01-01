import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { TenantNotFoundError } from "~/features/requestContext/TenantNotFoundError.js";
import type { Tenant } from "~/types/tenancy.js";
import type { TenantStorageNotChangedError } from "./errors.js";

export interface IChangeTenantStorageInput {
    tenantId: string;
    /* The id of a declared storage. */
    storage: string;
}

export interface IChangeTenantStorageErrors {
    notFound: TenantNotFoundError;
    persistence: TenantStorageNotChangedError;
}

type ChangeTenantStorageError = IChangeTenantStorageErrors[keyof IChangeTenantStorageErrors];

export interface IChangeTenantStorageUseCase {
    execute(input: IChangeTenantStorageInput): Promise<Result<Tenant, ChangeTenantStorageError>>;
}

/*
 * Makes a tenant run on another storage, from the next request. It copies nothing and checks neither
 * the caller nor the storage: only for a caller that knows the tenant's data is there.
 * `UpdateTenantUseCase` always keeps the storage.
 */
export const ChangeTenantStorageUseCase = createAbstraction<IChangeTenantStorageUseCase>(
    "Tenancy/ChangeTenantStorageUseCase"
);

export namespace ChangeTenantStorageUseCase {
    export type Interface = IChangeTenantStorageUseCase;
    export type Input = IChangeTenantStorageInput;
    export type Error = ChangeTenantStorageError;
    export type Return = ReturnType<IChangeTenantStorageUseCase["execute"]>;
}

export interface IChangeTenantStorageRepository {
    change(input: IChangeTenantStorageInput): Promise<Result<Tenant, ChangeTenantStorageError>>;
}

export const ChangeTenantStorageRepository = createAbstraction<IChangeTenantStorageRepository>(
    "Tenancy/ChangeTenantStorageRepository"
);

export namespace ChangeTenantStorageRepository {
    export type Interface = IChangeTenantStorageRepository;
    export type Error = ChangeTenantStorageError;
    export type Return = ReturnType<IChangeTenantStorageRepository["change"]>;
}
