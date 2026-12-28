import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { PipelineRunner } from "@webiny/data-pipeline";
import type { TenantCopyCheckpointNotUsableError } from "./errors.js";
import type { TenantCopyConflictsError } from "./errors.js";
import type { TenantCopyDiffersError } from "./errors.js";
import type { TenantCopyFailedError } from "./errors.js";
import type { TenantCopySourceNotSupportedError } from "./errors.js";
import type { TenantCopyTargetInUseError } from "./errors.js";
import type { TenantCopyTargetNotSupportedError } from "./errors.js";
import type { TenantCopyTenantNotFoundError } from "./errors.js";
import type { TenantDataConflict } from "~/domain/tenancy/TenantDataConflict.js";
import type { TenantDataCountsData } from "~/domain/tenancy/TenantDataCounts.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import type { TenantDataPage } from "~/domain/tenancy/TenantDataPage.js";
import type { TenantDataPageParams } from "~/domain/tenancy/TenantDataPage.js";
import type { TenantDataRecord } from "~/domain/tenancy/TenantDataRecord.js";
import type { UnrecognisedRecordsData } from "~/domain/tenancy/UnrecognisedRecords.js";
import type { Tenant } from "~/types/tenancy.js";

type TenantDataCountParams = Pick<TenantDataPageParams, "after" | "limit" | "now">;

interface ITenantDataCountResult {
    /* The items of this part, by the `type` of their records. */
    counts: Record<string, number>;
    /* Where the next part starts, or `null` after the last one. */
    next: string | null;
}

type TenantDataCheckParams = Pick<TenantDataPageParams, "after" | "now">;

/*
 * Reads one kind of the scope's tenant's data, as it's stored. Registered in the scopes of a storage
 * that tenants can move away from.
 */
export interface ITenantDataReader<TData = unknown> {
    readonly kind: TenantDataKind;
    /*
     * `after` is the cursor of any record, or the `next` of a page: it reads what comes after that, so a
     * copy that stopped can continue in another process. A page without records isn't the last one if it
     * has a `next`. A kind with unique fields is also read whole, in one page without limits.
     */
    read(params: TenantDataPageParams): Promise<TenantDataPage<TData>>;
    /*
     * Counts what `read` answers with, without the skipped records. For a kind that can have a lot, or
     * whose records take long to read: without it, all of them are read once more to count them. `after`
     * is the `next` of the call before. A copy can stop between two calls, so each one must be short,
     * but it can count more or less than `limit` records.
     */
    count?(params: TenantDataCountParams): Promise<ITenantDataCountResult>;
    /*
     * For a kind whose count would take as much reading as the copy did: the number of records that were
     * copied is its count. What changes in the source after it was copied then goes unnoticed. Only for
     * a kind whose records are one stored item each.
     */
    readonly isCountedByCopy?: boolean;
    /*
     * The records that `read` answers with, but only with the values that the kind's conflict finder
     * compares. For a kind that can have a lot, or whose records take long to read. The reader decides
     * how many are in a page. Not used for a kind with unique fields, which is read whole.
     */
    readForCheck?(params: TenantDataCheckParams): Promise<TenantDataPage<Partial<TData>>>;
}

export const TenantDataReader = createAbstraction<ITenantDataReader<any>>(
    "Tenancy/TenantDataReader"
);

export namespace TenantDataReader {
    export type Interface<TData = unknown> = ITenantDataReader<TData>;
    export type Params = TenantDataPageParams;
    export type Page<TData = unknown> = TenantDataPage<TData>;
    export type CountParams = TenantDataCountParams;
    export type CountResult = ITenantDataCountResult;
    export type CheckParams = TenantDataCheckParams;
}

interface ITenantDataClearResult {
    /* There is more to delete: call it again. */
    hasMore: boolean;
}

/*
 * Writes one kind of the scope's tenant's data. Registered in the scopes of a storage that tenants can
 * move to. No business rules run and no events are published.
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
    write(records: TenantDataRecord<TData>[]): Promise<void>;
    /*
     * Counts the stored items, without the ones that have expired by `now`. A kind that can have a lot,
     * or whose items take long to read, counts `limit` records at a time: a copy can stop between two
     * calls, so each one must be short. `after` is the `next` of the call before.
     */
    count(params: TenantDataCountParams): Promise<ITenantDataCountResult>;
}

export const TenantDataWriter = createAbstraction<ITenantDataWriter<any>>(
    "Tenancy/TenantDataWriter"
);

export namespace TenantDataWriter {
    export type Interface<TData = unknown> = ITenantDataWriter<TData>;
    export type Record<TData = unknown> = TenantDataRecord<TData>;
    export type ClearResult = ITenantDataClearResult;
    export type CountParams = TenantDataCountParams;
    export type CountResult = ITenantDataCountResult;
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
    tenantNotFound: TenantCopyTenantNotFoundError;
}

type TenantCopyGuardError = ITenantCopyGuardErrors[keyof ITenantCopyGuardErrors];

/* Runs right before a copy deletes or replaces anything. */
export interface ITenantCopyGuard {
    /* Fails when the tenant's record names the storage. */
    assertNotInUse(tenantId: string, storage: string): Promise<Result<void, TenantCopyGuardError>>;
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

/* The source is counted first, and then the target. */
export interface ITenantDataCountPlace {
    side: "source" | "target";
    /* `null` when that side's count hasn't started. */
    at: ITenantDataPlace | null;
    /* So far. */
    counts: { source: TenantDataCountsData; target: TenantDataCountsData };
    /* What has expired by then doesn't count on either side. */
    now: string;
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
    | { stage: "copy"; place: PipelineRunner.Checkpoint | null }
    | { stage: "verify"; place: ITenantDataCountPlace | null }
    | { stage: "report"; place: ITenantCopyReportPlace };

/* Where a copy is, as plain JSON: `copy({ from })` continues from it, in any process. */
export type ITenantCopyCheckpoint = StagePlace & { stats: PipelineRunner.RunResult["stats"] };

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

interface ITenantCopyParams {
    tenant: Tenant;
    /* The ids of the storages. */
    source: string;
    target: string;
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
    /* Everything was copied, but the counts of both sides differ. Only a new copy can fix it. */
    differs: TenantCopyDiffersError;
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
 * copy, counts both sides, and then looks for what no reader recognised. A finished copy is a verified
 * one. The tenant's record, and so where it runs, stays as it is.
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
