import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NotAuthorizedError } from "@webiny/api-core/features/security/shared/errors.js";
import type { TenantMovePersistenceError } from "~/api/domain/errors.js";
import type { DataSyncRecord } from "~/shared/DataSyncRecord.js";

export interface IGetDataSyncErrors {
    notAuthorized: NotAuthorizedError;
    persistence: TenantMovePersistenceError;
}

type GetDataSyncError = IGetDataSyncErrors[keyof IGetDataSyncErrors];

/*
 * How far the changes are that people made in the current tenant around its last move to another storage.
 * For everybody in the tenant, whatever their permissions. `null` when it was never moved, runs on its old
 * storage, or can't be moved in this deploy.
 */
export interface IGetDataSyncUseCase {
    execute(): Promise<Result<DataSyncRecord | null, GetDataSyncError>>;
}

export const GetDataSyncUseCase = createAbstraction<IGetDataSyncUseCase>(
    "TenantManager/GetDataSyncUseCase"
);

export namespace GetDataSyncUseCase {
    export type Interface = IGetDataSyncUseCase;
    export type Error = GetDataSyncError;
    export type Return = ReturnType<IGetDataSyncUseCase["execute"]>;
}

/*
 * Whether the current tenant can ever be moved, going by the storages of the deploy, so that the admin of
 * any other tenant never has to ask for a data sync. `false` for somebody who isn't in the tenant.
 */
export interface ICheckDataSyncPossibleUseCase {
    execute(): Promise<Result<boolean, never>>;
}

export const CheckDataSyncPossibleUseCase = createAbstraction<ICheckDataSyncPossibleUseCase>(
    "TenantManager/CheckDataSyncPossibleUseCase"
);

export namespace CheckDataSyncPossibleUseCase {
    export type Interface = ICheckDataSyncPossibleUseCase;
    export type Error = never;
    export type Return = ReturnType<ICheckDataSyncPossibleUseCase["execute"]>;
}
