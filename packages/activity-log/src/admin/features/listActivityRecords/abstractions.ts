import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { ActivityTargetNotFoundError } from "~/admin/domain/ActivityTargetNotFoundError.js";
import type { ActivityTimelineNotAuthorizedError } from "~/admin/domain/ActivityTimelineNotAuthorizedError.js";
import type { TimelineRecord } from "~/admin/domain/TimelineRecord.js";
import type { TimelineRecordDto } from "~/admin/domain/TimelineRecordDto.js";

export interface IListActivityRecordsParams {
    /** `cms-entry` for an entry's timeline. */
    targetType: string;
    /** The entry id, without a revision suffix. */
    targetId: string;
    /** The model the entry belongs to: the API reads the entry within it to authorise the read. */
    modelId: string;
    /** Narrow to one revision, including its suffix. */
    revision?: string | null;
    /** Narrow to one person. Needs `activityLog.actor`. */
    actorId?: string | null;
    limit?: number;
    /** Opaque: handed back as the API minted it, never parsed. */
    after?: string | null;
}

/** One page of a timeline, newest first. */
export interface IListActivityRecordsOutput {
    records: TimelineRecord[];
    cursor: string | null;
    hasMore: boolean;
}

// Use case

export interface IListActivityRecordsErrors {
    notAuthorized: ActivityTimelineNotAuthorizedError;
    notFound: ActivityTargetNotFoundError;
    domain: DomainError;
}

type UseCaseError = IListActivityRecordsErrors[keyof IListActivityRecordsErrors];

/** One page of an entry's activity timeline. */
export interface IListActivityRecordsUseCase {
    execute(
        params: IListActivityRecordsParams
    ): Promise<Result<IListActivityRecordsOutput, UseCaseError>>;
}

export const ListActivityRecordsUseCase = createAbstraction<IListActivityRecordsUseCase>(
    "ActivityLog/Admin/ListActivityRecordsUseCase"
);

export namespace ListActivityRecordsUseCase {
    export type Interface = IListActivityRecordsUseCase;
    export type Params = IListActivityRecordsParams;
    export type Output = IListActivityRecordsOutput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IListActivityRecordsOutput, UseCaseError>>;
}

// Repository

export interface IListActivityRecordsRepositoryErrors {
    notAuthorized: ActivityTimelineNotAuthorizedError;
    notFound: ActivityTargetNotFoundError;
    domain: DomainError;
}

type RepositoryError =
    IListActivityRecordsRepositoryErrors[keyof IListActivityRecordsRepositoryErrors];

export interface IListActivityRecordsRepository {
    execute(
        params: IListActivityRecordsParams
    ): Promise<Result<IListActivityRecordsOutput, RepositoryError>>;
}

export const ListActivityRecordsRepository = createAbstraction<IListActivityRecordsRepository>(
    "ActivityLog/Admin/ListActivityRecordsRepository"
);

export namespace ListActivityRecordsRepository {
    export type Interface = IListActivityRecordsRepository;
    export type Params = IListActivityRecordsParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<IListActivityRecordsOutput, RepositoryError>>;
}

// Gateway

/** A page as the API sends it. */
export interface IListActivityRecordsGatewayOutput {
    records: TimelineRecordDto[];
    cursor: string | null;
    hasMore: boolean;
}

export interface IListActivityRecordsGateway {
    execute(params: IListActivityRecordsParams): Promise<IListActivityRecordsGatewayOutput>;
}

export const ListActivityRecordsGateway = createAbstraction<IListActivityRecordsGateway>(
    "ActivityLog/Admin/ListActivityRecordsGateway"
);

export namespace ListActivityRecordsGateway {
    export type Interface = IListActivityRecordsGateway;
    export type Params = IListActivityRecordsParams;
    export type Output = IListActivityRecordsGatewayOutput;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IListActivityRecordsGatewayOutput>;
}
