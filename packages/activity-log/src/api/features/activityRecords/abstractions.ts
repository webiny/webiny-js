import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import type { ActivityRecordPersistenceError } from "~/api/domain/ActivityRecordPersistenceError.js";
import type { ActivityRecordReadError } from "~/api/domain/ActivityRecordReadError.js";
import type { ActivityRecordInput } from "~/api/domain/types.js";
import type { ActivityTarget } from "~/api/domain/types.js";
import type { SummaryKind } from "~/api/domain/types.js";
import type { SummarySkipReason } from "~/api/domain/types.js";
import type { SummaryValueEntry } from "~/api/domain/types.js";

export interface IActivityRecordsListParams {
    target: ActivityTarget;
    /** Narrow to a single revision, including its suffix. */
    revision?: string;
    /** Narrow to a single actor. */
    actorId?: string;
    limit?: number;
    /** Opaque: minted by the repository, never parsed by a caller. */
    cursor?: string | null;
}

export interface IActivityRecordsListResult {
    /** Newest first. */
    records: ActivityRecord[];
    cursor: string | null;
    hasMore: boolean;
}

/**
 * What the summary job writes back when it settles.
 *
 * A summary and a reason are mutually exclusive in practice, but both are optional: a job that
 * fails records only a reason, and so does the sweep. Either way the transient values are cleared,
 * which is the part that must happen.
 */
export interface IActivityRecordsSettleSummaryParams {
    recordId: string;
    summary?: string;
    /** How the summary was produced. Required alongside one, meaningless without. */
    kind?: SummaryKind;
    reason?: SummarySkipReason;
    /**
     * The run this record belongs to. `null` detaches it, which is what a refused join needs.
     * Omitted leaves membership alone, so the job settling a summary need not know about runs.
     */
    runId?: string | null;
}

export interface IActivityRecordsExtendValuesParams {
    recordId: string;
    /** The run's bundle as it should now stand, already merged by the caller. */
    values: SummaryValueEntry[];
}

export interface IActivityRecordsExtendValuesResult {
    /**
     * Whether the bundle was extended. False when the record has settled or is gone: ordinary
     * outcomes, not errors, but the caller must know, because a save that believes it joined a run
     * and did not is attributed to a sentence that does not describe it.
     */
    extended: boolean;
}

export interface IActivityRecordsStaleValuesParams {
    /** Records whose values were written before this instant are considered abandoned. */
    writtenBefore: string;
    limit?: number;
    /** Where to resume, from a previous call's `cursor`. Opaque, like `list`'s. */
    after?: string | null;
}

export interface IActivityRecordsStaleValuesResult {
    records: ActivityRecord[];
    /**
     * Where the next call resumes, or `null` once the search reached the end of the data.
     *
     * `null` is the only signal that a sweep is finished. A cross-target search has to stop
     * somewhere, and settled records stay in the prefix it already read, so a caller that always
     * restarted would never reach anything past one call's bound.
     */
    cursor: string | null;
}

export interface IActivityRecordsDeletionProgress {
    /** False when records remain and the caller should invoke again. */
    finished: boolean;
    /** How many records this call removed. Zero alongside `finished: false` means no progress. */
    deleted: number;
}

/**
 * Where activity records are kept: the whole storage surface, deliberately narrow.
 *
 * The private CMS model behind it is a known stopgap; a lighter store is expected to replace it.
 * Nothing above this interface may depend on CMS entry semantics or on the model being queryable,
 * which is what makes the swap possible. The conformance suite in the tests is the contract a
 * replacement must pass.
 */
export interface IActivityRecordsRepository {
    /**
     * Append one record. Records are immutable in everything capture writes; settling a summary is
     * the one later addition, and it never alters the account of the change itself.
     */
    append(
        record: ActivityRecordInput
    ): Promise<Result<ActivityRecord, ActivityRecordPersistenceError>>;

    list(
        params: IActivityRecordsListParams
    ): Promise<Result<IActivityRecordsListResult, ActivityRecordReadError>>;

    /**
     * Remove a target's records in a bounded chunk. Idempotent, so a caller that stops part-way
     * can invoke again.
     *
     * Reports progress rather than only success or failure: the background task calling it has to
     * tell finished, more remaining and broken apart, and folding the middle case into either of
     * the others is what makes a cleanup loop spin.
     */
    deleteAllForTarget(
        target: ActivityTarget
    ): Promise<Result<IActivityRecordsDeletionProgress, ActivityRecordPersistenceError>>;

    /**
     * Store a summary, or the reason there is none, and clear the transient values in the same
     * write. One operation, because the clear is the obligation: a summary stored without the clear
     * would leave content values on a record with nothing left to consume them.
     *
     * Any implementation must be idempotent, must not move the record under the list cursor, and
     * must treat a missing record as success: the entry may have been purged while the job ran.
     */
    settleSummary(
        params: IActivityRecordsSettleSummaryParams
    ): Promise<Result<void, ActivityRecordPersistenceError>>;

    /**
     * Replace a pending record's transient values, so a run of saves shares one job.
     *
     * Same requirements as `settleSummary`, plus: it must refuse a record whose summary has already
     * settled, and say whether it refused.
     */
    extendSummaryValues(
        params: IActivityRecordsExtendValuesParams
    ): Promise<Result<IActivityRecordsExtendValuesResult, ActivityRecordPersistenceError>>;

    /**
     * Records still carrying transient values written before a given instant, across every
     * target. Resumable through its cursor, which is a requirement rather than an optimisation:
     * see `IActivityRecordsStaleValuesResult.cursor`.
     */
    findStaleValues(
        params: IActivityRecordsStaleValuesParams
    ): Promise<Result<IActivityRecordsStaleValuesResult, ActivityRecordReadError>>;
}

export const ActivityRecordsRepository = createAbstraction<IActivityRecordsRepository>(
    "ActivityLog/ActivityRecordsRepository"
);

export namespace ActivityRecordsRepository {
    export type Interface = IActivityRecordsRepository;
    export type ListParams = IActivityRecordsListParams;
    export type ListResult = IActivityRecordsListResult;
    export type DeletionProgress = IActivityRecordsDeletionProgress;
    export type SettleSummaryParams = IActivityRecordsSettleSummaryParams;
    export type ExtendValuesParams = IActivityRecordsExtendValuesParams;
    export type ExtendValuesResult = IActivityRecordsExtendValuesResult;
    export type StaleValuesParams = IActivityRecordsStaleValuesParams;
    export type StaleValuesResult = IActivityRecordsStaleValuesResult;
}
