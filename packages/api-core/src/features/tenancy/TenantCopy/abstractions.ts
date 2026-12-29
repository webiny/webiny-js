import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { PipelineRunner } from "@webiny/data-pipeline";
import type { TenantCatchUpTargetNotInUseError } from "./errors.js";
import type { TenantCopyAccessNotRefreshedError } from "./errors.js";
import type { TenantCopyCheckpointNotUsableError } from "./errors.js";
import type { TenantCopyConflictsError } from "./errors.js";
import type { TenantCopyDiffersError } from "./errors.js";
import type { TenantCopyFailedError } from "./errors.js";
import type { TenantCopyNotCurrentError } from "./errors.js";
import type { TenantCopySourceNotSupportedError } from "./errors.js";
import type { TenantCopyTargetInUseError } from "./errors.js";
import type { TenantCopyTargetNotSupportedError } from "./errors.js";
import type { TenantCopyTenantNotFoundError } from "./errors.js";
import type { CatchUpChangesData } from "~/domain/tenancy/CatchUpChanges.js";
import type { CatchUpConflictData } from "~/domain/tenancy/CatchUpConflict.js";
import type { CatchUpConflictSummary } from "~/domain/tenancy/CatchUpConflict.js";
import type { TenantCopyAccessPlaceData } from "~/domain/tenancy/TenantCopyAccessPlace.js";
import type { TenantDataConflict } from "~/domain/tenancy/TenantDataConflict.js";
import type { TenantDataCountsData } from "~/domain/tenancy/TenantDataCounts.js";
import type { TenantDataTotalData } from "~/domain/tenancy/TenantDataTotals.js";
import type { TenantDataDifference } from "~/domain/tenancy/TenantDataDifference.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import type { TenantDataPage } from "~/domain/tenancy/TenantDataPage.js";
import type { TenantDataPageParams } from "~/domain/tenancy/TenantDataPage.js";
import type { TenantDataRecord } from "~/domain/tenancy/TenantDataRecord.js";
import type { UnrecognisedRecordsData } from "~/domain/tenancy/UnrecognisedRecords.js";
import type { Tenant } from "~/types/tenancy.js";

type TenantDataCheckParams = Pick<TenantDataPageParams, "after" | "now">;

type TenantDataCountParams = Pick<TenantDataPageParams, "after" | "now">;

interface ITenantDataCountResult {
    /* `null` when it can't be told without reading as much as the copy does. */
    count: number | null;
    /* Where the next part starts, or `null` after the last one. */
    next: string | null;
}

interface ITenantDataFindParams extends Pick<TenantDataPageParams, "now"> {
    keys: string[];
}

/*
 * Reads one kind of the scope's tenant's data, as it's stored. Registered in the scopes of a storage
 * that tenants can move away from.
 */
export interface ITenantDataReader<TData = unknown> {
    readonly kind: TenantDataKind;
    /*
     * `after` is the cursor of any record, or the `next` of a page: it reads what comes after that, so a
     * copy that stopped can continue in another process. A page without records isn't the last one if it
     * has a `next`.
     */
    read(params: TenantDataPageParams): Promise<TenantDataPage<TData>>;
    /*
     * Looks up records by their key, and leaves out the ones that are gone. Not through an index that
     * can be a moment behind the records: it decides whether a record was deleted.
     */
    find(params: ITenantDataFindParams): Promise<TenantDataRecord<TData>[]>;
    /*
     * The records that `read` answers with, but only with the values that the kind's conflict finder
     * compares. For a kind that can have a lot, or whose records take long to read. The reader decides
     * how many are in a page. Not used for a kind with unique fields, which is read whole.
     */
    readForCheck?(params: TenantDataCheckParams): Promise<TenantDataPage<Partial<TData>>>;
    /*
     * How many records `read` will answer with, or a part of it, so that a person can see how far a copy
     * is. It may be off by the ones that are skipped. For a kind whose records take long to read:
     * without it, they are read only to be counted. Not used for a kind that is checked for conflicts,
     * because the check lists all of them.
     */
    count?(params: TenantDataCountParams): Promise<ITenantDataCountResult>;
}

