import type { AssignmentDecision } from "~/api/domain/assignment/types.js";
import type { RoutingRule } from "~/api/domain/workflow/types.js";
import type { RoutingStrategy } from "~/shared/workflow/RoutingStrategy.js";
import type {
    RoutingEvaluation,
    RoutingInspectionTraceEntry,
    RoutingSkippedUser,
    RoutingSource,
    RoutingTraceEntry,
    RoutingUser
} from "./types.js";

export interface RoutingDecisionInput {
    owner: RoutingUser | null;
    source: RoutingSource;
    ruleId: string | null;
    strategy: RoutingStrategy;
    candidateTeamIds: string[];
    reason: string | null;
    /** The skips so far, in decision order. */
    skips: AssignmentDecision[];
    trace: RoutingTraceEntry[];
    /** The skipped people so far, in decision order (R129). */
    skipped: RoutingSkippedUser[];
    /** The strategy's candidate order; given only in inspector mode when a strategy ran (R289). */
    strategyOrder?: RoutingUser[];
}

export class RoutingTrace {
    // The trace entries of the rules from `fromIndex` on, after the rule that decided (R289):
    // outcome `notEvaluated`, no reason, no failed conditions.
    static notEvaluated(rules: RoutingRule[], fromIndex: number): RoutingTraceEntry[] {
        return rules.slice(fromIndex).map((rule): RoutingTraceEntry => {
            return { ruleId: rule.id, outcome: "notEvaluated", reason: null, failedConditions: [] };
        });
    }

    // Every entry carries its failed conditions, empty unless a rule did not match (R289).
    static inspection(trace: RoutingTraceEntry[]): RoutingInspectionTraceEntry[] {
        return trace.map(entry => {
            return {
                ruleId: entry.ruleId,
                outcome: entry.outcome,
                reason: entry.reason,
                failedConditions: [...(entry.failedConditions ?? [])]
            };
        });
    }

    // The evaluation with its outcome record appended after the skips (R117).
    static evaluation(input: RoutingDecisionInput): RoutingEvaluation {
        const evaluation: RoutingEvaluation = {
            owner: input.owner ? { ...input.owner } : null,
            source: input.source,
            ruleId: input.ruleId,
            strategy: input.strategy,
            candidateTeamIds: [...input.candidateTeamIds],
            reason: input.reason,
            records: [
                ...input.skips.map(skip => ({ ...skip })),
                {
                    kind: "outcome",
                    userId: input.owner?.id ?? null,
                    source: input.source,
                    ruleId: input.ruleId,
                    by: null,
                    reason: input.reason
                }
            ],
            trace: input.trace.map(entry => ({ ...entry })),
            skipped: input.skipped.map(item => ({ ...item }))
        };
        if (input.strategyOrder) {
            evaluation.strategyOrder = input.strategyOrder.map(user => ({ ...user }));
        }
        return evaluation;
    }
}
