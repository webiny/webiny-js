import type { StepAssignmentResolution } from "~/api/domain/review/types.js";
import type { RoutingDecidedSoFar } from "./errors.js";
import { ROUTING_FAILED_REASON } from "./reasons.js";
import type { RoutingEvaluation } from "./types.js";

export class RoutingResolution {
    // The resolution for `Review.reach` (spec 5.2, 6): the owner as an admin user actor, the
    // assignment with the deciding rule and the pool reason when set, and the records (R117).
    static from(evaluation: RoutingEvaluation): StepAssignmentResolution {
        const assignment: StepAssignmentResolution["assignment"] = {
            source: evaluation.source
        };
        if (evaluation.ruleId) {
            assignment.ruleId = evaluation.ruleId;
        }
        if (evaluation.reason) {
            assignment.reason = evaluation.reason;
        }
        return {
            owner: evaluation.owner
                ? {
                      type: "user",
                      id: evaluation.owner.id,
                      displayName: evaluation.owner.displayName,
                      identityType: "admin"
                  }
                : null,
            candidateTeamIds: [...evaluation.candidateTeamIds],
            assignment,
            records: structuredClone(evaluation.records)
        };
    }

    // The pool after a routing failure (spec 6, R116 refined): the step still reaches, keeping what
    // was decided before the failure (the candidate teams, a team-target rule and the skips
    // gathered), and the log says why nobody was chosen.
    static failed(decided: RoutingDecidedSoFar): StepAssignmentResolution {
        const assignment: StepAssignmentResolution["assignment"] = {
            source: "pool",
            reason: ROUTING_FAILED_REASON
        };
        if (decided.ruleId) {
            assignment.ruleId = decided.ruleId;
        }
        return {
            owner: null,
            candidateTeamIds: [...decided.candidateTeamIds],
            assignment,
            records: [
                ...decided.skips.map(skip => ({ ...skip })),
                {
                    kind: "outcome",
                    userId: null,
                    source: "pool",
                    ruleId: decided.ruleId,
                    by: null,
                    reason: ROUTING_FAILED_REASON
                }
            ]
        };
    }
}