export const TenantDataReader = createAbstraction<ITenantDataReader<any>>(
    "Tenancy/TenantDataReader"
);

export namespace TenantDataReader {
    export type Interface<TData = unknown> = ITenantDataReader<TData>;
    export type Params = TenantDataPageParams;
    export type Page<TData = unknown> = TenantDataPage<TData>;
    export type FindParams = ITenantDataFindParams;
    export type CheckParams = TenantDataCheckParams;
    export type CountParams = TenantDataCountParams;
    export type CountResult = ITenantDataCountResult;
}

interface ITenantDataClearResult {
    /* There is more to delete: call it again. */
    hasMore: boolean;
}

interface ITenantDataWriteParams<TData> {
    /* The move they belong to. Nothing is written once another one has started. */
    copyId: string;
    records: TenantDataRecord<TData>[];
}

type TenantDataVerifyParams = Pick<TenantDataPageParams, "after" | "limit">;

interface ITenantDataVerifyResult {
    /* The type of every record of this part that is as it was written. */
    types: string[];
    differences: TenantDataDifference[];
    /* Where the next part starts, or `null` after the last one. */
    next: string | null;
}

interface ITenantDataUnseenParams extends Pick<TenantDataPageParams, "after" | "limit"> {
    round: number;
}

interface ITenantDataCatchUpParams<TData> {
    copyId: string;
    round: number;
    /* What the old storage has. */
    records: TenantDataRecord<TData>[];
    /* The keys of records that the old storage no longer has. */
    goneKeys: string[];
    /* What `findNeeded` asked for and the old storage doesn't have. */
    absentKeys: string[];
    /*
     * Whether a gone record that something here still needs is a conflict, and one that would be inside
     * itself, with what is in it, and one with a value that the round could still free. If not,
     * `listUnseen` has it for a later call: what is in its way can be gone then.
     */
    isLastPass: boolean;
    now: Date;
}

interface ITenantDataFollowUpParams {
    copyId: string;
    round: number;
    /* The `next` of the call before, or `null` for the first one. */
    after: string | null;
}

/*
 * Writes one kind of the scope's tenant's data. Registered in the scopes of a storage that tenants can
 * move to. No business rules run and no events are published.
 *
 * With every record it writes, in the same transaction, it notes a fingerprint of what the storage has
 * for it then. That's how a later round can tell what was changed since, and where.
 */
export interface ITenantDataWriter<TData = unknown> {
    readonly kind: TenantDataKind;
    /*
     * Deletes the tenant's data of this kind, or a part of it when there is a lot: a copy can stop
     * between two calls, so each one must be short.
     */
    clear(): Promise<ITenantDataClearResult>;
    /*
     * Replaces the tenant's records that are already there: a copy that crashed writes its last batch
     * again. Never another tenant's.
     */
    write(params: ITenantDataWriteParams<TData>): Promise<void>;
    /*
     * Reads what is stored, and compares it with the fingerprints. At most `limit` records at a time,
     * and fewer when they take long to read: a copy can only stop between two calls.
     */
    verify(params: TenantDataVerifyParams): Promise<ITenantDataVerifyResult>;
    /*
     * Carries over what was changed on the old storage since it was last read: compares the records with
     * their fingerprints, and changes only the ones that this storage still has as the move wrote them.
     * They're compared and changed in one transaction, with their rows locked, because the tenant can be
     * running here. What was changed on both storages stays as it is, and is noted as a conflict. Safe to
     * repeat.
     *
     * A kind with unique fields comes whole, in one call, so that records can swap their values.
     */
    catchUp(params: ITenantDataCatchUpParams<TData>): Promise<void>;
    /* The keys of the records that the old storage had, and that the round hasn't come across yet. */
    listUnseen(params: ITenantDataUnseenParams): Promise<string[]>;
    /*
     * For a kind whose records need each other: the keys of what these need and that isn't here, such as
     * the folder of an entry. Also of what is here and can't stay as it is next to them: when two folders
     * swapped places, the other one, and a group with the slug of a new one. `write` and `catchUp` then
     * get them too.
     */
    findNeeded?(records: TenantDataRecord<TData>[]): Promise<string[]>;
    /* The other way around: the keys of the records here that need one of these. */
    findDependants?(keys: string[]): Promise<string[]>;
    /*
     * What the round's changes to this kind mean for the other data on this storage, whoever wrote it.
     * Runs at the end of a round, one short part at a time. Safe to repeat.
     */
    followUp?(params: ITenantDataFollowUpParams): Promise<{ next: string | null }>;
}

