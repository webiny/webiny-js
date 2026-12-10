import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { ActivityActor } from "~/api/domain/ActivityActor.js";
import { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import type { ActivityRecordDto } from "~/api/domain/types.js";
import type { ActivityRecordInput } from "~/api/domain/types.js";
import type { ActivitySummaryState } from "~/api/domain/types.js";
import type { ActivityTargetType } from "~/api/domain/types.js";
import type { ChangesetEntry } from "~/api/domain/types.js";
import type { SummaryKind } from "~/api/domain/types.js";
import type { SummarySkipReason } from "~/api/domain/types.js";
import type { SummaryValueEntry } from "~/api/domain/types.js";
import { RecordSequence } from "./RecordSequence.js";

/** A record's values as the private model entry stores them. */
export interface ActivityRecordValues {
    /**
     * Sort and pagination key, unique per record and ordered by time. See `RecordSequence`.
     *
     * Belongs to this storage only, and is absent from `ActivityRecord`.
     */
    sequence: string;
    targetType: string;
    targetId: string;
    revision: string;
    timestamp: string;
    actorId: string;
    actorType: string;
    actorDisplayName: string | null;
    action: string;
    source: string;
    correlationId: string;
    changeset: unknown;
    truncated: boolean;
    subjectId: string | null;
    subjectLabel: string | null;
    hasNote: boolean | null;
    summary: string | null;
    summaryKind: string | null;
    summaryRunId: string | null;
    summaryTaskId: string | null;
    summaryValues: unknown;
    summaryValuesWrittenOn: string | null;
    summaryReason: string | null;
}

/**
 * Translates between an activity record and the private model entry that stores it. The private
 * model's half of the activity records repository, and the part a replacement store throws away.
 *
 * The changeset and the summary values are JSON in CMS fields, so they are read back defensively.
 * A half-written or hand-edited value degrades to "no detail" rather than taking a timeline, a
 * sweep or a summary job down with it.
 */
export class EntryToActivityRecordMapper {
    /** Values for a new entry. Mints the record's sequence, so call it once per append. */
    static toValues(record: ActivityRecordInput): ActivityRecordValues {
        const sequence = RecordSequence.next(record.timestamp);

        return {
            sequence: sequence.value,
            targetType: record.targetType,
            targetId: record.targetId,
            revision: record.revision,
            timestamp: record.timestamp,
            actorId: record.actor.id,
            actorType: record.actor.type,
            actorDisplayName: record.actor.displayName || null,
            action: record.action,
            source: record.source,
            correlationId: record.correlationId,
            changeset: record.changeset,
            truncated: record.truncated,
            subjectId: record.subject?.id ?? null,
            subjectLabel: record.subject?.label ?? null,
            hasNote: record.hasNote ?? null,
            summary: record.summary ?? null,
            summaryKind: record.summaryKind ?? null,
            summaryRunId: record.summaryRunId ?? null,
            summaryTaskId: record.summaryState?.taskId ?? null,
            summaryValues: record.summaryState?.values ?? null,
            summaryValuesWrittenOn: record.summaryState?.valuesWrittenOn ?? null,
            summaryReason: record.summaryState?.reason ?? null
        };
    }

    static toRecord(entry: CmsEntry<ActivityRecordValues>): ActivityRecord {
        const values = entry.values;

        const dto: ActivityRecordDto = {
            id: entry.id,
            targetType: values.targetType as ActivityTargetType,
            targetId: values.targetId,
            revision: values.revision,
            timestamp: values.timestamp,
            actor: ActivityActor.fromStored({
                id: values.actorId,
                type: values.actorType,
                displayName: values.actorDisplayName
            }).toDto(),
            action: values.action,
            source: values.source,
            correlationId: values.correlationId,
            changeset: EntryToActivityRecordMapper.readChangeset(values.changeset),
            truncated: values.truncated === true
        };

        if (values.subjectId) {
            dto.subject = { id: values.subjectId, label: values.subjectLabel ?? "" };
        }

        if (values.hasNote === true || values.hasNote === false) {
            dto.hasNote = values.hasNote;
        }

        if (values.summary) {
            dto.summary = values.summary;
        }

        if (values.summaryKind) {
            dto.summaryKind = values.summaryKind as SummaryKind;
        }

        if (values.summaryRunId) {
            dto.summaryRunId = values.summaryRunId;
        }

        const summaryState = EntryToActivityRecordMapper.readSummaryState(values);

        if (summaryState) {
            dto.summaryState = summaryState;
        }

        return ActivityRecord.fromStored(dto);
    }

    private static readChangeset(value: unknown): ChangesetEntry[] {
        if (!Array.isArray(value)) {
            return [];
        }

        return value.filter((item): item is ChangesetEntry => {
            return item !== null && typeof item === "object" && typeof item.path === "string";
        });
    }

    private static readSummaryValues(value: unknown): SummaryValueEntry[] {
        if (!Array.isArray(value)) {
            return [];
        }

        return value.filter((item): item is SummaryValueEntry => {
            return item !== null && typeof item === "object" && typeof item.path === "string";
        });
    }

    /**
     * The job's bookkeeping, or nothing at all. Omitted rather than empty, so that "has a job in
     * flight" stays a presence check on the record.
     */
    private static readSummaryState(
        values: ActivityRecordValues
    ): ActivitySummaryState | undefined {
        const state: ActivitySummaryState = {};

        if (values.summaryTaskId) {
            state.taskId = values.summaryTaskId;
        }

        const storedValues = EntryToActivityRecordMapper.readSummaryValues(values.summaryValues);

        if (storedValues.length > 0) {
            state.values = storedValues;
        }

        if (values.summaryValuesWrittenOn) {
            state.valuesWrittenOn = values.summaryValuesWrittenOn;
        }

        if (values.summaryReason) {
            state.reason = values.summaryReason as SummarySkipReason;
        }

        if (Object.keys(state).length === 0) {
            return undefined;
        }

        return state;
    }
}
