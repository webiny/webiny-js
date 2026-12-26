import type { StepAssignmentResolution } from "~/api/domain/review/types.js";
import type { RoutingDecidedSoFar } from "./errors.js";
import { ROUTING_FAILED_REASON } from "./reasons.js";
import type { RoutingEvaluation } from "./types.js";

export class RoutingResolution {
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
        let owner: StepAssignmentResolution["owner"] = null;
        if (evaluation.owner) {
            owner = {
                type: "user",
                id: evaluation.owner.id,
                displayName: evaluation.owner.displayName,
                identityType: "admin"
            };
        }
        return {
            owner,
            candidateTeamIds: [...evaluation.candidateTeamIds],
            assignment,
            records: structuredClone(evaluation.records)
        };
    }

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
