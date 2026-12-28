import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CmsEntry, CmsEntryValues, CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { NotAuthorizedError } from "@webiny/api-core/features/security/shared/errors.js";
import type { TenantStorageId } from "@webiny/api-core/exports/api/tenancy.js";
import type { TenantNotFoundError, TenantStorageLockedError } from "~/api/domain/errors.js";

/** A storage of the deploy. */
export interface TenantStorageDto {
    id: string;
    label: string;
    /** The storage's family, e.g. `postgres`. */
    type: string;
    isDefault: boolean;
    /** Its tenants keep running on it, but no new tenant can be placed on it. */
    retired: boolean;
    /* Whether an installed tenant on it can be moved to another storage. */
    canMoveTenantsFrom: boolean;
    /* Whether an installed tenant on another storage can be moved to it. */
    canMoveTenantsTo: boolean;
}

export interface TenantStoragesDto {
    /**
     * The default storage first, then the declared ones, retired ones included: the Storage column
     * names a tenant's storage (its entry's `extensions.storage`) with them.
     */
    storages: TenantStorageDto[];
}

/**
 * The storages of the deploy, for root's Tenant Manager: what a new tenant can be placed on, and how
 * to name the storage a tenant runs on. With one storage, the Tenant Manager shows none of it
 * (`TenantStorageChoice`). Only root's: which databases the deploy has is the operator's business,
 * and only root's admin has the picker.
 */
export interface IListTenantStoragesUseCase {
    execute(): Promise<Result<TenantStoragesDto, NotAuthorizedError>>;
}

export const ListTenantStoragesUseCase = createAbstraction<IListTenantStoragesUseCase>(
    "TenantManager/ListTenantStoragesUseCase"
);

export namespace ListTenantStoragesUseCase {
    export type Interface = IListTenantStoragesUseCase;
    export type Error = NotAuthorizedError;
}

export interface TenantStorageUpdateInput {
    tenantId: string;
    isInstalled: boolean;
    /** The entry's stored `extensions.storage`. */
    stored: unknown;
    /** The update's `extensions.storage`. */
    requested: unknown;
}

/*
 * A tenant's storage is chosen before it's installed. Once it is, its data is on the storage that the
 * tenant's own record names, so an update that names another one is refused: only
 * `SwitchTenantStorageUseCase` changes that record, after the data was copied. An update that names
 * none (an input without `extensions.storage`, or a form without the picker), or what the entry had
 * already, gets the recorded one. An entry that names none keeps naming none.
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

/**
 * The storage a tenant's entry names (`extensions.storage`), when it isn't root's to pick or was
 * never written. Install writes it on the entry only when there is a choice of storages, so the
 * entries of the tenants installed while the deploy had one storage name none.
 */
export interface ITenantEntryStorages {
    /**
     * The storage the entry of a new tenant with this parent names from the start: its creator's,
     * when a sub-tenant creates it. `null` when root creates it (root picks one), or the deploy has
     * one storage. An entry with no parent is created in root's own CMS.
     */
    forNew(
        parent: string | null | undefined
    ): Promise<Result<TenantStorageId | null, TenantNotFoundError>>;

    /**
     * The entries, naming the storage in the tenant's own record once it's installed, or its
     * creator's before that when a sub-tenant created it. An entry that names a storage keeps it,
     * and one whose storage is still to be picked names none. Entries of other models are returned as
     * they are.
     */
    nameIn<T extends CmsEntryValues>(
        model: CmsModel,
        entries: CmsEntry<T>[]
    ): Promise<CmsEntry<T>[]>;
}

export const TenantEntryStorages = createAbstraction<ITenantEntryStorages>(
    "TenantManager/TenantEntryStorages"
);

export namespace TenantEntryStorages {
    export type Interface = ITenantEntryStorages;
    export type Error = TenantNotFoundError;
}
