import type { ReviewFact } from "~/api/domain/review/facts.js";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { WorkflowsPermissionSet } from "~/shared/permissions/WorkflowsPermissionSet.js";
import type { AssignmentEntry } from "./types.js";
import type { AssignmentRecord } from "./types.js";
import type { AssignmentRecordValues } from "./types.js";
import type { ReviewWithAssignments } from "./types.js";

export class AssignmentRecords {
    static attach(review: ReviewData, records: AssignmentEntry[]): ReviewWithAssignments {
        const own = records.filter(record => record.reviewId === review.id);
        return {
            ...review,
            steps: review.steps.map(step => ({
                ...step,
                assignments: own.filter(record => record.stepId === step.id)
            }))
        };
    }

    static redact<TRecord extends AssignmentRecord>(
        records: TRecord[],
        permissions: WorkflowsPermissionSet
    ): TRecord[] {
        if (permissions.editor || permissions.reassign) {
            return [...records];
        }
        return records.filter(record => record.kind !== "skip");
    }

    static toValues(review: ReviewData, fact: ReviewFact): AssignmentRecordValues[] {
        switch (fact.type) {
            case "stepReached":
            case "stepStarted":
            case "stepTakenOver":
            case "stepReassigned":
                return fact.records.map((record): AssignmentRecordValues => {
                    return {
                        ...record,
                        by: record.by ? { ...record.by } : null,
                        reviewId: review.id,
                        workflowId: review.workflowId,
                        stepId: fact.change.stepId,
                        assignedOn: fact.occurredOn
                    };
                });
            case "requested":
            case "stepApproved":
            case "stepRejected":
            case "stepFailed":
            case "stepRestarted":
            case "cancelled":
            case "approved":
            case "overridden":
                return [];
        }
    }
}
