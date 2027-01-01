import { createAbstraction } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { TenantMoveNotCancelableError } from "~/admin/domain/errors.js";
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
import type { FollowedMove } from "~/admin/domain/FollowedMove.js";
import type { FollowedMoveData } from "~/admin/domain/FollowedMove.js";
import type { MoveStepStatus } from "~/admin/domain/TenantMove.js";
import type { TenantMove } from "~/admin/domain/TenantMove.js";
import type { TenantMoveSummary } from "~/admin/domain/TenantMove.js";
import type { TenantEntry } from "~/admin/types.js";

export interface ITenantMovesGateway {
    /* The latest move of each of these tenants, without the ones that were never moved. */
    list(tenantIds: string[]): Promise<TenantMoveSummary[]>;
    /* These answer with `null` when the API answers with no move and no error. */
    get(tenantId: string): Promise<FollowedMoveData | null>;
    start(tenantId: string, storage: string): Promise<TenantMoveSummary | null>;
    cancel(tenantId: string, moveId: string): Promise<TenantMoveSummary | null>;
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
    export type GetReturn = Promise<FollowedMoveData | null>;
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
    notCancelable: TenantMoveNotCancelableError;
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
    /* `undefined` until `follow` has read it for the tenant's latest move. */
    getFollowed(tenantId: string): FollowedMove | undefined;
    /* At most `MAX_TENANTS_PER_MOVES_REQUEST` tenants at once: the API refuses more. */
    load(tenantIds: string[]): Promise<Result<void, RepositoryError>>;
    /* Reads everything about the tenant's latest move. */
    follow(tenantId: string): Promise<Result<void, RepositoryError>>;
    start(tenantId: string, storage: string): Promise<Result<void, RepositoryError>>;
    /*
     * Until the switch. When the API refuses this or `retry`, the move is loaded again first: someone
     * else may have done something about it, or it got further.
     */
    cancel(move: TenantMove): Promise<Result<void, RepositoryError>>;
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
    /* The step it's at and how far it is, or why it failed. */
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
    /* Whether there is a move to look at, also one that ended. */
    hasMove(entry: TenantEntry): boolean;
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

export interface IMoveStepVm {
    name: string;
    label: string;
    status: MoveStepStatus;
    statusLabel: string;
    /* When it ran, and for how long. `null` when it didn't. */
    time: string | null;
}

export interface ICopiedKindVm {
    kind: string;
    label: string;
    amount: string;
}

export interface IMoveCopyVm {
    /* `null` when it isn't known how much there is. */
    percent: number | null;
    amount: string;
    kinds: ICopiedKindVm[];
}

export interface IMoveRoundVm {
    number: number;
    time: string;
    changes: string;
}

/* What happens after the switch. */
export interface IMoveCatchUpVm {
    /* Whether what was changed during the copy is there. */
    arrival: { type: "info" | "success" | "warning"; text: string };
    /* How long it goes on. `null` when it doesn't. */
    duration: string | null;
    waitingTasks: string | null;
    /* The latest one first. */
    rounds: IMoveRoundVm[];
    /* When there were more of them. */
    roundsNote: string | null;
}

/* Records that a move treated differently, for root to look at. */
export interface IMoveNoticeVm {
    id: "conflicts" | "unrecognised" | "missingModels";
    title: string;
    explanation: string;
    items: string[];
    /* When there are more than the listed ones. */
    more: string | null;
}

export interface IMoveOutcomeVm {
    type: "info" | "success" | "warning" | "danger";
    title: string;
    text: string;
    /* Why it failed. */
    reason: string | null;
}

export interface IMoveVm {
    /* From where to where. */
    route: string;
    /* The storage the tenant runs on right now. `null` when a failure left it uncertain. */
    runsOn: string | null;
    period: string;
    outcome: IMoveOutcomeVm;
    steps: IMoveStepVm[];
    /* These two are `null` until there is something to say about it. */
    copy: IMoveCopyVm | null;
    catchUp: IMoveCatchUpVm | null;
    notices: IMoveNoticeVm[];
}

export interface ITenantMovePanelVm {
    open: boolean;
    title: string;
    isLoading: boolean;
    /* Why it can't be read right now. What was read before stays. */
    error: string | null;
    move: IMoveVm | null;
    canCancel: boolean;
    isCanceling: boolean;
    /* What a cancel means. */
    cancelConsequence: string;
    canTryAgain: boolean;
    isTryingAgain: boolean;
}

/* A tenant's latest move, step by step. It's kept up to date while the panel is open. */
export interface ITenantMovePanelPresenter {
    vm: ITenantMovePanelVm;
    open(entry: TenantEntry): void;
    close(): void;
    /* Until the switch. */
    cancel(): Promise<Result<void, RepositoryError>>;
    /* After a failure. */
    tryAgain(): Promise<Result<void, RepositoryError>>;
}

export const TenantMovePanelPresenter = createAbstraction<ITenantMovePanelPresenter>(
    "TenantManager/TenantMovePanelPresenter"
);

export namespace TenantMovePanelPresenter {
    export type Interface = ITenantMovePanelPresenter;
    export type ViewModel = ITenantMovePanelVm;
    export type Move = IMoveVm;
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
