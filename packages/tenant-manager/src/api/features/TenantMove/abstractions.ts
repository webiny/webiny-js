import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NotAuthorizedError } from "@webiny/api-core/features/security/shared/errors.js";
import type { CatchUpProgressPersistenceError } from "@webiny/api-core/features/tenancy/TenantCatchUpRounds/index.js";
import type { TenantCatchUpRounds } from "@webiny/api-core/features/tenancy/TenantCatchUpRounds/index.js";
import type { TenantCopier } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import type { TenantCopyFailedError } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import type { TenantCopyGuard } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import type { TenantMovePreparation } from "@webiny/api-core/features/tenancy/TenantMovePreparation/index.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import type { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/abstractions.js";
import type { TenantMoveFailedError } from "~/api/domain/errors.js";
import type { TenantMoveNotCancelableError } from "~/api/domain/errors.js";
import type { TenantMoveNotFinishedError } from "~/api/domain/errors.js";
import type { TenantMoveNotFoundError } from "~/api/domain/errors.js";
import type { TenantMoveNotLatestError } from "~/api/domain/errors.js";
import type { TenantMoveNotRetryableError } from "~/api/domain/errors.js";
import type { TenantMoveNotStartedError } from "~/api/domain/errors.js";
import type { TenantMovePartFailedError } from "~/api/domain/errors.js";
import type { TenantMovePersistenceError } from "~/api/domain/errors.js";
import type { TenantMoveRunningError } from "~/api/domain/errors.js";
import type { TenantMoveSupersededError } from "~/api/domain/errors.js";
import type { TenantMoveTargetError } from "~/api/domain/errors.js";
import type { TenantNotFoundError } from "~/api/domain/errors.js";
import type { TenantNotMovableError } from "~/api/domain/errors.js";
import type { TenantNotSwitchedError } from "~/api/domain/errors.js";
import type { TooManyTenantMovesRequestedError } from "~/api/domain/errors.js";
import type { TenantMove } from "~/api/domain/TenantMove.js";
import type { TenantMoveRun } from "~/api/domain/TenantMoveTurn.js";
import type { TenantMoveTurn } from "~/api/domain/TenantMoveTurn.js";
import type { TenantMoveRecord } from "~/shared/TenantMoveRecord.js";
import type { GetTenantByIdUseCase } from "../GetTenantById/abstractions.js";
import type { OngoingMove } from "./OngoingMove.js";

/*
 * - `current`: the run may go on with the move.
 * - `outdated`: it may, but what is saved of the move was read a moment too early. Read it again.
 * - `superseded`: it may do nothing more.
 */
type FoundRun = { status: "current"; move: TenantMove } | { status: "outdated" | "superseded" };

export interface ITenantMovesRepository {
    /* The tenant's latest move, or `null` when it was never moved. */
    getLatest(tenantId: string): Promise<Result<TenantMove | null, TenantMovePersistenceError>>;
    /* The latest move of each of these tenants, without the ones that were never moved. */
    listLatest(tenantIds: string[]): Promise<Result<TenantMove[], TenantMovePersistenceError>>;
    /*
     * Makes it the tenant's latest move, instead of `previous`, which is forgotten. `false` when
     * `previous` got further meanwhile, or was replaced: then nothing changes.
     */
    start(
        move: TenantMove,
        previous: TenantMove | null
    ): Promise<Result<boolean, TenantMovePersistenceError>>;
    /* Whether the run may go on never comes from an outdated read. */
    findRun(run: TenantMoveRun): Promise<Result<FoundRun, TenantMovePersistenceError>>;
    /*
     * Replaces the move's turn. `false` when it no longer has the one it was read with: then nothing
     * changes.
     */
    changeTurn(
        move: TenantMove,
        turn: TenantMoveTurn
    ): Promise<Result<boolean, TenantMovePersistenceError>>;
    /* Whether the move still has its turn. Never answers from an outdated read. */
    hasTurn(move: TenantMove): Promise<Result<boolean, TenantMovePersistenceError>>;
    /* Everything but the turn. `false` when the move was forgotten. */
    save(move: TenantMove): Promise<Result<boolean, TenantMovePersistenceError>>;
    /* Ends a running move too. */
    forgetTenant(tenantId: string): Promise<Result<true, TenantMovePersistenceError>>;
}

/* Root's records of the moves of tenants, whichever storage a tenant runs on. */
export const TenantMovesRepository = createAbstraction<ITenantMovesRepository>(
    "TenantManager/TenantMovesRepository"
);

