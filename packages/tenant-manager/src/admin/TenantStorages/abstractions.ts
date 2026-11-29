import { createAbstraction } from "@webiny/feature/admin";

/** A storage of the deploy. */
export interface TenantStorageOption {
    id: string;
    label: string;
    type: string;
    isDefault: boolean;
    /** Its tenants keep running on it; no new tenant can be placed on it. */
    retired: boolean;
}

export interface TenantStoragesData {
    /** The default storage first, then the declared ones, retired ones included. */
    storages: TenantStorageOption[];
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
/** The storages, loaded once and shared by the Storage column and installing a tenant. */
export interface ITenantStoragesRepository {
    getData(): TenantStoragesData | undefined;
    getError(): Error | undefined;
    isLoading(): boolean;
    /** Loads the storages, once; later calls wait for the same load. */
    load(): Promise<void>;
}

export const TenantStoragesRepository = createAbstraction<ITenantStoragesRepository>(
    "TenantStoragesRepository"
);

export namespace TenantStoragesRepository {
    export type Interface = ITenantStoragesRepository;
}

// The Storage column, and root's line in the header's tenant tooltip
export interface ITenantStorageListVm {
    loading: boolean;
    /**
     * Root's storage (always the default one) for the header's tenant tooltip. `null` unless
     * `perTenantStorage` is on and root is the current tenant, or until the storages load.
     */
    rootStorageLabel: string | null;
}

export interface ITenantStorageListPresenter {
    vm: ITenantStorageListVm;
    /** The Storage column: loads the storages. */
    init(): void;
    /**
     * The header's tenant tooltip: loads the storages once root's line applies (`perTenantStorage`
     * on, possibly after the flags arrive, and root the current tenant).
     */
    initRootStorage(currentTenantId: string): void;
    /**
     * A tenant's storage, from its entry's `extensions.storage`: the storage it was installed on
     * (install writes it), or the one it will be installed on. None: the default storage.
     */
    labelFor(tenantId: string, storage?: string | null): string;
}

export const TenantStorageListPresenter = createAbstraction<ITenantStorageListPresenter>(
    "TenantStorageListPresenter"
);

export namespace TenantStorageListPresenter {
    export type Interface = ITenantStorageListPresenter;
    export type ViewModel = ITenantStorageListVm;
}
