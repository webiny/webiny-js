import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import type { ActivityRecordReadError } from "~/api/domain/ActivityRecordReadError.js";

export interface IFindStaleActivityRecordsParams {
    /** Records whose values were written before this instant are considered abandoned. */
    writtenBefore: string;
    limit?: number;
    /** Where to resume, from a previous call's `cursor`. Opaque, like a list's. */
    after?: string | null;
}

export interface IFindStaleActivityRecordsOutput {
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

type IError = ActivityRecordReadError;

/**
 * Records still carrying transient values written before a given instant, across every target.
 * Resumable through its cursor, which is a requirement rather than an optimisation: see
 * `IFindStaleActivityRecordsOutput.cursor`.
 */
export interface IFindStaleActivityRecordsUseCase {
    execute(
        params: IFindStaleActivityRecordsParams
    ): Promise<Result<IFindStaleActivityRecordsOutput, IError>>;
}

export const FindStaleActivityRecordsUseCase = createAbstraction<IFindStaleActivityRecordsUseCase>(
    "ActivityLog/FindStaleActivityRecordsUseCase"
);

export namespace FindStaleActivityRecordsUseCase {
    export type Interface = IFindStaleActivityRecordsUseCase;
    export type Params = IFindStaleActivityRecordsParams;
    export type Output = IFindStaleActivityRecordsOutput;
    export type Error = IError;
}

export interface IFindStaleActivityRecordsRepository {
    execute(
        params: IFindStaleActivityRecordsParams
    ): Promise<Result<IFindStaleActivityRecordsOutput, IError>>;
}

export const FindStaleActivityRecordsRepository =
    createAbstraction<IFindStaleActivityRecordsRepository>(
        "ActivityLog/FindStaleActivityRecordsRepository"
    );

export namespace FindStaleActivityRecordsRepository {
    export type Interface = IFindStaleActivityRecordsRepository;
    export type Params = IFindStaleActivityRecordsParams;
    export type Output = IFindStaleActivityRecordsOutput;
    export type Error = IError;
}
