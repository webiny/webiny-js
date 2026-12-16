import type { AssignmentDecision } from "~/api/domain/assignment/types.js";
import type { RoutingRule } from "~/api/domain/workflow/types.js";
import type { RoutingStrategy } from "~/shared/workflow/RoutingStrategy.js";
import type { RoutingEvaluation } from "./types.js";
import type { RoutingInspectionTraceEntry } from "./types.js";
import type { RoutingSkippedUser } from "./types.js";
import type { RoutingSource } from "./types.js";
import type { RoutingTraceEntry } from "./types.js";
import type { RoutingUser } from "./types.js";

export interface RoutingDecisionInput {
    owner: RoutingUser | null;
    source: RoutingSource;
    ruleId: string | null;
    strategy: RoutingStrategy;
    candidateTeamIds: string[];
    reason: string | null;
    skips: AssignmentDecision[];
    trace: RoutingTraceEntry[];
    skipped: RoutingSkippedUser[];
    strategyOrder?: RoutingUser[];
}

export class RoutingTrace {
    static notEvaluated(rules: RoutingRule[], fromIndex: number): RoutingTraceEntry[] {
        return rules.slice(fromIndex).map((rule): RoutingTraceEntry => {
            return { ruleId: rule.id, outcome: "notEvaluated", reason: null, failedConditions: [] };
        });
    }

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
