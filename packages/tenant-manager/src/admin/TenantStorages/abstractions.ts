import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { TenantNotAuthorizedError } from "~/admin/domain/errors.js";
import type { TenantStoragesDisabledError } from "~/admin/domain/errors.js";
import type { TenantStoragesNotFoundError } from "~/admin/domain/errors.js";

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
    /** Resolves to `null` when the API returns no storages and no error. */
    listStorages(): Promise<TenantStoragesData | null>;
}

export const TenantStoragesGateway =
    createAbstraction<ITenantStoragesGateway>("TenantStoragesGateway");

export namespace TenantStoragesGateway {
    export type Interface = ITenantStoragesGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<TenantStoragesData | null>;
}

// Repository
export interface ITenantStoragesRepositoryErrors {
    notFound: TenantStoragesNotFoundError;
    notAuthorized: TenantNotAuthorizedError;
    storagesDisabled: TenantStoragesDisabledError;
    domain: DomainError;
}

type RepositoryError = ITenantStoragesRepositoryErrors[keyof ITenantStoragesRepositoryErrors];

/** The storages, loaded once and shared by the Storage column and installing a tenant. */
export interface ITenantStoragesRepository {
    getData(): TenantStoragesData | undefined;
    /** Why the last load failed. */
    getError(): RepositoryError | undefined;
    isLoading(): boolean;
    /** Loads the storages, once; later calls wait for the same load. */
    load(): Promise<Result<TenantStoragesData, RepositoryError>>;
}

export const TenantStoragesRepository = createAbstraction<ITenantStoragesRepository>(
    "TenantStoragesRepository"
);

export namespace TenantStoragesRepository {
    export type Interface = ITenantStoragesRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<TenantStoragesData, RepositoryError>>;
}

// The Storage column, and root's line in the sidebar's tenant menu
export interface ITenantStorageListVm {
    loading: boolean;
    /**
     * Root's storage (always the default one) for the sidebar's tenant menu. `null` unless
     * `perTenantStorage` is on and root is the current tenant, or until the storages load.
     */
    rootStorageLabel: string | null;
}

export interface ITenantStorageListPresenter {
    vm: ITenantStorageListVm;
    /** The Storage column: loads the storages. */
    init(): void;
    /**
     * The sidebar's tenant menu: loads the storages once root's line applies (`perTenantStorage`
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
