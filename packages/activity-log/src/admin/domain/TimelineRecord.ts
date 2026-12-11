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
        readonly summaryPending: boolean,
        /**
         * How many of this record's changed fields the reader has no access to. Never set by the
         * API: field permissions are evaluated in the browser, the way the entry form does it.
         */
        readonly hiddenFieldCount: number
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
            dto.summaryPending === true,
            0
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

    /**
     * Whether `other` is this record in the same state. A record is written once, and afterwards
     * only its summary changes, when the background job fills it in. So the id, the summary and
     * the count of withheld fields are all that can differ between two reads of one record.
     */
    sameAs(other: TimelineRecord): boolean {
        return (
            this.id === other.id &&
            this.summary === other.summary &&
            this.summaryKind === other.summaryKind &&
            this.summaryRunId === other.summaryRunId &&
            this.summaryPending === other.summaryPending &&
            this.hiddenFieldCount === other.hiddenFieldCount
        );
    }

    /**
     * The record as a reader who may not see some of its fields reads it.
     *
     * The changeset loses only the hidden paths, and the count of what went is kept, so "edited 3
     * fields" never silently becomes "edited 1 field". The summary goes entirely: it is one sentence
     * about the whole save, and a field can't be taken out of the middle of it. The record itself
     * always stays: its actor, time and place in the history are not the hidden field's.
     */
    withoutHiddenFields(hidden: HiddenFields): TimelineRecord {
        const visible = this.changeset.filter(change => !hidden.touches(change.path));

        if (visible.length === this.changeset.length) {
            return this;
        }

        const withheld = this.changeset.length - visible.length;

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
            // The row stands for more changes than it lists, the same as a capped changeset.
            true,
            this.subject,
            this.hasNote,
            null,
            null,
            this.summaryRunId,
            false,
            this.hiddenFieldCount + withheld
        );
    }
}
