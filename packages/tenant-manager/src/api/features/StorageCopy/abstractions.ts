import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NotAuthorizedError } from "@webiny/api-core/features/security/shared/errors.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import type { StorageCopyBeingSwitchedError } from "~/api/domain/errors.js";
import type { StorageCopyFailedError } from "~/api/domain/errors.js";
import type { StorageCopyNotStartedError } from "~/api/domain/errors.js";
import type { StorageCopyNotUsableError } from "~/api/domain/errors.js";
import type { StorageCopyPersistenceError } from "~/api/domain/errors.js";
import type { StorageCopyRunningError } from "~/api/domain/errors.js";
import type { TenantMoveTargetError } from "~/api/domain/errors.js";
import type { TenantNotFoundError } from "~/api/domain/errors.js";
import type { TenantNotMovableError } from "~/api/domain/errors.js";
import type { TenantNotSwitchedError } from "~/api/domain/errors.js";
import type { TooManyStorageCopiesRequestedError } from "~/api/domain/errors.js";
import type { StorageCopy } from "~/api/domain/StorageCopy.js";
import type { StorageCopyRecord } from "~/shared/StorageCopyRecord.js";
import type { StorageCopyPlace } from "~/api/domain/StorageCopyPlace.js";
import type { GetTenantByIdUseCase } from "../GetTenantById/abstractions.js";

export interface IStorageCopiesRepository {
    /* The tenant's latest copy, or `null` when it was never copied. */
    getLatest(tenantId: string): Promise<Result<StorageCopy | null, StorageCopyPersistenceError>>;
    /* The latest copy of each of these tenants, without the ones that were never copied. */
    listLatest(tenantIds: string[]): Promise<Result<StorageCopy[], StorageCopyPersistenceError>>;
    /*
     * Makes it the tenant's latest copy, instead of `previous`, which is forgotten. `false` when another
     * copy or a switch was started meanwhile: then nothing changes.
     */
    start(
        copy: StorageCopy,
        previous: StorageCopy | null
    ): Promise<Result<boolean, StorageCopyPersistenceError>>;
    /* Whether the copy's task may still change the target. Never answers from an outdated read. */
    isStillRunning(copy: StorageCopy): Promise<Result<boolean, StorageCopyPersistenceError>>;
    /* Where the copy's task goes on: the start when it has saved no place yet. */
    getPlace(copy: StorageCopy): Promise<Result<StorageCopyPlace, StorageCopyPersistenceError>>;
    savePlace(
        copy: StorageCopy,
        place: StorageCopyPlace
    ): Promise<Result<true, StorageCopyPersistenceError>>;
    /*
     * Saves a copy that is complete or has failed. From then on its task may change nothing. `false`
     * when it's no longer the tenant's latest: then nothing is saved.
     */
    finish(copy: StorageCopy): Promise<Result<boolean, StorageCopyPersistenceError>>;
    /* Keeps a new copy from starting. `false` when one was started meanwhile. */
    startSwitch(copy: StorageCopy): Promise<Result<boolean, StorageCopyPersistenceError>>;
    saveSwitched(copy: StorageCopy): Promise<Result<true, StorageCopyPersistenceError>>;
    /* Ends a running copy too. */
    forgetTenant(tenantId: string): Promise<Result<true, StorageCopyPersistenceError>>;
}

/* Root's records of the copies of tenants, whichever storage a tenant runs on. */
export const StorageCopiesRepository = createAbstraction<IStorageCopiesRepository>(
    "TenantManager/StorageCopiesRepository"
);

export namespace StorageCopiesRepository {
    export type Interface = IStorageCopiesRepository;
    export type Error = StorageCopyPersistenceError;
}

export interface IMoveTargetChecker {
    /* Fails when an installed tenant can't be moved to the storage, and says why. Writes nothing. */
    check(tenant: Tenant, storage: string): Promise<Result<void, TenantMoveTargetError>>;
}

export const MoveTargetChecker = createAbstraction<IMoveTargetChecker>(
    "TenantManager/MoveTargetChecker"
);

export namespace MoveTargetChecker {
    export type Interface = IMoveTargetChecker;
    export type Error = TenantMoveTargetError;
    export type Return = ReturnType<IMoveTargetChecker["check"]>;
}

export interface IRunStorageCopyParams {
    copy: StorageCopy;
    /* Asked after each part of the work. The next call continues from there. */
    shouldPause: () => boolean;
}

export type StorageCopyRunOutcome = "finished" | "paused";

export interface IStorageCopyRunner {
    /*
     * Copies until it's told to pause, or everything is copied and verified. Saves the outcome. A copy
     * that is no longer the tenant's latest is finished too: it changes nothing more.
     */
    run(
        params: IRunStorageCopyParams
    ): Promise<Result<StorageCopyRunOutcome, StorageCopyFailedError>>;
}