export const TenantDataWriter = createAbstraction<ITenantDataWriter<any>>(
    "Tenancy/TenantDataWriter"
);

export namespace TenantDataWriter {
    export type Interface<TData = unknown> = ITenantDataWriter<TData>;
    export type Record<TData = unknown> = TenantDataRecord<TData>;
    export type ClearResult = ITenantDataClearResult;
    export type WriteParams<TData = unknown> = ITenantDataWriteParams<TData>;
    export type VerifyParams = TenantDataVerifyParams;
    export type VerifyResult = ITenantDataVerifyResult;
    export type CatchUpParams<TData = unknown> = ITenantDataCatchUpParams<TData>;
    export type UnseenParams = ITenantDataUnseenParams;
    export type FollowUpParams = ITenantDataFollowUpParams;
    export type FollowUpResult = Awaited<ReturnType<NonNullable<ITenantDataWriter["followUp"]>>>;
}

interface ITenantCopyLedgerSummary {
    changes: CatchUpChangesData;
    /* Of all rounds: a conflict stays until its record is changed on the old storage once more. */
    conflictCount: number;
    /* The first ones, by kind and key. */
    conflicts: CatchUpConflictSummary[];
}

/*
 * What the target of a move remembers about it: whose copy the tenant's data there is, and the
 * fingerprints. Registered next to the writers.
 */
export interface ITenantCopyLedger {
    /*
     * Makes this the only move that may write, and forgets what an earlier one left. There can be more
     * to forget: call it again.
     */
    open(copyId: string): Promise<ITenantDataClearResult>;
    /* The number of a new round. Fails when another move has started, or this one has ended. */
    startRound(copyId: string): Promise<number>;
    summarise(params: { round: number; maxConflicts: number }): Promise<ITenantCopyLedgerSummary>;
    /* Forgets the move, or a part of it: then there's more. Does nothing when another one has started. */
    close(copyId: string): Promise<ITenantDataClearResult>;
}

export const TenantCopyLedger = createAbstraction<ITenantCopyLedger>("Tenancy/TenantCopyLedger");

export namespace TenantCopyLedger {
    export type Interface = ITenantCopyLedger;
    export type Summary = ITenantCopyLedgerSummary;
}

/*
 * For a kind that has values no two tenants on a storage can share. Registered with its writer, next to
 * the unique fields that the kind itself has within a tenant.
 */
export interface ITenantDataConflictFinder<TData = unknown> {
    readonly kind: TenantDataKind;
    /* The records with a value that another tenant's data has here. Writes nothing. */
    find(records: TenantDataRecord<TData>[]): Promise<TenantDataConflict[]>;
}

export const TenantDataConflictFinder = createAbstraction<ITenantDataConflictFinder<any>>(
    "Tenancy/TenantDataConflictFinder"
);

export namespace TenantDataConflictFinder {
    export type Interface<TData = unknown> = ITenantDataConflictFinder<TData>;
    export type Record<TData = unknown> = TenantDataRecord<TData>;
}

