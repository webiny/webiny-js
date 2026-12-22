import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import type { ActivityRecordReadError } from "~/api/domain/ActivityRecordReadError.js";
import type { ActivityTargetNotFoundError } from "~/api/domain/ActivityTargetNotFoundError.js";
import type { ActivityTimelineNotAuthorizedError } from "~/api/domain/ActivityTimelineNotAuthorizedError.js";
import type { ActivityTarget } from "~/api/domain/types.js";

export interface IListActivityRecordsParams {
    /** As the caller names it. A type that has no timelines is not found. */
    target: { type: string; id: string };
    /**
     * The model the target entry belongs to. Required because reading a timeline is authorised as
     * reading the entry, and the CMS reads an entry within its model. Records don't carry a model,
     * so it can't be looked up from them.
     */
    modelId: string;
    /** Narrow to a single revision, including its suffix. */
    revision?: string;
    /** Narrow to a single actor. Needs `activityLog.actor`. */
    actorId?: string;
    /** Page size, held between 1 and 100. */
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

type IUseCaseError =
    | ActivityTimelineNotAuthorizedError
    | ActivityTargetNotFoundError
    | ActivityRecordReadError;

/**
 * One page of an entry's timeline, newest first, for the caller to read.
 *
 * Refused without `activityLog.timeline` or without read access to the entry. Without
 * `activityLog.actor` the records come back with the actor blanked, and filtering by actor is
 * refused.
 */
export interface IListActivityRecordsUseCase {
    execute(
        params: IListActivityRecordsParams
    ): Promise<Result<IListActivityRecordsOutput, IUseCaseError>>;
}

export const ListActivityRecordsUseCase = createAbstraction<IListActivityRecordsUseCase>(
    "ActivityLog/ListActivityRecordsUseCase"
);

export namespace ListActivityRecordsUseCase {
    export type Interface = IListActivityRecordsUseCase;
    export type Params = IListActivityRecordsParams;
    export type Output = IListActivityRecordsOutput;
    export type Error = IUseCaseError;
}

export interface IListActivityRecordsRepositoryParams {
    target: ActivityTarget;
    revision?: string;
    actorId?: string;
    limit?: number;
    cursor?: string | null;
}

type IRepositoryError = ActivityRecordReadError;

/**
 * One page of a target's stored records, newest first, paged by an opaque cursor. No permission
 * checks: it is the store. Internal readers that need a target's records use it directly.
 */
export interface IListActivityRecordsRepository {
    execute(
        params: IListActivityRecordsRepositoryParams
    ): Promise<Result<IListActivityRecordsOutput, IRepositoryError>>;
}

export const ListActivityRecordsRepository = createAbstraction<IListActivityRecordsRepository>(
    "ActivityLog/ListActivityRecordsRepository"
);

export namespace ListActivityRecordsRepository {
    export type Interface = IListActivityRecordsRepository;
    export type Params = IListActivityRecordsRepositoryParams;
    export type Output = IListActivityRecordsOutput;
    export type Error = IRepositoryError;
}

/**
 * Removes changeset paths the reader may not see.
 *
 * The default passes everything through, and that is correct today: the CMS has no field-level read
 * permissions yet, so there is no field a reader of the entry may not see. This is where that filter
 * attaches when field permissions arrive: one decorator, nothing else changes.
 *
 * It sits in the read use case, not in storage (which doesn't know what a field is), not in the
 * resolver (which a second consumer would bypass) and not in the admin.
 */
export interface IActivityChangesetFilter {
    filter(records: ActivityRecord[], model: CmsModel): Promise<ActivityRecord[]>;
}

export const ActivityChangesetFilter = createAbstraction<IActivityChangesetFilter>(
    "ActivityLog/ActivityChangesetFilter"
);

export namespace ActivityChangesetFilter {
    export type Interface = IActivityChangesetFilter;
}

/**
 * Which records' summaries this reader may not see.
 *
 * A summary is the one part of a record that may quote content, so this is where a reader who may
 * see that an entry changed, but not what it now says, gets the summary withheld. The default
 * withholds none: a reader who gets this far can already read the entry.
 *
 * It answers with ids rather than returning records, so it can't drop a record. The use case strips
 * the summary of each record named and leaves the record otherwise whole: a timeline with a gap in
 * it tells a reader nothing happened when something did.
 */
export interface IActivitySummaryVisibility {
    /** Ids of the records whose summary this reader may not see. Empty when they may see all. */
    hidden(records: ActivityRecord[], model: CmsModel): Promise<Set<string>>;
}

export const ActivitySummaryVisibility = createAbstraction<IActivitySummaryVisibility>(
    "ActivityLog/ActivitySummaryVisibility"
);

export namespace ActivitySummaryVisibility {
    export type Interface = IActivitySummaryVisibility;
}
