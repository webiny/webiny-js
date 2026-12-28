import { createAbstraction } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { StorageCopyBeingSwitchedError } from "~/admin/domain/errors.js";
import type { StorageCopyNotFoundError } from "~/admin/domain/errors.js";
import type { StorageCopyNotStartedError } from "~/admin/domain/errors.js";
import type { StorageCopyNotUsableError } from "~/admin/domain/errors.js";
import type { StorageCopyPersistenceError } from "~/admin/domain/errors.js";
import type { StorageCopyRunningError } from "~/admin/domain/errors.js";
import type { TenantMoveTargetError } from "~/admin/domain/errors.js";
import type { TenantNotAuthorizedError } from "~/admin/domain/errors.js";
import type { TenantNotFoundError } from "~/admin/domain/errors.js";
import type { TenantNotMovableError } from "~/admin/domain/errors.js";
import type { TenantNotSwitchedError } from "~/admin/domain/errors.js";
import type { StorageCopy } from "~/admin/domain/StorageCopy.js";
import type { TenantEntry } from "~/admin/types.js";
import type { StorageCopyRecord } from "~/shared/StorageCopyRecord.js";

export interface IStorageCopiesGateway {
    /* The latest copy of each of these tenants, without the ones that were never copied. */
    list(tenantIds: string[]): Promise<StorageCopyRecord[]>;
    /* `null` when the API answers with no copy and no error. */
    start(tenantId: string, storage: string): Promise<StorageCopyRecord | null>;
    switchTo(tenantId: string, copyId: string): Promise<StorageCopyRecord | null>;
}

export const StorageCopiesGateway = createAbstraction<IStorageCopiesGateway>(
    "TenantManager/StorageCopiesGateway"
);

export namespace StorageCopiesGateway {
    export type Interface = IStorageCopiesGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type ListReturn = Promise<StorageCopyRecord[]>;
    export type Return = Promise<StorageCopyRecord | null>;
}

export interface IStorageCopiesRepositoryErrors {
    notAuthorized: TenantNotAuthorizedError;
    tenantNotFound: TenantNotFoundError;
    notMovable: TenantNotMovableError;
    moveTarget: TenantMoveTargetError;
    running: StorageCopyRunningError;
    beingSwitched: StorageCopyBeingSwitchedError;
    notStarted: StorageCopyNotStartedError;
    notUsable: StorageCopyNotUsableError;
    notSwitched: TenantNotSwitchedError;
    notFound: StorageCopyNotFoundError;
    persistence: StorageCopyPersistenceError;
    domain: DomainError;
}

type RepositoryError = IStorageCopiesRepositoryErrors[keyof IStorageCopiesRepositoryErrors];

/* Each tenant's latest copy to another storage. */
export interface IStorageCopiesRepository {
    /* `undefined` when it was never copied, or its copy isn't loaded. */
    getCopy(tenantId: string): StorageCopy | undefined;
    /* At most `MAX_TENANTS_PER_COPIES_REQUEST` tenants at once: the API refuses more. */
    load(tenantIds: string[]): Promise<Result<void, RepositoryError>>;
    start(tenantId: string, storage: string): Promise<Result<StorageCopy, RepositoryError>>;
    /* Makes the tenant run on the copy, and the tenants list show it. */
    switchTo(copy: StorageCopy): Promise<Result<StorageCopy, RepositoryError>>;
}

export const StorageCopiesRepository = createAbstraction<IStorageCopiesRepository>(
    "TenantManager/Admin/StorageCopiesRepository"
);

export namespace StorageCopiesRepository {
    export type Interface = IStorageCopiesRepository;
    export type Error = RepositoryError;
    export type LoadReturn = Promise<Result<void, RepositoryError>>;
    export type Return = Promise<Result<StorageCopy, RepositoryError>>;
}

export interface IStorageCopyStateVm {
    status: "copying" | "copied" | "failed";
    label: string;
    /* What comes next, or why it failed. */
    detail: string | null;
    canSwitch: boolean;
    canCopyAgain: boolean;
}

/* What the tenants list shows and offers about moving tenants, kept up to date while it's open. */
export interface IStorageCopyListPresenter {
    init(): void;
    dispose(): void;
    /* `null` when there is nothing to say: never copied, or already switched. */
    getState(entry: TenantEntry): IStorageCopyStateVm | null;
    /* Whether there is a storage the tenant can move to. */
    canBeMoved(entry: TenantEntry): boolean;
    isBeingCopied(entry: TenantEntry): boolean;
}

export const StorageCopyListPresenter = createAbstraction<IStorageCopyListPresenter>(
    "TenantManager/StorageCopyListPresenter"
);

export namespace StorageCopyListPresenter {
    export type Interface = IStorageCopyListPresenter;
    export type State = IStorageCopyStateVm;
}

export interface IStorageTargetVm {
    value: string;
    label: string;
}

export interface IChangeStorageVm {
    open: boolean;
    title: string;
    targets: IStorageTargetVm[];
    selected: string | null;
    /* Why the tenant's last copy failed. */
    lastFailure: string | null;
    error: string | null;
    submitting: boolean;
    canSubmit: boolean;
}

export interface IChangeStoragePresenter {
    vm: IChangeStorageVm;
    open(entry: TenantEntry): void;
    select(storage: string): void;
    submit(): Promise<void>;
    close(): void;
}

export const ChangeStoragePresenter = createAbstraction<IChangeStoragePresenter>(
    "TenantManager/ChangeStoragePresenter"
);

export namespace ChangeStoragePresenter {
    export type Interface = IChangeStoragePresenter;
    export type ViewModel = IChangeStorageVm;
}

export interface IUnrecognisedRecordsVm {
    summary: string;
    examples: string[];
    /* How many aren't among the examples. */
    more: string | null;
}

export interface ISwitchStorageVm {
    open: boolean;
    title: string;
    copiedOn: string;
    source: string;
    target: string;
    unrecognised: IUnrecognisedRecordsVm | null;
    /* The ids of deleted models whose entries are in the copy. */
    missingModels: string | null;
    error: string | null;
    submitting: boolean;
}

export interface ISwitchStoragePresenter {
    vm: ISwitchStorageVm;
    /* Does nothing unless the tenant has a copy that waits for the switch. */
    open(entry: TenantEntry): void;
    submit(): Promise<void>;
    close(): void;
}

export const SwitchStoragePresenter = createAbstraction<ISwitchStoragePresenter>(
    "TenantManager/SwitchStoragePresenter"
);

export namespace SwitchStoragePresenter {
    export type Interface = ISwitchStoragePresenter;
    export type ViewModel = ISwitchStorageVm;
}
