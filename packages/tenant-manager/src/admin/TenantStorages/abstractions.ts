import { createAbstraction } from "@webiny/feature/admin";

/** A storage a new tenant can be placed on. */
export interface TenantStorageOption {
    id: string;
    label: string;
    type: string;
    isDefault: boolean;
}

/** The storage a tenant runs on, from its core record. */
export interface TenantStorageOfTenant {
    tenantId: string;
    storageId: string;
    storageLabel: string;
}

export interface TenantStoragesData {
    /** The default storage first, then the declared ones. No retired storage. */
    storages: TenantStorageOption[];
    /** Every tenant's storage, root's included. */
    tenants: TenantStorageOfTenant[];
}

// Gateway
export interface ITenantStoragesGateway {
    listStorages(): Promise<TenantStoragesData>;
}

export const TenantStoragesGateway =
    createAbstraction<ITenantStoragesGateway>("TenantStoragesGateway");

export namespace TenantStoragesGateway {
    export type Interface = ITenantStoragesGateway;
}

// Repository
/**
 * The storages, loaded once and shared by the picker and the Storage column. `reload()` after a
 * tenant is installed, so the column shows its storage.
 */
export interface ITenantStoragesRepository {
    getData(): TenantStoragesData | undefined;
    getError(): Error | undefined;
    isLoading(): boolean;
    /** Loads the storages, once; later calls wait for the same load. */
    load(): Promise<void>;
    /** Loads them again, when they were loaded before. */
    reload(): Promise<void>;
}

export const TenantStoragesRepository =
    createAbstraction<ITenantStoragesRepository>("TenantStoragesRepository");

export namespace TenantStoragesRepository {
    export type Interface = ITenantStoragesRepository;
}

// The storage picker
export interface IStoragePickerOption {
    value: string;
    label: string;
}

export interface IStoragePickerVm {
    loading: boolean;
    options: IStoragePickerOption[];
    /** The storage a new tenant starts on: the default storage. */
    defaultValue: string | null;
    error: string | null;
}

export interface IStoragePickerPresenter {
    vm: IStoragePickerVm;
    init(): void;
    /**
     * What the picker shows for a field value. A new entry has none: it gets the default storage.
     * A value it doesn't offer (a retired storage, on an installed tenant) is shown as it is.
     */
    labelOf(value: string | null | undefined): string;
}

export const StoragePickerPresenter =
    createAbstraction<IStoragePickerPresenter>("StoragePickerPresenter");

export namespace StoragePickerPresenter {
    export type Interface = IStoragePickerPresenter;
    export type ViewModel = IStoragePickerVm;
}

// The Storage column, and root's line above the tenant list
export interface ITenantStorageListVm {
    loading: boolean;
    /** Root's storage: always the default one. */
    rootStorageLabel: string | null;
    /** Each installed tenant's storage label, by tenant id. */
    storageLabels: Record<string, string>;
}

export interface ITenantStorageListPresenter {
    vm: ITenantStorageListVm;
    init(): void;
    /**
     * A tenant's storage: from its core record once installed. Before that, the storage its entry
     * will be installed on (`pendingStorage`), or the default storage.
     */
    labelFor(tenantId: string, pendingStorage?: string | null): string;
}

export const TenantStorageListPresenter = createAbstraction<ITenantStorageListPresenter>(
    "TenantStorageListPresenter"
);

export namespace TenantStorageListPresenter {
    export type Interface = ITenantStorageListPresenter;
    export type ViewModel = ITenantStorageListVm;
}
