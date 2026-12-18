import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ActivityRecordPersistenceError } from "~/api/domain/ActivityRecordPersistenceError.js";
import type { SummaryValueEntry } from "~/api/domain/types.js";

export interface IExtendActivitySummaryValuesParams {
    recordId: string;
    /** The run's bundle as it should now stand, already merged by the caller. */
    values: SummaryValueEntry[];
}

export interface IExtendActivitySummaryValuesOutput {
    /**
     * Whether the bundle was extended. False when the record has settled or is gone: ordinary
     * outcomes, not errors, but the caller must know, because a save that believes it joined a run
     * and did not is attributed to a sentence that does not describe it.
     */
    extended: boolean;
}

type IError = ActivityRecordPersistenceError;

/**
 * Replace a pending record's transient values, so a run of saves shares one job.
 *
 * Same requirements as settling a summary, plus: it must refuse a record whose summary has already
 * settled, and say whether it refused.
 */
export interface IExtendActivitySummaryValuesUseCase {
    execute(
        params: IExtendActivitySummaryValuesParams
    ): Promise<Result<IExtendActivitySummaryValuesOutput, IError>>;
}

export const ExtendActivitySummaryValuesUseCase =
    createAbstraction<IExtendActivitySummaryValuesUseCase>(
        "ActivityLog/ExtendActivitySummaryValuesUseCase"
    );

export namespace ExtendActivitySummaryValuesUseCase {
    export type Interface = IExtendActivitySummaryValuesUseCase;
    export type Params = IExtendActivitySummaryValuesParams;
    export type Output = IExtendActivitySummaryValuesOutput;
    export type Error = IError;
}

export interface IExtendActivitySummaryValuesRepository {
    execute(
        params: IExtendActivitySummaryValuesParams
    ): Promise<Result<IExtendActivitySummaryValuesOutput, IError>>;
}

export const ExtendActivitySummaryValuesRepository =
    createAbstraction<IExtendActivitySummaryValuesRepository>(
        "ActivityLog/ExtendActivitySummaryValuesRepository"
    );

export namespace ExtendActivitySummaryValuesRepository {
    export type Interface = IExtendActivitySummaryValuesRepository;
    export type Params = IExtendActivitySummaryValuesParams;
    export type Output = IExtendActivitySummaryValuesOutput;
    export type Error = IError;
}
