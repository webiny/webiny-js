import type { HiddenFields } from "./HiddenFields.js";
import type { TimelineActorDto } from "./TimelineRecordDto.js";
import type { TimelineChangeDto } from "./TimelineRecordDto.js";
import type { TimelineRecordDto } from "./TimelineRecordDto.js";
import type { TimelineSubjectDto } from "./TimelineRecordDto.js";
import type { TimelineSummaryKind } from "./TimelineRecordDto.js";

/**
 * One record on the timeline: who did what to which fields of a revision, and when.
 *
 * Built from what the API returned and never changed afterwards. Withholding fields the reader may
 * not see makes a new record.
 */
export class TimelineRecord {
    private constructor(
        readonly id: string,
        readonly targetType: string,
        readonly targetId: string,
        readonly revision: string,
        readonly timestamp: string,
        readonly actor: TimelineActorDto,
        readonly action: string,
        readonly source: string,
        readonly correlationId: string,
        readonly changeset: readonly TimelineChangeDto[],
        readonly truncated: boolean,
        readonly subject: TimelineSubjectDto | null,
        readonly hasNote: boolean,
        readonly summary: string | null,
        readonly summaryKind: TimelineSummaryKind | null,
        readonly summaryRunId: string | null,
        readonly summaryPending: boolean
    ) {}

    static create(dto: TimelineRecordDto): TimelineRecord {
        return new TimelineRecord(
            dto.id,
            dto.targetType,
            dto.targetId,
            dto.revision,
            dto.timestamp,
            dto.actor,
            dto.action,
            dto.source,
            dto.correlationId,
            dto.changeset,
            dto.truncated,
            dto.subject ?? null,
            dto.hasNote === true,
            dto.summary ?? null,
            dto.summaryKind ?? null,
            dto.summaryRunId ?? null,
            dto.summaryPending === true
        );
    }

    /** The API blanks the actor for a reader without `activityLog.actor`. */
    isActorRedacted(): boolean {
        return this.actor.id === "";
    }

    /** The run of saves a summary describes. A record that joined none is its own run. */
    runId(): string {
        return this.summaryRunId ?? this.id;
    }

    isAwaitingSummary(): boolean {
        return this.summaryPending;
    }

    isCreation(): boolean {
        return this.action === "entry.create";
    }

    isSave(): boolean {
        return this.action === "entry.update";
    }

    /**
     * Whether `other` is this record in the same state. A record is written once, and afterwards
     * only its summary changes, when the background job fills it in. So the id and the summary are
     * all that can differ between two reads of one record.
     */
    sameAs(other: TimelineRecord): boolean {
        return (
            this.id === other.id &&
            this.summary === other.summary &&
            this.summaryKind === other.summaryKind &&
            this.summaryRunId === other.summaryRunId &&
            this.summaryPending === other.summaryPending
        );
    }

    /**
     * The record as a reader who may not see some of its fields reads it, or null when nothing of
     * it is left for them.
     *
     * A field the reader may not see is not theirs to act on, so whether it changed is not theirs
     * to know either: the record reads as though the hidden paths were never in it, with no count
     * of what went and no hint that more changed than is listed. A save that touched only hidden
     * fields is left out entirely. Every other action stays, because publishing, a new revision or
     * a review decision is about the entry, not the hidden field.
     *
     * The summary goes whenever a path does: it is one sentence about the whole save, and a field
     * can't be taken out of the middle of it.
     */
    withoutHiddenFields(hidden: HiddenFields): TimelineRecord | null {
        const visible = this.changeset.filter(change => !hidden.touches(change.path));

        if (visible.length === this.changeset.length) {
            return this;
        }

        if (visible.length === 0 && this.isSave()) {
            return null;
        }

        return new TimelineRecord(
            this.id,
            this.targetType,
            this.targetId,
            this.revision,
            this.timestamp,
            this.actor,
            this.action,
            this.source,
            this.correlationId,
            visible,
            this.truncated,
            this.subject,
            this.hasNote,
            null,
            null,
            this.summaryRunId,
            false
        );
    }
}
