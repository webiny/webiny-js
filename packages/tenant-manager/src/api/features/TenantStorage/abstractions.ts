import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NotAuthorizedError } from "@webiny/api-core/features/security/shared/errors.js";
import type { TenantStorageId } from "@webiny/api-core/exports/api/tenancy.js";
import type { TenantStorageLockedError, TenantStoragesDisabledError } from "~/api/domain/errors.js";

/** A storage of the deploy. */
export interface TenantStorageDto {
    id: string;
    label: string;
    /** The storage's family, e.g. `postgres`. */
    type: string;
    isDefault: boolean;
    /** Its tenants keep running on it, but no new tenant can be placed on it. */
    retired: boolean;
}

export interface TenantStoragesDto {
    /**
     * The default storage first, then the declared ones, retired ones included: the Storage column
     * names a tenant's storage (its entry's `extensions.storage`) with them.
     */
    storages: TenantStorageDto[];
}

type ListError = TenantStoragesDisabledError | NotAuthorizedError;

/**
 * The storages of the deploy, for root's Tenant Manager (`perTenantStorage`): what a new tenant can
 * be placed on, and how to name the storage a tenant runs on. Only root's: which databases the deploy has is the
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

export interface TenantStorageUpdateInput {
    tenantId: string;
    isInstalled: boolean;
    /** The entry's stored `extensions.storage`. */
    stored: unknown;
    /** The update's `extensions.storage`. */
    requested: unknown;
}

/**
 * A tenant's storage is chosen before it's installed. Once it is, its data is on that storage, so
 * an update that names another one is refused. When the entry names none, the tenant's own record
 * says which storage it's on. An update that names none (an input without
 * `extensions.storage`, or a form without the picker) keeps the stored one.
 */
export interface ITenantStorageUpdatePolicy {
    /** The storage the updated entry names: `null` when neither the update nor the entry names one. */
    resolve(
        input: TenantStorageUpdateInput
    ): Promise<Result<TenantStorageId | null, TenantStorageLockedError>>;
}

export const TenantStorageUpdatePolicy = createAbstraction<ITenantStorageUpdatePolicy>(
    "TenantManager/TenantStorageUpdatePolicy"
);

export namespace TenantStorageUpdatePolicy {
    export type Interface = ITenantStorageUpdatePolicy;
    export type Input = TenantStorageUpdateInput;
    export type Error = TenantStorageLockedError;
}
