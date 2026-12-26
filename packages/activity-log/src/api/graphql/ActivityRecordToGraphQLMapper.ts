import type { ActivityRecord } from "~/api/domain/ActivityRecord.js";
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
    /**
     * @param pendingGraceMs How long a record may claim a summary is coming. Past it the record
     * stops claiming one, because a job can fail to run at all.
     */
    static toGraphQL(record: ActivityRecord, pendingGraceMs: number): ActivityRecordGraphQL {
        const summaryPending = record.isSummaryPending({ graceMs: pendingGraceMs });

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
