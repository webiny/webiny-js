import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ActivityRecordPersistenceError } from "~/api/domain/ActivityRecordPersistenceError.js";
import type { SummaryKind } from "~/api/domain/types.js";
import type { SummarySkipReason } from "~/api/domain/types.js";

/**
 * What the summary job writes back when it settles.
 *
 * A summary and a reason are mutually exclusive in practice, but both are optional: a job that
 * fails records only a reason, and so does the sweep. Either way the transient values are cleared,
 * which is the part that must happen.
 */
export interface ISettleActivitySummaryParams {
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

type IError = ActivityRecordPersistenceError;

/**
 * Store a summary, or the reason there is none, and clear the transient values in the same write.
 * One operation, because the clear is the obligation: a summary stored without the clear would
 * leave content values on a record with nothing left to consume them.
 *
 * Idempotent, never moves the record under the list cursor, and treats a missing record as
 * success: the entry may have been purged while the job ran.
 */
export interface ISettleActivitySummaryUseCase {
    execute(params: ISettleActivitySummaryParams): Promise<Result<void, IError>>;
}

export const SettleActivitySummaryUseCase = createAbstraction<ISettleActivitySummaryUseCase>(
    "ActivityLog/SettleActivitySummaryUseCase"
);

export namespace SettleActivitySummaryUseCase {
    export type Interface = ISettleActivitySummaryUseCase;
    export type Params = ISettleActivitySummaryParams;
    export type Error = IError;
}

export interface ISettleActivitySummaryRepository {
    execute(params: ISettleActivitySummaryParams): Promise<Result<void, IError>>;
}

export const SettleActivitySummaryRepository = createAbstraction<ISettleActivitySummaryRepository>(
    "ActivityLog/SettleActivitySummaryRepository"
);

export namespace SettleActivitySummaryRepository {
    export type Interface = ISettleActivitySummaryRepository;
    export type Params = ISettleActivitySummaryParams;
    export type Error = IError;
}
