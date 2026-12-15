import type { ReviewFact } from "~/api/domain/review/facts.js";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { WorkflowsPermissionSet } from "~/shared/permissions/WorkflowsPermissionSet.js";
import type {
    AssignmentEntry,
    AssignmentRecord,
    AssignmentRecordValues,
    ReviewWithAssignments
} from "./types.js";

export class AssignmentRecords {
    // The review with each step's assignment-log entries. Records of other reviews or unknown
    // steps are ignored; the order of `records` is kept per step (newest first when they come from
    // `ListReviewAssignmentsUseCase`). Redact before attaching.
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

    // The assignment entries one viewer may see. `editor` and `reassign` (full access sets both)
    // see every record; everyone else sees only the outcomes, because a skip names a person and why
    // they were passed over. Order is kept.
    static redact<TRecord extends AssignmentRecord>(
        records: TRecord[],
        permissions: WorkflowsPermissionSet
    ): TRecord[] {
        if (permissions.editor || permissions.reassign) {
            return [...records];
        }
        return records.filter(record => record.kind !== "skip");
    }

    // The assignment-log records one saved fact produces, in decision order. Step reached carries
    // the resolver's skips and outcome; start, take over and reassign carry one outcome.
    // `assignedOn` is the fact's time, which is the reach `now`. Every fact type has a case, so a
    // new fact does not compile until it says whether it writes records.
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
