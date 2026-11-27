import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NotAuthorizedError } from "@webiny/api-core/features/security/shared/errors.js";
import type { TenantStoragesDisabledError } from "~/api/domain/errors.js";

/** A storage a new tenant can be placed on. */
export interface TenantStorageDto {
    id: string;
    label: string;
    /** The storage's family, e.g. `postgres`. */
    type: string;
    isDefault: boolean;
}

/** The storage a tenant runs on, as its core record says. */
export interface TenantStorageOfTenantDto {
    tenantId: string;
    storageId: string;
    storageLabel: string;
}

export interface TenantStoragesDto {
    /** The storages the picker offers: the default first, then the declared ones, none retired. */
    storages: TenantStorageDto[];
    /** Every tenant's storage, root's included, read from core (not from the Tenant Manager entries). */
    tenants: TenantStorageOfTenantDto[];
}

type ListError = TenantStoragesDisabledError | NotAuthorizedError;

/**
 * The storages of the deploy, for root's Tenant Manager (`perTenantStorage`): what a new tenant can
 * be placed on, and where every tenant runs. Only root's: which databases the deploy has is the
 * operator's business, and only root's admin has the picker.
 */
export interface IListTenantStoragesUseCase {
    execute(): Promise<Result<TenantStoragesDto, ListError>>;
}

export const ListTenantStoragesUseCase = createAbstraction<IListTenantStoragesUseCase>(
    "TenantManager/ListTenantStoragesUseCase"
);

export namespace ListTenantStoragesUseCase {
    export type Interface = IListTenantStoragesUseCase;
    export type Error = ListError;
}
