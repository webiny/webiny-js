import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import type { ActivityRecordReadError } from "~/api/domain/ActivityRecordReadError.js";
import type { ActivityTarget } from "~/api/domain/types.js";

export interface IListActivityRecordsParams {
    target: ActivityTarget;
    /** Narrow to a single revision, including its suffix. */
    revision?: string;
    /** Narrow to a single actor. */
    actorId?: string;
    limit?: number;
    /** Opaque: minted by the repository, never parsed by a caller. */
    cursor?: string | null;
}

export interface IListActivityRecordsOutput {
    /** Newest first. */
    records: ActivityRecord[];
    cursor: string | null;
    hasMore: boolean;
}

type IError = ActivityRecordReadError;

/** One page of a target's records, newest first, paged by an opaque cursor. */
export interface IListActivityRecordsUseCase {
    execute(
        params: IListActivityRecordsParams
    ): Promise<Result<IListActivityRecordsOutput, IError>>;
}

export const ListActivityRecordsUseCase = createAbstraction<IListActivityRecordsUseCase>(
    "ActivityLog/ListActivityRecordsUseCase"
);

export namespace ListActivityRecordsUseCase {
    export type Interface = IListActivityRecordsUseCase;
    export type Params = IListActivityRecordsParams;
    export type Output = IListActivityRecordsOutput;
    export type Error = IError;
}

export interface IListActivityRecordsRepository {
    execute(
        params: IListActivityRecordsParams
    ): Promise<Result<IListActivityRecordsOutput, IError>>;
}

export const ListActivityRecordsRepository = createAbstraction<IListActivityRecordsRepository>(
    "ActivityLog/ListActivityRecordsRepository"
);

export namespace ListActivityRecordsRepository {
    export type Interface = IListActivityRecordsRepository;
    export type Params = IListActivityRecordsParams;
    export type Output = IListActivityRecordsOutput;
    export type Error = IError;
}