interface IUnrecognisedRecordsPage {
    keys: string[];
    /* Where the next page starts, or `null` after the last one. */
    next: string | null;
}

/*
 * Finds what the scope's tenant has on a storage without a fixed layout that no reader reads, such as a
 * project's own records.
 */
export interface IUnrecognisedRecordsFinder {
    /*
     * One page of them. `after` is the `next` of the page before, or `null` for the first one, so a copy
     * can continue in another process. A page can have none and still not be the last one.
     */
    find(after: string | null): Promise<IUnrecognisedRecordsPage>;
}

export const UnrecognisedRecordsFinder = createAbstraction<IUnrecognisedRecordsFinder>(
    "Tenancy/UnrecognisedRecordsFinder"
);

export namespace UnrecognisedRecordsFinder {
    export type Interface = IUnrecognisedRecordsFinder;
    export type Page = IUnrecognisedRecordsPage;
}

/* Data the storage works out from a kind of data. Rebuilt once all of that kind is written. */
export interface IDerivedTenantData {
    readonly from: TenantDataKind;
    /* Replaces what is there. Safe to repeat. */
    rebuild(): Promise<void>;
}

export const DerivedTenantData = createAbstraction<IDerivedTenantData>("Tenancy/DerivedTenantData");

export namespace DerivedTenantData {
    export type Interface = IDerivedTenantData;
}

export interface ITenantCopyGuardErrors {
    targetInUse: TenantCopyTargetInUseError;
    targetNotInUse: TenantCatchUpTargetNotInUseError;
    tenantNotFound: TenantCopyTenantNotFoundError;
}

type TenantCopyGuardError = ITenantCopyGuardErrors[keyof ITenantCopyGuardErrors];

/* Runs right before a move changes anything on its target. It reads the tenant's record anew. */
export interface ITenantCopyGuard {
    /* Before the switch, when a copy may delete and replace. Fails once the tenant runs there. */
    assertNotInUse(tenantId: string, storage: string): Promise<Result<void, TenantCopyGuardError>>;
    /* After the switch, when only `TenantDataWriter.catchUp` may run. Fails when it runs elsewhere. */
    assertInUse(tenantId: string, storage: string): Promise<Result<void, TenantCopyGuardError>>;
}

export const TenantCopyGuard = createAbstraction<ITenantCopyGuard>("Tenancy/TenantCopyGuard");

export namespace TenantCopyGuard {
    export type Interface = ITenantCopyGuard;
    export type Error = TenantCopyGuardError;
    export type Return = ReturnType<ITenantCopyGuard["assertNotInUse"]>;
}

/* A place between two pages of the tenant's data. */
export interface ITenantDataPlace {
    kind: string;
    after: string | null;
}

/* `at` is `null` when the stage hasn't started. */
export interface ITenantCopyCountPlace {
    at: ITenantDataPlace | null;
    /* So far. */
    totals: TenantDataTotalData[];
}

export interface ITenantCopyVerifyPlace {
    /* `null` when it hasn't started. */
    at: ITenantDataPlace | null;
    /* So far. */
    counts: TenantDataCountsData;
}

/* The report so far. */
export interface ITenantCopyReportPlace {
    after: string | null;
    counts: TenantDataCountsData;
    unrecognised: UnrecognisedRecordsData;
}

/* `null` when the stage hasn't started. */
type StagePlace =
    | { stage: "check"; place: ITenantDataPlace | null }
    | { stage: "count"; place: ITenantDataPlace | null }
    | { stage: "copy"; place: PipelineRunner.Checkpoint | null }
    | { stage: "verify"; place: ITenantCopyVerifyPlace | null }
    | { stage: "report"; place: ITenantCopyReportPlace }
    | { stage: "access"; place: TenantCopyAccessPlaceData };

/* Where a copy is, as plain JSON: `copy({ from })` continues from it, in any process. */
export type ITenantCopyCheckpoint = StagePlace & {
    stats: PipelineRunner.RunResult["stats"];
    /*
     * What there is to copy, counted during the check and right after it. `TenantCopyProgress` compares
     * it with `stats`.
     */
    totals: TenantDataTotalData[];
};

