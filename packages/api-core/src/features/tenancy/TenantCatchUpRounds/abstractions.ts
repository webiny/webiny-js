import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CatchUpProgress } from "~/domain/tenancy/CatchUpProgress.js";
import type { CatchUpWait } from "~/domain/tenancy/CatchUpWait.js";
import type { TenantCatchUp } from "~/features/tenancy/TenantCopy/abstractions.js";
import type { TenantCopier } from "~/features/tenancy/TenantCopy/abstractions.js";
import type { TenantCopyGuard } from "~/features/tenancy/TenantCopy/abstractions.js";
import type { Tenant } from "~/types/tenancy.js";
import type { CatchUpProgressPersistenceError } from "./errors.js";
import type { TenantStorageRunsNotReadError } from "./errors.js";

export interface ICatchUpProgressRepository {
    /* `null` when the tenant isn't being moved, or has everything. */
    get(tenantId: string): Promise<Result<CatchUpProgress | null, CatchUpProgressPersistenceError>>;
    /* Makes it the tenant's current move. */
    begin(
        tenantId: string,
        progress: CatchUpProgress
    ): Promise<Result<void, CatchUpProgressPersistenceError>>;
    /* Fails once the move was forgotten. */
    save(progress: CatchUpProgress): Promise<Result<void, CatchUpProgressPersistenceError>>;
    /* `workId` is unique among everything that can wait. */
    getWait(
        progress: CatchUpProgress,
        workId: string
    ): Promise<Result<CatchUpWait | null, CatchUpProgressPersistenceError>>;
    saveWait(
        progress: CatchUpProgress,
        workId: string,
        wait: CatchUpWait
    ): Promise<Result<void, CatchUpProgressPersistenceError>>;
    /* How much of the tenant's work from the old storage waits for a later round. */
    countWaiting(
        progress: CatchUpProgress
    ): Promise<Result<number, CatchUpProgressPersistenceError>>;
    /* With everything that waits for it. A later move of the tenant isn't touched. Safe to repeat. */
    forget(
        tenantId: string,
        progress: CatchUpProgress
    ): Promise<Result<void, CatchUpProgressPersistenceError>>;
}

/* Root's records of the tenants that catch up, whichever storage a tenant runs on. */
export const CatchUpProgressRepository = createAbstraction<ICatchUpProgressRepository>(
    "Tenancy/CatchUpProgressRepository"
);

export namespace CatchUpProgressRepository {
    export type Interface = ICatchUpProgressRepository;
    export type Error = CatchUpProgressPersistenceError;
}

export interface ITenantStorageRuns {
    /* Whether work of the tenant that started on this storage is still going on. */
    hasActive(
        tenantId: string,
        storage: string
    ): Promise<Result<boolean, TenantStorageRunsNotReadError>>;
}

/*
 * For a host where nothing ends work after a while, as Lambda does: it has to say when nothing can write
 * to a tenant's old storage any more.
 */
export const TenantStorageRuns = createAbstraction<ITenantStorageRuns>("Tenancy/TenantStorageRuns");

export namespace TenantStorageRuns {
    export type Interface = ITenantStorageRuns;
    export type Return = ReturnType<ITenantStorageRuns["hasActive"]>;
}

export interface IBeginCatchUpParams {
    tenantId: string;
    copyId: string;
    /* The ids of the storages. */
    source: string;
    target: string;
}

export interface IRunCatchUpRoundsParams extends Pick<
    TenantCatchUp.Params,
    "tenant" | "copyId" | "batchSize" | "beforeChange"
> {
    tenant: Tenant;
    /* Answer `stop` to end the call there. The next one continues from it. */
    afterBatch?(): Promise<TenantCopier.Decision>;
}

interface ICatchUpRoundReport extends TenantCatchUp.Report {
    /* What was on the old storage by then is on the new one now. */
    startedOn: string;
    finishedOn: string;
}

/*
 * - `paused`: it was told to. Call it again at once.
 * - `waiting`: call it again after this many seconds, for the next round.
 * - `finished`: the new storage has everything, and nothing waits any more.
 *
 * `report` is of the round that this call finished, if it did.
 */
export type CatchUpRoundsOutcome =
    | { status: "paused" }
    | { status: "waiting"; seconds: number; report: ICatchUpRoundReport | null }
    | { status: "finished"; report: ICatchUpRoundReport | null };

export interface ITenantCatchUpRoundsErrors {
    guard: TenantCopyGuard.Error;
    round: TenantCatchUp.Error;
    runs: TenantStorageRunsNotReadError;
    persistence: CatchUpProgressPersistenceError;
}

type TenantCatchUpRoundsError = ITenantCatchUpRoundsErrors[keyof ITenantCatchUpRoundsErrors];

export interface ITenantCatchUpRounds {
    /*
     * Right before the tenant's record names the new storage: whatever runs there from then on finds that
     * it can lack data. It changes nothing for a tenant that isn't switched after all.
     */
    begin(params: IBeginCatchUpParams): Promise<Result<void, CatchUpProgressPersistenceError>>;
    /*
     * At most one round after the switch, or a part of it. After an error, the work that waits goes on
     * waiting, and another call continues. Make the first call right after the switch: until the first
     * round starts, the tenant's new tasks wait too.
     */
    run(
        params: IRunCatchUpRoundsParams
    ): Promise<Result<CatchUpRoundsOutcome, TenantCatchUpRoundsError>>;
}

/*
 * Repeats the rounds of `TenantCatchUp` until nothing can write to the old storage any more and a round
 * has found nothing new. Remembers how far it got, for the tenant's background tasks and scheduled
 * actions: they wait for what they need.
 */
export const TenantCatchUpRounds = createAbstraction<ITenantCatchUpRounds>(
    "Tenancy/TenantCatchUpRounds"
);

export namespace TenantCatchUpRounds {
    export type Interface = ITenantCatchUpRounds;
    export type BeginParams = IBeginCatchUpParams;
    export type RunParams = IRunCatchUpRoundsParams;
    export type Outcome = CatchUpRoundsOutcome;
    export type RoundReport = ICatchUpRoundReport;
    export type Error = TenantCatchUpRoundsError;
    export type Return = ReturnType<ITenantCatchUpRounds["run"]>;
}