/* What the background task of a copy does. */
export const StorageCopyRunner = createAbstraction<IStorageCopyRunner>(
    "TenantManager/StorageCopyRunner"
);

export namespace StorageCopyRunner {
    export type Interface = IStorageCopyRunner;
    export type Params = IRunStorageCopyParams;
    export type Error = StorageCopyFailedError;
    export type Return = ReturnType<IStorageCopyRunner["run"]>;
}

export const COPY_TENANT_TASK = "tenantManagerCopyTenantToStorage";

export interface CopyTenantTaskInput {
    copy: StorageCopyRecord;
}

export interface ICopyTenantToStorageInput {
    tenantId: string;
    /* The id of the storage to copy to. */
    storage: string;
}

export interface ICopyTenantToStorageErrors {
    notAuthorized: NotAuthorizedError;
    entry: GetTenantByIdUseCase.Error;
    notMovable: TenantNotMovableError;
    target: TenantMoveTargetError;
    running: StorageCopyRunningError;
    beingSwitched: StorageCopyBeingSwitchedError;
    notStarted: StorageCopyNotStartedError;
    persistence: StorageCopyPersistenceError;
}

type CopyTenantToStorageError = ICopyTenantToStorageErrors[keyof ICopyTenantToStorageErrors];

export interface ICopyTenantToStorageUseCase {
    execute(
        input: ICopyTenantToStorageInput
    ): Promise<Result<StorageCopyRecord, CopyTenantToStorageError>>;
}

/*
 * Starts copying a tenant's data to another storage, in a background task. The tenant keeps running
 * where it is. Replaces an earlier copy of the tenant.
 */
export const CopyTenantToStorageUseCase = createAbstraction<ICopyTenantToStorageUseCase>(
    "TenantManager/CopyTenantToStorageUseCase"
);

export namespace CopyTenantToStorageUseCase {
    export type Interface = ICopyTenantToStorageUseCase;
    export type Input = ICopyTenantToStorageInput;
    export type Error = CopyTenantToStorageError;
    export type Return = ReturnType<ICopyTenantToStorageUseCase["execute"]>;
}

export interface ISwitchTenantStorageInput {
    tenantId: string;
    /* The copy that the person saw: it must still be the tenant's latest one. */
    copyId: string;
}

export interface ISwitchTenantStorageErrors {
    notAuthorized: NotAuthorizedError;
    tenantNotFound: TenantNotFoundError;
    target: TenantMoveTargetError;
    running: StorageCopyRunningError;
    notUsable: StorageCopyNotUsableError;
    notSwitched: TenantNotSwitchedError;
    persistence: StorageCopyPersistenceError;
}

type SwitchTenantStorageError = ISwitchTenantStorageErrors[keyof ISwitchTenantStorageErrors];

export interface ISwitchTenantStorageUseCase {
    execute(
        input: ISwitchTenantStorageInput
    ): Promise<Result<StorageCopyRecord, SwitchTenantStorageError>>;
}

/*
 * Makes a tenant run on the storage of its latest copy, which must be verified. Each copy can be used
 * once. The old data stays where it was. Safe to repeat when it failed halfway.
 */
export const SwitchTenantStorageUseCase = createAbstraction<ISwitchTenantStorageUseCase>(
    "TenantManager/SwitchTenantStorageUseCase"
);

export namespace SwitchTenantStorageUseCase {
    export type Interface = ISwitchTenantStorageUseCase;
    export type Input = ISwitchTenantStorageInput;
    export type Error = SwitchTenantStorageError;
    export type Return = ReturnType<ISwitchTenantStorageUseCase["execute"]>;
}

export interface IListStorageCopiesInput {
    /* `MAX_TENANTS_PER_COPIES_REQUEST` at most: the tenants a person is looking at, not all there are. */
    tenantIds: string[];
}

export interface IListStorageCopiesErrors {
    notAuthorized: NotAuthorizedError;
    tooMany: TooManyStorageCopiesRequestedError;
    persistence: StorageCopyPersistenceError;
}

type ListStorageCopiesError = IListStorageCopiesErrors[keyof IListStorageCopiesErrors];

export interface IListStorageCopiesUseCase {
    execute(
        input: IListStorageCopiesInput
    ): Promise<Result<StorageCopyRecord[], ListStorageCopiesError>>;
}

/*
 * The latest copy of each of the given tenants, for root's Tenant Manager. A tenant that was never
 * copied is left out.
 */
export const ListStorageCopiesUseCase = createAbstraction<IListStorageCopiesUseCase>(
    "TenantManager/ListStorageCopiesUseCase"
);

export namespace ListStorageCopiesUseCase {
    export type Interface = IListStorageCopiesUseCase;
    export type Input = IListStorageCopiesInput;
    export type Error = ListStorageCopiesError;
    export type Return = ReturnType<IListStorageCopiesUseCase["execute"]>;
}