interface ITenantCopyReport {
    /* What was copied. A type of content entry that isn't a model's id is a model that no longer exists. */
    counts: TenantDataCountsData;
    /* The tenant has them on its storage, and they aren't in the copy. */
    unrecognised: UnrecognisedRecordsData;
}

interface ITenantCopyResult {
    /* Where the copy stopped, or `null` when it's finished. */
    checkpoint: ITenantCopyCheckpoint | null;
    /* The records of the whole copy, the calls before `from` included. */
    stats: PipelineRunner.RunResult["stats"];
    /* `null` until the copy is finished. */
    report: ITenantCopyReport | null;
}

interface ITenantMoveParams {
    tenant: Tenant;
    /* The ids of the storages. */
    source: string;
    target: string;
    /* The same for everything that one move does. Another copy of the tenant has another one. */
    copyId: string;
}

interface ITenantCopyParams extends ITenantMoveParams {
    /* Where an earlier call stopped. Without it, the copy starts over and replaces what is there. */
    from?: ITenantCopyCheckpoint;
    /* Records per batch. */
    batchSize?: number;
    /* A batch is written earlier once its records are this large. One record can be larger. */
    maxBatchBytes?: number;
    /*
     * Runs each time before the target is changed. Throw to end the copy there: `copy` then fails with a
     * `TenantCopyFailedError` that has the error in its data.
     */
    beforeChange?(): Promise<void>;
    /* Save the checkpoint here, and answer `stop` to end the call there. */
    afterBatch?(checkpoint: ITenantCopyCheckpoint): Promise<PipelineRunner.Decision>;
}

export interface ITenantCopierErrors {
    sourceNotSupported: TenantCopySourceNotSupportedError;
    targetNotSupported: TenantCopyTargetNotSupportedError;
    targetInUse: TenantCopyTargetInUseError;
    tenantNotFound: TenantCopyTenantNotFoundError;
    /* The target would refuse some of the data. Nothing was changed there. */
    conflicts: TenantCopyConflictsError;
    /* What is on the target isn't what was copied there. Only a new copy can fix it. */
    differs: TenantCopyDiffersError;
    /* Users, roles or keys were changed during the copy, and the target refuses the change. */
    accessNotRefreshed: TenantCopyAccessNotRefreshedError;
    /* Another copy to the target has started. */
    notCurrent: TenantCopyNotCurrentError;
    /* `from` names something the storages can no longer copy. Only a new copy can fix it. */
    checkpointNotUsable: TenantCopyCheckpointNotUsableError;
    /* Anything else. The copy can continue from the last checkpoint that `afterBatch` got. */
    failed: TenantCopyFailedError;
}

type TenantCopierError = ITenantCopierErrors[keyof ITenantCopierErrors];

export interface ITenantCopier {
    copy(params: ITenantCopyParams): Promise<Result<ITenantCopyResult, TenantCopierError>>;
}

/*
 * Copies a tenant's data to another storage: checks that the target can take it, replaces an earlier
 * copy, compares the content of every record there with what was copied, and looks for what no reader
 * recognised. Last, it brings users, roles and everything else that decides who has access up to date.
 * A finished copy is a verified one. The tenant's record, and so where it runs, stays as it is.
 */
export const TenantCopier = createAbstraction<ITenantCopier>("Tenancy/TenantCopier");

export namespace TenantCopier {
    export type Interface = ITenantCopier;
    export type Params = ITenantCopyParams;
    export type Checkpoint = ITenantCopyCheckpoint;
    export type Decision = PipelineRunner.Decision;
    export type Report = ITenantCopyReport;
    export type RunResult = ITenantCopyResult;
    export type Error = TenantCopierError;
    export type Return = ReturnType<ITenantCopier["copy"]>;
}

