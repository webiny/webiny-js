import { createAbstraction } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { TenantMoveNotFinishedError } from "~/admin/domain/errors.js";
import type { TenantMoveNotFoundError } from "~/admin/domain/errors.js";
import type { TenantMoveNotLatestError } from "~/admin/domain/errors.js";
import type { TenantMoveNotRetryableError } from "~/admin/domain/errors.js";
import type { TenantMoveNotStartedError } from "~/admin/domain/errors.js";
import type { TenantMovePersistenceError } from "~/admin/domain/errors.js";
import type { TenantMoveRunningError } from "~/admin/domain/errors.js";
import type { TenantMoveTargetError } from "~/admin/domain/errors.js";
import type { TenantNotAuthorizedError } from "~/admin/domain/errors.js";
import type { TenantNotFoundError } from "~/admin/domain/errors.js";
import type { TenantNotMovableError } from "~/admin/domain/errors.js";
import type { TenantMove } from "~/admin/domain/TenantMove.js";
import type { TenantMoveSummary } from "~/admin/domain/TenantMove.js";
import type { TenantEntry } from "~/admin/types.js";

export interface ITenantMovesGateway {
    /* The latest move of each of these tenants, without the ones that were never moved. */
    list(tenantIds: string[]): Promise<TenantMoveSummary[]>;
    /* `null` when the API answers with no move and no error. */
    start(tenantId: string, storage: string): Promise<TenantMoveSummary | null>;
    retry(tenantId: string, moveId: string): Promise<TenantMoveSummary | null>;
}

export const TenantMovesGateway = createAbstraction<ITenantMovesGateway>(
    "TenantManager/TenantMovesGateway"
);

export namespace TenantMovesGateway {
    export type Interface = ITenantMovesGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type ListReturn = Promise<TenantMoveSummary[]>;
    export type Return = Promise<TenantMoveSummary | null>;
}

export interface ITenantMovesRepositoryErrors {
    notAuthorized: TenantNotAuthorizedError;
    tenantNotFound: TenantNotFoundError;
    notMovable: TenantNotMovableError;
    moveTarget: TenantMoveTargetError;
    running: TenantMoveRunningError;
    notFinished: TenantMoveNotFinishedError;
    notStarted: TenantMoveNotStartedError;
    notLatest: TenantMoveNotLatestError;
    notRetryable: TenantMoveNotRetryableError;
    notFound: TenantMoveNotFoundError;
    persistence: TenantMovePersistenceError;
    domain: DomainError;
}

type RepositoryError = ITenantMovesRepositoryErrors[keyof ITenantMovesRepositoryErrors];

/* Each tenant's latest move to another storage. Once it's switched, the tenants list shows that too. */
export interface ITenantMovesRepository {
    /* `undefined` when it was never moved, or its move isn't loaded. */
    getMove(tenantId: string): TenantMove | undefined;
    /* At most `MAX_TENANTS_PER_MOVES_REQUEST` tenants at once: the API refuses more. */
    load(tenantIds: string[]): Promise<Result<void, RepositoryError>>;
    start(tenantId: string, storage: string): Promise<Result<void, RepositoryError>>;
    /* Starts it over, or goes on with it after the switch. */
    retry(move: TenantMove): Promise<Result<void, RepositoryError>>;
}

export const TenantMovesRepository = createAbstraction<ITenantMovesRepository>(
    "TenantManager/Admin/TenantMovesRepository"
);

export namespace TenantMovesRepository {
    export type Interface = ITenantMovesRepository;
    export type Error = RepositoryError;
    export type LoadReturn = Promise<Result<void, RepositoryError>>;
    export type Return = Promise<Result<void, RepositoryError>>;
}

export interface ITenantMoveStateVm {
    status: "moving" | "catchingUp" | "failed";
    label: string;
    /* What it means for the tenant, or why it failed. */
    detail: string | null;
    canTryAgain: boolean;
    isTryingAgain: boolean;
}

/* What the tenants list shows and offers about moving tenants, kept up to date while it's open. */
export interface ITenantMoveListPresenter {
    init(): void;
    dispose(): void;
    /* `null` when there is nothing to say: never moved, finished, or canceled. */
    getState(entry: TenantEntry): ITenantMoveStateVm | null;
    /* Whether there is a storage the tenant can move to. */
    canBeMoved(entry: TenantEntry): boolean;
    /* Until it's finished, the tenant can't be moved again. */
    hasUnfinishedMove(entry: TenantEntry): boolean;
    /* After a failure. */
    tryAgain(entry: TenantEntry): Promise<Result<void, RepositoryError>>;
}

export const TenantMoveListPresenter = createAbstraction<ITenantMoveListPresenter>(
    "TenantManager/TenantMoveListPresenter"
);

export namespace TenantMoveListPresenter {
    export type Interface = ITenantMoveListPresenter;
    export type State = ITenantMoveStateVm;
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
    /* Why the tenant's last move failed. */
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
