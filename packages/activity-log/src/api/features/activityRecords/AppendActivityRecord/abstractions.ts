import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import type { ActivityRecordPersistenceError } from "~/api/domain/ActivityRecordPersistenceError.js";
import type { ActivityRecordInput } from "~/api/domain/types.js";

type IError = ActivityRecordPersistenceError;

/**
 * Append one record. Records are immutable in everything capture writes; settling a summary is the
 * one later addition, and it never alters the account of the change itself.
 */
export interface IAppendActivityRecordUseCase {
    execute(record: ActivityRecordInput): Promise<Result<ActivityRecord, IError>>;
}

export const AppendActivityRecordUseCase = createAbstraction<IAppendActivityRecordUseCase>(
    "ActivityLog/AppendActivityRecordUseCase"
);

export namespace AppendActivityRecordUseCase {
    export type Interface = IAppendActivityRecordUseCase;
    export type Error = IError;
}

export interface IAppendActivityRecordRepository {
    execute(record: ActivityRecordInput): Promise<Result<ActivityRecord, IError>>;
}

export const AppendActivityRecordRepository = createAbstraction<IAppendActivityRecordRepository>(
    "ActivityLog/AppendActivityRecordRepository"
);

export namespace AppendActivityRecordRepository {
    export type Interface = IAppendActivityRecordRepository;
    export type Error = IError;
}
