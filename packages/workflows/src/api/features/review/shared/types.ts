import type { Actor } from "~/api/domain/review/types.js";
import type { AiIssue } from "~/api/domain/review/types.js";

export interface ReviewActorInput {
    reviewId: string;
    stepId: string;
    actor: Actor;
    actorTeamIds: string[];
}

export interface ReviewDecisionInput extends ReviewActorInput {
    comment?: string | null;
    issues?: AiIssue[];
}

export interface CancelReviewInput {
    reviewId: string;
    actor: Actor;
    reason?: string | null;
}

export interface OverrideReviewInput {
    model: string;
    targetRevisionId: string;
    actor: Actor;
}
