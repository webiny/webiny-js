import type { ReviewData, ReviewStep } from "~/api/domain/review/types.js";
import type { RoutingMembersParams } from "./types.js";

export interface RoutingMembersQueryInput {
    review: ReviewData;
    /** The review's step whose members are listed. */
    step: ReviewStep;
    /** Exclusion expiry is evaluated at this instant. */
    now: Date;
}

export class RoutingMembersQuery {
    // The `listMembers` params for a review's step (R120): the teams the step was reached with, the
    // review's requester excluded, read access checked on the reviewed revision.
    static forStep(input: RoutingMembersQueryInput): RoutingMembersParams {
        const { review, step, now } = input;
        return {
            teamIds: [...step.candidateTeamIds],
            requesterId: review.createdBy.id,
            model: review.model,
            read: {
                type: "target",
                targetId: review.targetId,
                targetRevisionId: review.targetRevisionId
            },
            now
        };
    }
}
