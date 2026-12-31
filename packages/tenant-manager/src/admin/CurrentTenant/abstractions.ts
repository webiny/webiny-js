import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    TenantModelNotFoundError,
    TenantNotAuthorizedError,
    TenantNotFoundError,
    TenantPersistenceError
} from "~/admin/domain/errors.js";
import type { DataSyncRecord } from "~/shared/DataSyncRecord.js";
import type { Tenant } from "../../shared/Tenant.js";

// Presenter
export interface ICurrentTenantVm {
    loading: boolean;
    tenant: Tenant | undefined;
    error: Error | undefined;
}

export interface ICurrentTenantPresenter {
    vm: ICurrentTenantVm;
    init(): void;
}

export const CurrentTenantPresenter =
    createAbstraction<ICurrentTenantPresenter>("CurrentTenantPresenter");

export namespace CurrentTenantPresenter {
    export type Interface = ICurrentTenantPresenter;
    export type ViewModel = ICurrentTenantVm;
}

// Repository
export interface ICurrentTenantRepositoryErrors {
    notFound: TenantNotFoundError;
    notAuthorized: TenantNotAuthorizedError;
    persistence: TenantPersistenceError;
    modelNotFound: TenantModelNotFoundError;
    domain: DomainError;
}

type RepositoryError = ICurrentTenantRepositoryErrors[keyof ICurrentTenantRepositoryErrors];

export interface ICurrentTenantRepository {
    /** The loaded tenant; `undefined` until `loadTenant` succeeds. */
    getTenant(): Tenant | undefined;
    /** Why the last `loadTenant` failed. */
    getError(): RepositoryError | undefined;
    /** Whether the loaded tenant can ever have a data sync to tell its people about. */
    isDataSyncPossible(): boolean;
    /**
     * The tenant's data sync as it was when the page was loaded: `null` when there was none, `undefined`
     * when that's not known.
     */
    getDataSyncAtPageLoad(): DataSyncRecord | null | undefined;
    /** Loads the current tenant, once: later calls answer with the loaded one. */
    loadTenant(): Promise<Result<Tenant, RepositoryError>>;
}

export const CurrentTenantRepository =
    createAbstraction<ICurrentTenantRepository>("CurrentTenantRepository");

export namespace CurrentTenantRepository {
    export type Interface = ICurrentTenantRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<Tenant, RepositoryError>>;
}

// Gateway
export interface ILoadedTenant {
    tenant: Tenant;
    /** Read along with the tenant, so that a project that can't move tenants sends no request for it. */
    isDataSyncPossible: boolean;
    /**
     * Read along with the tenant too: nothing of the app is rendered before that, so whatever the page
     * opens is at least as new. `null` when there is none, `undefined` when it couldn't be read.
     */
    dataSync: DataSyncRecord | null | undefined;
}

export interface ICurrentTenantGateway {
    /** Resolves to `null` when the API returns no tenant and no error. */
    getTenant(): Promise<ILoadedTenant | null>;
}

export const CurrentTenantGateway =
    createAbstraction<ICurrentTenantGateway>("CurrentTenantGateway");

export namespace CurrentTenantGateway {
    export type Interface = ICurrentTenantGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type LoadedTenant = ILoadedTenant;
    export type Return = Promise<ILoadedTenant | null>;
}
