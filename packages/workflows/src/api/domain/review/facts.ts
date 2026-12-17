import type { AssignmentDecision } from "~/api/domain/assignment/types.js";
import type { Actor } from "./types.js";
import type { ReviewStepAssignment } from "./types.js";
import type { StepState } from "~/shared/review/StepState.js";

export interface ReviewStepChange {
    stepId: string;
    fromState: StepState;
    toState: StepState;
}

export interface ReviewRequestedFact {
    type: "requested";
    occurredOn: string;
    actor: Actor;
}

export interface ReviewStepReachedFact {
    type: "stepReached";
    occurredOn: string;
    actor: Actor;
    owner: Actor | null;
    change: ReviewStepChange;
    assignment: ReviewStepAssignment | null;
    taskId: string | null;
    records: AssignmentDecision[];
}

export interface ReviewStepStartedFact {
    type: "stepStarted";
    occurredOn: string;
    actor: Actor;
    change: ReviewStepChange;
    records: AssignmentDecision[];
}

export interface ReviewStepTakenOverFact {
    type: "stepTakenOver";
    occurredOn: string;
    actor: Actor;
    change: ReviewStepChange;
    previousOwner: Actor;
    notifyPreviousOwner: boolean;
    records: AssignmentDecision[];
}

export interface ReviewStepReassignedFact {
    type: "stepReassigned";
    occurredOn: string;
    actor: Actor;
    change: ReviewStepChange;
    owner: Actor;
    previousOwner: Actor | null;
    records: AssignmentDecision[];
}

export interface ReviewStepApprovedFact {
    type: "stepApproved";
    occurredOn: string;
    actor: Actor;
    change: ReviewStepChange;
    comment: string | null;
}

export interface ReviewStepRejectedFact {
    type: "stepRejected";
    occurredOn: string;
    actor: Actor;
    change: ReviewStepChange;
    comment: string | null;
}

export interface ReviewStepFailedFact {
    type: "stepFailed";
    occurredOn: string;
    actor: Actor;
    change: ReviewStepChange;
    reason: string;
}

export interface ReviewStepRestartedFact {
    type: "stepRestarted";
    occurredOn: string;
    actor: Actor;
    change: ReviewStepChange;
    previousTaskId: string | null;
}

export interface ReviewCancelledFact {
    type: "cancelled";
    occurredOn: string;
    actor: Actor;
    stepId: string | null;
    stepState: StepState | null;
    reason: string | null;
}

export interface ReviewApprovedFact {
    type: "approved";
    occurredOn: string;
    actor: Actor;
}

export interface ReviewOverriddenFact {
    type: "overridden";
    occurredOn: string;
    actor: Actor;
    stepId: string;
    fromStepState: StepState;
}

export type ReviewFact =
    | ReviewRequestedFact
    | ReviewStepReachedFact
    | ReviewStepStartedFact
    | ReviewStepTakenOverFact
    | ReviewStepReassignedFact
    | ReviewStepApprovedFact
    | ReviewStepRejectedFact
    | ReviewStepFailedFact
    | ReviewStepRestartedFact
    | ReviewCancelledFact
    | ReviewApprovedFact
    | ReviewOverriddenFact;