/* Where a round is, as plain JSON. */
export interface ITenantCatchUpCheckpoint {
    round: number;
    /*
     * - `changes`: reads the old storage, and carries over what was added or changed.
     * - `deletions`: looks for the records that it didn't come across, and deletes what is gone.
     * - `leftovers`: the same for what was still needed then, such as a folder before its files.
     * - `followUp`: brings what depends on the changes up to date.
     */
    phase: "changes" | "deletions" | "leftovers" | "followUp";
    /* `null` when the phase hasn't started. */
    place: ITenantDataPlace | null;
}

interface ITenantCatchUpReport {
    round: number;
    /* What the round carried over. A kind without changes is left out. */
    changes: CatchUpChangesData;
    /* All that the new storage has a version of its own of, from every round. */
    conflicts: { count: number; first: CatchUpConflictData[] };
}

interface ITenantCatchUpResult {
    /* Where the round stopped, or `null` when it's finished. */
    checkpoint: ITenantCatchUpCheckpoint | null;
    /* `null` until the round is finished. */
    report: ITenantCatchUpReport | null;
}

interface ITenantCatchUpParams
    extends
        ITenantMoveParams,
        Pick<ITenantCopyParams, "batchSize" | "maxBatchBytes" | "beforeChange"> {
    /* Where an earlier call stopped. Without it, a new round starts. */
    from?: ITenantCatchUpCheckpoint;
    /* Save the checkpoint here, and answer `stop` to end the call there. */
    afterBatch?(checkpoint: ITenantCatchUpCheckpoint): Promise<PipelineRunner.Decision>;
}

type ITenantCatchUpFinishParams = Omit<ITenantMoveParams, "source">;

export interface ITenantCatchUpErrors {
    sourceNotSupported: TenantCopySourceNotSupportedError;
    targetNotSupported: TenantCopyTargetNotSupportedError;
    /* The tenant doesn't run on the target. */
    targetNotInUse: TenantCatchUpTargetNotInUseError;
    tenantNotFound: TenantCopyTenantNotFoundError;
    /* The tenant's data on the target isn't from this move, or the move has ended. */
    notCurrent: TenantCopyNotCurrentError;
    /* `from` names something the storages can no longer copy. A new round can still run. */
    checkpointNotUsable: TenantCopyCheckpointNotUsableError;
    /* Anything else. The round can continue from the last checkpoint that `afterBatch` got. */
    failed: TenantCopyFailedError;
}

type TenantCatchUpError = ITenantCatchUpErrors[keyof ITenantCatchUpErrors];

export interface ITenantCatchUp {
    /*
     * One round: reads all of the tenant's data on the old storage, and carries over what was added,
     * changed or deleted there since the copy, or since the round before.
     */
    runRound(
        params: ITenantCatchUpParams
    ): Promise<Result<ITenantCatchUpResult, TenantCatchUpError>>;
    /* Ends the move: deletes the fingerprints. No round can run after it. Safe to repeat. */
    finish(params: ITenantCatchUpFinishParams): Promise<Result<void, TenantCatchUpError>>;
}

/*
 * Brings a tenant's new storage up to date with its old one, after the tenant was switched: what was
 * changed during the copy, and what still wrote to the old storage after the switch. The tenant is used
 * meanwhile, so a record that was changed on the new storage too stays as it is there.
 */
export const TenantCatchUp = createAbstraction<ITenantCatchUp>("Tenancy/TenantCatchUp");

export namespace TenantCatchUp {
    export type Interface = ITenantCatchUp;
    export type Params = ITenantCatchUpParams;
    export type FinishParams = ITenantCatchUpFinishParams;
    export type Checkpoint = ITenantCatchUpCheckpoint;
    export type Report = ITenantCatchUpReport;
    export type RunResult = ITenantCatchUpResult;
    export type Error = TenantCatchUpError;
    export type Return = ReturnType<ITenantCatchUp["runRound"]>;
}
