/**
 * A record as the `activityLog.listRecords` query returns it. Only the fields the timeline reads:
 * a record says which fields changed, never what they changed to.
 */
export interface TimelineActorDto {
    /** Empty when the reader lacks `activityLog.actor`: the API blanks the actor. */
    id: string;
    type: string;
    displayName: string | null;
}

export interface TimelineChangeDto {
    path: string;
    label: string;
    operation?: string | null;
}

export interface TimelineSubjectDto {
    id: string;
    label: string;
}

export type TimelineSummaryKind = "ai" | "deterministic";

export interface TimelineRecordDto {
    id: string;
    targetType: string;
    targetId: string;
    revision: string;
    timestamp: string;
    actor: TimelineActorDto;
    action: string;
    source: string;
    correlationId: string;
    changeset: TimelineChangeDto[];
    truncated: boolean;
    subject?: TimelineSubjectDto | null;
    hasNote?: boolean | null;
    summary?: string | null;
    summaryKind?: TimelineSummaryKind | null;
    /** The run of saves this record belongs to: the run it joined, or its own id. */
    summaryRunId?: string | null;
    /** True while a summary is being written. False once it settles, or once it waited too long. */
    summaryPending?: boolean | null;
}
