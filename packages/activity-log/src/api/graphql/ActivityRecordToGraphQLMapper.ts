import { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import type { ActivityActorDto } from "~/api/domain/types.js";
import type { ActivitySubject } from "~/api/domain/types.js";
import type { ChangesetEntry } from "~/api/domain/types.js";
import type { SummaryKind } from "~/api/domain/types.js";

/** A record as the GraphQL API sends it. */
export interface ActivityRecordGraphQL {
    id: string;
    targetType: string;
    targetId: string;
    revision: string;
    timestamp: string;
    actor: ActivityActorDto;
    action: string;
    source: string;
    correlationId: string;
    changeset: ChangesetEntry[];
    truncated: boolean;
    subject: ActivitySubject | null;
    hasNote: boolean;
    summary: string | null;
    summaryKind: SummaryKind | null;
    summaryRunId: string;
    summaryPending: boolean;
}

/**
 * What of a record goes on the wire. Listed field by field, so the summary job's bookkeeping, which
 * holds content values while a job is pending, can only reach a client by someone adding it here.
 */
export class ActivityRecordToGraphQLMapper {
    static toGraphQL(record: ActivityRecord): ActivityRecordGraphQL {
        const summaryPending = record.isSummaryPending({
            graceMs: ActivityRecord.PENDING_SUMMARY_GRACE_MS
        });

        return {
            id: record.id,
            targetType: record.target.type,
            targetId: record.target.id,
            revision: record.revision,
            timestamp: record.timestamp,
            actor: record.actor,
            action: record.action,
            source: record.source,
            correlationId: record.correlationId,
            changeset: record.changeset,
            truncated: record.truncated,
            subject: record.subject ?? null,
            hasNote: record.hasNote,
            summary: record.summary ?? null,
            summaryKind: record.summaryKind ?? null,
            summaryRunId: record.summaryRunId,
            summaryPending
        };
    }
}
