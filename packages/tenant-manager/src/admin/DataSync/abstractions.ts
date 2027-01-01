import { createAbstraction } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { Banners } from "@webiny/app-admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { TenantMovePersistenceError } from "~/admin/domain/errors.js";
import type { TenantNotAuthorizedError } from "~/admin/domain/errors.js";
import type { DataSyncRecord } from "~/shared/DataSyncRecord.js";

// Presenter
export interface IDataSyncBannerVm {
    id: string;
    variant: Banners.Variant;
    message: string;
    dismissible: boolean;
    canReload: boolean;
}

export interface IDataSyncVm {
    /** What to tell the user, or `null` when there is nothing to tell. */
    banner: IDataSyncBannerVm | null;
}

/** Tells everybody in a moved tenant whether the latest changes have arrived. */
export interface IDataSyncPresenter {
    readonly vm: IDataSyncVm;
    /** Starts asking the API, unless the tenant can't be moved in this project. */
    init(): void;
    dispose(): void;
    reload(): void;
}

export const DataSyncPresenter = createAbstraction<IDataSyncPresenter>(
    "TenantManager/DataSyncPresenter"
);

export namespace DataSyncPresenter {
    export type Interface = IDataSyncPresenter;
    export type ViewModel = IDataSyncVm;
    export type Banner = IDataSyncBannerVm;
}

// Repository
export interface IDataSyncRepositoryErrors {
    notAuthorized: TenantNotAuthorizedError;
    persistence: TenantMovePersistenceError;
    domain: DomainError;
}

type RepositoryError = IDataSyncRepositoryErrors[keyof IDataSyncRepositoryErrors];

export interface IDataSyncRepository {
    /** The sync to tell the user about. `finished` only if the page was loaded before that. */
    getShown(): DataSyncRecord | null;
    load(): Promise<Result<void, RepositoryError>>;
}

export const DataSyncRepository = createAbstraction<IDataSyncRepository>(
    "TenantManager/DataSyncRepository"
);

export namespace DataSyncRepository {
    export type Interface = IDataSyncRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

// Gateway
export interface IDataSyncGateway {
    /** Resolves to `null` when there is no sync in the current tenant. */
    get(): Promise<DataSyncRecord | null>;
}

export const DataSyncGateway = createAbstraction<IDataSyncGateway>("TenantManager/DataSyncGateway");

export namespace DataSyncGateway {
    export type Interface = IDataSyncGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<DataSyncRecord | null>;
}
