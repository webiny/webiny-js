/**
 * What a record describes. Only CMS entries for now, but stored on every record from the start so
 * that other kinds of target can be recorded later without a data migration.
 */
export type ActivityTargetType = "cms-entry";

export interface ActivityTarget {
    type: ActivityTargetType;
    id: string;
}

/**
 * Entry actions, one per CMS entry event. `entry.trash` and `entry.delete` both arrive as the
 * entry's after-delete event, told apart by its `permanent` flag.
 *
 * Storage treats an action as an opaque string; the union exists so a typo in a recorder is a
 * compile error rather than a mislabelled record.
 */
export type ActivityEntryAction =
    | "entry.create"
    | "entry.update"
    | "entry.revision.create"
    | "entry.revision.delete"
    | "entry.revision.describe"
    | "entry.publish"
    | "entry.unpublish"
    | "entry.republish"
    | "entry.move"
    | "entry.trash"
    | "entry.restore"
    | "entry.delete";

/**
 * Review actions, one per `Workflows/Review/*` event, taken from the workflow's own events rather
 * than from diffing. `review.rejected` has no event of its own: a rejected step ends the review,
 * and the step-rejected event carries the review in that state.
 */
export type ActivityReviewAction =
    | "review.requested"
    | "review.step.reached"
    | "review.step.started"
    | "review.step.takenOver"
    | "review.step.reassigned"
    | "review.step.approved"
    | "review.step.rejected"
    | "review.step.failed"
    | "review.step.restarted"
    | "review.cancelled"
    | "review.approved"
    | "review.rejected"
    | "review.overridden";

export type ActivityAction = ActivityEntryAction | ActivityReviewAction;

/**
 * A structural change to a list or a dynamic zone, reported at block level without descending into
 * the block. Absent on an ordinary value change.
 */
export type ChangesetOperation = "added" | "removed" | "moved" | "replaced";

/**
 * One changed field: where it is and what it was called, never what it held.
 *
 * It carries no hash of the value either. Hashes are used inside the differ and never stored: a
 * stored hash of a low-cardinality field would tell any reader of the timeline its new value.
 */
export interface ChangesetEntry {
    /** Encoded `FieldPath`, fully qualified from the entry's root. */
    path: string;
    /** The field's label when the change was written, so the timeline survives a rename. */
    label: string;
    /** Set only for structural changes. */
    operation?: ChangesetOperation;
}

export interface ActivityActorDto {
    id: string;
    type: string;
    displayName: string;
}

/**
 * The part of the target an action was about, such as a workflow step. Its label is captured when
 * the record is written, so an old record stays legible after the step is renamed.
 */
export interface ActivitySubject {
    id: string;
    label: string;
}

/**
 * Why a record has no summary. Stored for diagnosis only and never shown to a reader: having no
 * summary is the ordinary case.
 */
export type SummarySkipReason =
    /** The writer was not a person in the admin: an API key or a background task. */
    | "not-interactive"
    /** Only blocks moved, were added or were removed; the operation says it all. */
    | "structural-only"
    /** Fewer than two free-text fields changed; the field names already say it. */
    | "too-few-text-fields"
    /** More paths changed than a sentence can usefully cover. */
    | "too-many-paths"
    /** The values were over the size ceiling. */
    | "values-too-large"
    /** No AI model is configured, or it could not be reached. */
    | "ai-unavailable"
    /** Summaries are switched off for this installation. */
    | "disabled"
    /** The job ran and produced no usable sentence. */
    | "generation-failed"
    /** The job never ran and the sweep cleared the values. */
    | "abandoned"
    /** The save joined a run that already has a pending job. */
    | "covered-by-run"
    /** The save tried to join a run and was refused: the run had settled, or its record was gone. */
    | "join-refused";

/**
 * How a summary was produced: rendered from the changed values inside the write (`deterministic`),
 * or written by a model in a background job (`ai`). The timeline marks the second kind.
 */
export type SummaryKind = "ai" | "deterministic";

/**
 * The before and after values of one changed path.
 *
 * The one place content values exist on a record, and only briefly: the summary job clears them in
 * the same write that stores the summary, and the sweep clears them if the job never runs.
 */
export interface SummaryValueEntry {
    path: string;
    label: string;
    before: unknown;
    after: unknown;
}

/**
 * What a new save does with the newest record before it: join its pending run, clear its abandoned
 * values, or leave it alone.
 */
export type PreviousSaveDisposition = "run" | "reclaim" | "ignore";

/** The summary job's bookkeeping. Never exposed to a reader. */
export interface ActivitySummaryState {
    /** The dispatched task, so a later save can tell whether the job is still pending. */
    taskId?: string;
    /** Present only while a job is pending. */
    values?: SummaryValueEntry[];
    /** When the values were first written, which the sweep ages them by. */
    valuesWrittenOn?: string;
    /** Set when the job settles without a summary, or when no job was dispatched. */
    reason?: SummarySkipReason;
}

/** A record as storage holds it. */
export interface ActivityRecordDto {
    id: string;
    targetType: ActivityTargetType;
    /** Target id without a revision suffix. */
    targetId: string;
    /** The revision the change landed on, with its suffix. */
    revision: string;
    /** ISO 8601, UTC. */
    timestamp: string;
    actor: ActivityActorDto;
    action: string;
    /** Where the write came from. Always set when the record is written, never inferred later. */
    source: string;
    /** Shared by every record one operation produces, so a bulk action groups. */
    correlationId: string;
    changeset: ChangesetEntry[];
    /** True when the changeset hit the cap and its overflow was rolled up to a common parent. */
    truncated: boolean;
    subject?: ActivitySubject;
    /**
     * Whether the actor attached a note, such as a rejection comment. The note itself is never
     * stored: it is free text about the content.
     */
    hasNote?: boolean;
    /** A short sentence describing what changed. The one field that may quote content. */
    summary?: string;
    /** How `summary` was produced. Absent without a summary. */
    summaryKind?: SummaryKind;
    /**
     * The run this save joined. Absent when the save is its own run, which reads as this record's
     * own id. Written only once the join was accepted.
     */
    summaryRunId?: string;
    summaryState?: ActivitySummaryState;
}

/** A record before storage gives it an id. */
export type ActivityRecordInput = Omit<ActivityRecordDto, "id">;
