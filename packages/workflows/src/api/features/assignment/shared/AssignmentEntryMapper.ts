import { parseIdentifier } from "@webiny/utils";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { AssignmentRecord } from "~/api/domain/assignment/types.js";
import type { AssignmentRecordValues } from "~/api/domain/assignment/types.js";
import type { AssignmentSource } from "~/api/domain/assignment/types.js";
import { ActorEntryMapper } from "~/api/features/shared/ActorEntryMapper.js";
import { type ActorEntryValues } from "~/api/features/shared/ActorEntryMapper.js";

export interface AssignmentEntryValues {
    reviewId: string;
    workflowId: string;
    stepId: string;
    userId: string | null;
    assignedOn: string | Date | null;
    source: string;
    ruleId: string | null;
    by: ActorEntryValues | null;
    reason: string | null;
    kind: string | null;
}

export class AssignmentEntryMapper {
    public static toValues(values: AssignmentRecordValues): AssignmentEntryValues {
        return {
            reviewId: values.reviewId,
            workflowId: values.workflowId,
            stepId: values.stepId,
            userId: values.userId,
            assignedOn: values.assignedOn,
            source: values.source,
            ruleId: values.ruleId,
            by: values.by ? ActorEntryMapper.toEntry(values.by) : null,
            reason: values.reason,
            kind: values.kind
        };
    }

    public static fromEntry(entry: CmsEntry<AssignmentEntryValues>): AssignmentRecord {
        const { id } = parseIdentifier(entry.id);
        return {
            id,
            reviewId: entry.values.reviewId,
            workflowId: entry.values.workflowId,
            stepId: entry.values.stepId,
            userId: entry.values.userId ?? null,
            assignedOn:
                AssignmentEntryMapper.toIsoString(entry.values.assignedOn) ?? entry.createdOn,
            source: entry.values.source as AssignmentSource,
            ruleId: entry.values.ruleId || null,
            by: ActorEntryMapper.fromEntry(entry.values.by),
            reason: entry.values.reason || null,
            kind: entry.values.kind === "skip" ? "skip" : "outcome"
        };
    }

    private static toIsoString(value: unknown): string | null {
        if (value instanceof Date) {
            return value.toISOString();
        }
        if (typeof value === "string" && value.length > 0) {
            return value;
        }
        return null;
    }
}
