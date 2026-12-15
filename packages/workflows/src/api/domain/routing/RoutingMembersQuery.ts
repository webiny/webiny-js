import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewStep } from "~/api/domain/review/types.js";
import type { RoutingMembersParams } from "./types.js";

export interface RoutingMembersQueryInput {
    review: ReviewData;
    step: ReviewStep;
    now: Date;
}

export class RoutingMembersQuery {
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
