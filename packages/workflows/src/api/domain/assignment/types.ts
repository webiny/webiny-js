import type { Actor } from "~/api/domain/review/types.js";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewStep } from "~/api/domain/review/types.js";
import type { ReviewViewerFlags } from "~/api/domain/review/types.js";

export type AssignmentRecordKind = "outcome" | "skip";

export type AssignmentSource =
    | "picked"
    | "rule"
    | "roundRobin"
    | "leastLoaded"
    | "pool"
    | "poolStart"
    | "takeOver"
    | "reassign";

export interface AssignmentDecision {
    kind: AssignmentRecordKind;
    userId: string | null;
    source: AssignmentSource;
    ruleId: string | null;
    by: Actor | null;
    reason: string | null;
}

export interface AssignmentRecordValues extends AssignmentDecision {
    reviewId: string;
    workflowId: string;
    stepId: string;
    assignedOn: string;
}

export interface AssignmentRecord extends AssignmentRecordValues {
    id: string;
}

export interface AssignmentEntry extends AssignmentRecord {
    userDisplayName: string | null;
}

export interface ReviewStepWithAssignments extends ReviewStep {
    assignments: AssignmentEntry[];
}

export interface ReviewWithAssignments extends Omit<ReviewData, "steps"> {
    steps: ReviewStepWithAssignments[];
}

export interface ReviewWithAssignmentsAndViewerFlags {
    review: ReviewWithAssignments;
    flags: ReviewViewerFlags;
}