export namespace TenantMovesRepository {
    export type Interface = ITenantMovesRepository;
    export type Error = TenantMovePersistenceError;
    export type Run = FoundRun;
}

export interface ITenantMoveMessages {
    /*
     * Call it after every saved change of a move, with what it was before, or `null` for a new one. Sends
     * in the background, and never fails: what can't be sent is logged.
     */
    moveChanged(before: TenantMove | null, after: TenantMove): void;
    /*
     * Until everything is sent, but only for a few seconds. Call it before the request or the task's run
     * ends: on Lambda nothing goes on in the background after that.
     */
    waitUntilSent(): Promise<void>;
}

/*
 * Tells open pages over the websocket that a move changed: root's pages about all of it, and the pages of
 * the moved tenant about its data sync. The messages only say that something changed.
 */
export const TenantMoveMessages = createAbstraction<ITenantMoveMessages>(
    "TenantManager/TenantMoveMessages"
);

export namespace TenantMoveMessages {
    export type Interface = ITenantMoveMessages;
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

/* Asked after each part of the work. The next run continues from there. */
type ShouldPause = () => boolean;

/* What every part of a move can fail with. */
export interface ITenantMovePartErrors {
    tenantNotFound: TenantNotFoundError;
    /* The run may do nothing more. */
    superseded: TenantMoveSupersededError;
    persistence: TenantMovePersistenceError;
    /* Anything else, such as a storage that can't be reached. */
    failed: TenantMovePartFailedError;
}

export interface ITenantCopyingErrors extends ITenantMovePartErrors {
    preparation: TenantMovePreparation.Error;
    /* What it fails with when something else went wrong is in `failed`. */
    copier: Exclude<TenantCopier.Error, TenantCopyFailedError>;
    model: GetModelUseCase.Error;
}

type TenantCopyingError = ITenantCopyingErrors[keyof ITenantCopyingErrors];

export interface ITenantCopying {
    /*
     * Copies until it's told to pause, which answers `paused`, or everything is copied, compared, and
     * ready for the switch. Fails with what keeps the copy from being used.
     */
    run(
        move: OngoingMove,
        shouldPause: ShouldPause
    ): Promise<Result<"paused" | "ready", TenantCopyingError>>;
}

/* The part of a move before the switch. The tenant runs where it is. */
export const TenantCopying = createAbstraction<ITenantCopying>("TenantManager/TenantCopying");

export namespace TenantCopying {
    export type Interface = ITenantCopying;
    export type Error = TenantCopyingError;
    export type Return = ReturnType<ITenantCopying["run"]>;
}

export interface ITenantSwitchErrors extends ITenantMovePartErrors {
    target: TenantMoveTargetError;
    notSwitched: TenantNotSwitchedError;
    /* It can't be told where the tenant runs. */
    guard: TenantCopyGuard.Error;
}

type TenantSwitchError = ITenantSwitchErrors[keyof ITenantSwitchErrors];

export interface ITenantSwitch {
    /*
     * Makes the tenant run on the new storage, right after everything was copied. From the first change
     * on, the move can no longer be canceled. When it failed for the last time, and the tenant is sure
     * to be where it was, the move goes back to before the switch.
     */
    run(move: OngoingMove): Promise<Result<void, TenantSwitchError>>;
    /*
     * Completes a switch that was interrupted, or finds out that it never happened: then the move goes
     * back to copying.
     */
    resume(move: OngoingMove): Promise<Result<void, TenantSwitchError>>;
}

export const TenantSwitch = createAbstraction<ITenantSwitch>("TenantManager/TenantSwitch");

export namespace TenantSwitch {
    export type Interface = ITenantSwitch;
    export type Error = TenantSwitchError;
    export type Return = ReturnType<ITenantSwitch["run"]>;
}

/*
 * - `paused`: run it again at once.
 * - `waiting`: run it again after this many seconds.
 * - `ended`: the move is finished, or this run may do nothing more.
 */
export type TenantMoveOutcome =
    | { status: "paused" }
    | { status: "waiting"; seconds: number }
    | { status: "ended" };

export interface ITenantCatchingUpErrors extends ITenantMovePartErrors {
    /* What they fail with when something else went wrong is in `failed`. */
    rounds: Exclude<TenantCatchUpRounds.Error, TenantCopyFailedError>;
}

type TenantCatchingUpError = ITenantCatchingUpErrors[keyof ITenantCatchingUpErrors];

export interface ITenantCatchingUp {
    /* At most one round, or a part of it. Fails with what kept it from going on. */
    run(
        move: OngoingMove,
        shouldPause: ShouldPause
    ): Promise<Result<TenantMoveOutcome, TenantCatchingUpError>>;
}

/* The part of a move after the switch. The tenant runs on the new storage. */
export const TenantCatchingUp = createAbstraction<ITenantCatchingUp>(
    "TenantManager/TenantCatchingUp"
);

export namespace TenantCatchingUp {
    export type Interface = ITenantCatchingUp;
    export type Error = TenantCatchingUpError;
    export type Return = ReturnType<ITenantCatchingUp["run"]>;
}

export interface IRunTenantMoveParams {
    run: TenantMoveRun;
    shouldPause: ShouldPause;
}

export interface ITenantMoveRunner {
    /* Goes on with the move until it's told to pause, has to wait, or ends. Saves how it ended. */
    run(params: IRunTenantMoveParams): Promise<Result<TenantMoveOutcome, TenantMoveFailedError>>;
}

/* What the background task of a move does. */
export const TenantMoveRunner = createAbstraction<ITenantMoveRunner>(
    "TenantManager/TenantMoveRunner"
);

export namespace TenantMoveRunner {
    export type Interface = ITenantMoveRunner;
    export type Params = IRunTenantMoveParams;
    export type Outcome = TenantMoveOutcome;
    export type Error = TenantMoveFailedError;
    export type Return = ReturnType<ITenantMoveRunner["run"]>;
}

export const MOVE_TENANT_TASK = "tenantManagerMoveTenant";

export interface MoveTenantTaskInput {
    run: TenantMoveRun;
}

export interface ITenantMoveTaskStarter {
    /* Starts the task that goes on with the move. When it can't, the move is saved as failed. */
    start(move: TenantMove): Promise<Result<void, TenantMoveNotStartedError>>;
}

export const TenantMoveTaskStarter = createAbstraction<ITenantMoveTaskStarter>(
    "TenantManager/TenantMoveTaskStarter"
);

export namespace TenantMoveTaskStarter {
    export type Interface = ITenantMoveTaskStarter;
    export type Return = ReturnType<ITenantMoveTaskStarter["start"]>;
}

export interface IMoveTenantToStorageInput {
    tenantId: string;
    /* The id of the storage to move to. */
    storage: string;
}

export interface IMoveTenantToStorageErrors {
    notAuthorized: NotAuthorizedError;
    entry: GetTenantByIdUseCase.Error;
    notMovable: TenantNotMovableError;
    target: TenantMoveTargetError;
    running: TenantMoveRunningError;
    notFinished: TenantMoveNotFinishedError;
    notStarted: TenantMoveNotStartedError;
    persistence: TenantMovePersistenceError;
}

type MoveTenantToStorageError = IMoveTenantToStorageErrors[keyof IMoveTenantToStorageErrors];

export interface IMoveTenantToStorageUseCase {
    execute(
        input: IMoveTenantToStorageInput
    ): Promise<Result<TenantMoveRecord, MoveTenantToStorageError>>;
}

/*
 * Starts moving a tenant to another storage, in a background task: copies its data, makes the tenant run
 * there, and then carries over what changed meanwhile. The tenant can be used all the time. The old data
 * stays where it was. Not while an earlier move still has something to carry over.
 */
export const MoveTenantToStorageUseCase = createAbstraction<IMoveTenantToStorageUseCase>(
    "TenantManager/MoveTenantToStorageUseCase"
);

export namespace MoveTenantToStorageUseCase {
    export type Interface = IMoveTenantToStorageUseCase;
    export type Input = IMoveTenantToStorageInput;
    export type Error = MoveTenantToStorageError;
    export type Return = ReturnType<IMoveTenantToStorageUseCase["execute"]>;
}

/* The move that the person saw: it must still be the tenant's latest one. */
interface ILatestMoveInput {
    tenantId: string;
    moveId: string;
}

export interface ICancelTenantMoveErrors {
    notAuthorized: NotAuthorizedError;
    notLatest: TenantMoveNotLatestError;
    notCancelable: TenantMoveNotCancelableError;
    persistence: TenantMovePersistenceError;
}

type CancelTenantMoveError = ICancelTenantMoveErrors[keyof ICancelTenantMoveErrors];

export interface ICancelTenantMoveUseCase {
    execute(input: ILatestMoveInput): Promise<Result<TenantMoveRecord, CancelTenantMoveError>>;
}

/* Ends a move before the switch: the tenant stays where it is. Once it's being switched, it's too late. */
export const CancelTenantMoveUseCase = createAbstraction<ICancelTenantMoveUseCase>(
    "TenantManager/CancelTenantMoveUseCase"
);

export namespace CancelTenantMoveUseCase {
    export type Interface = ICancelTenantMoveUseCase;
    export type Input = ILatestMoveInput;
    export type Error = CancelTenantMoveError;
    export type Return = ReturnType<ICancelTenantMoveUseCase["execute"]>;
}

export interface IRetryTenantMoveErrors extends IMoveTenantToStorageErrors {
    notLatest: TenantMoveNotLatestError;
    notRetryable: TenantMoveNotRetryableError;
}

type RetryTenantMoveError = IRetryTenantMoveErrors[keyof IRetryTenantMoveErrors];

export interface IRetryTenantMoveUseCase {
    execute(input: ILatestMoveInput): Promise<Result<TenantMoveRecord, RetryTenantMoveError>>;
}

/*
 * After a failure. When the tenant wasn't switched yet, a new move to the same storage starts. When it
 * was, the same move goes on where it stopped.
 */
export const RetryTenantMoveUseCase = createAbstraction<IRetryTenantMoveUseCase>(
    "TenantManager/RetryTenantMoveUseCase"
);

export namespace RetryTenantMoveUseCase {
    export type Interface = IRetryTenantMoveUseCase;
    export type Input = ILatestMoveInput;
    export type Error = RetryTenantMoveError;
    export type Return = ReturnType<IRetryTenantMoveUseCase["execute"]>;
}

export interface IFollowedTenantMove {
    move: TenantMoveRecord;
    /* How many of the tenant's background tasks wait until what they did on the old storage has arrived. */
    waitingTasks: number;
    /*
     * It goes on catching up at least until then. `null` before its first round after the switch, and
     * once it's finished.
     */
    catchesUpUntil: string | null;
}

export interface IGetTenantMoveErrors {
    notAuthorized: NotAuthorizedError;
    notFound: TenantMoveNotFoundError;
    persistence: TenantMovePersistenceError;
    progress: CatchUpProgressPersistenceError;
}

type GetTenantMoveError = IGetTenantMoveErrors[keyof IGetTenantMoveErrors];

export interface IGetTenantMoveUseCase {
    execute(tenantId: string): Promise<Result<IFollowedTenantMove, GetTenantMoveError>>;
}

/* The latest move of a tenant, for somebody who follows it. */
export const GetTenantMoveUseCase = createAbstraction<IGetTenantMoveUseCase>(
    "TenantManager/GetTenantMoveUseCase"
);

export namespace GetTenantMoveUseCase {
    export type Interface = IGetTenantMoveUseCase;
    export type FollowedMove = IFollowedTenantMove;
    export type Error = GetTenantMoveError;
    export type Return = ReturnType<IGetTenantMoveUseCase["execute"]>;
}

export interface IListTenantMovesInput {
    /* `MAX_TENANTS_PER_MOVES_REQUEST` at most: the tenants a person is looking at, not all there are. */
    tenantIds: string[];
}

export interface IListTenantMovesErrors {
    notAuthorized: NotAuthorizedError;
    tooMany: TooManyTenantMovesRequestedError;
    persistence: TenantMovePersistenceError;
}

type ListTenantMovesError = IListTenantMovesErrors[keyof IListTenantMovesErrors];

export interface IListTenantMovesUseCase {
    execute(
        input: IListTenantMovesInput
    ): Promise<Result<TenantMoveRecord[], ListTenantMovesError>>;
}

/*
 * The latest move of each of the given tenants, for root's Tenant Manager. A tenant that was never moved
 * is left out.
 */
export const ListTenantMovesUseCase = createAbstraction<IListTenantMovesUseCase>(
    "TenantManager/ListTenantMovesUseCase"
);

export namespace ListTenantMovesUseCase {
    export type Interface = IListTenantMovesUseCase;
    export type Input = IListTenantMovesInput;
    export type Error = ListTenantMovesError;
    export type Return = ReturnType<IListTenantMovesUseCase["execute"]>;
}
