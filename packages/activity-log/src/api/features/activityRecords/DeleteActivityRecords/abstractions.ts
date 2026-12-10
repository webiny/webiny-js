import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ActivityRecordPersistenceError } from "~/api/domain/ActivityRecordPersistenceError.js";
import type { ActivityTargetType } from "~/api/domain/types.js";

/** Several targets of one type, cleared together so they share each read. */
export interface IDeleteActivityRecordsParams {
    type: ActivityTargetType;
    ids: string[];
}

export interface IDeleteActivityRecordsOutput {
    /** False when records of any of the targets remain and the caller should invoke again. */
    finished: boolean;
    /** How many records this call removed. Zero alongside `finished: false` means no progress. */
    deleted: number;
}

type IError = ActivityRecordPersistenceError;

/**
 * Remove the records of several targets in a bounded chunk. Idempotent, so a caller that stops
 * part-way can invoke again with the same targets.
 *
 * Takes a set rather than one target because a bulk delete purges many entries at once, and a
 * store whose reads are expensive must be able to find all of their records in one read rather
 * than one per entry.
 *
 * Reports progress rather than only success or failure: the background task calling it has to
 * tell finished, more remaining and broken apart, and folding the middle case into either of the
 * others is what makes a cleanup loop spin.
 */
export interface IDeleteActivityRecordsUseCase {
    execute(
        params: IDeleteActivityRecordsParams
    ): Promise<Result<IDeleteActivityRecordsOutput, IError>>;
}

export const DeleteActivityRecordsUseCase = createAbstraction<IDeleteActivityRecordsUseCase>(
    "ActivityLog/DeleteActivityRecordsUseCase"
);

export namespace DeleteActivityRecordsUseCase {
    export type Interface = IDeleteActivityRecordsUseCase;
    export type Params = IDeleteActivityRecordsParams;
    export type Output = IDeleteActivityRecordsOutput;
    export type Error = IError;
}

export interface IDeleteActivityRecordsRepository {
    execute(
        params: IDeleteActivityRecordsParams
    ): Promise<Result<IDeleteActivityRecordsOutput, IError>>;
}

export const DeleteActivityRecordsRepository = createAbstraction<IDeleteActivityRecordsRepository>(
    "ActivityLog/DeleteActivityRecordsRepository"
);

export namespace DeleteActivityRecordsRepository {
    export type Interface = IDeleteActivityRecordsRepository;
    export type Params = IDeleteActivityRecordsParams;
    export type Output = IDeleteActivityRecordsOutput;
    export type Error = IError;
}
