import type { AssignmentDecision } from "~/api/domain/assignment/types.js";
import { PersistenceError } from "~/api/domain/PersistenceError.js";

export interface RoutingDecidedSoFar {
    candidateTeamIds: string[];
    ruleId: string | null;
    skips: AssignmentDecision[];
}

export class RoutingDependencyError extends PersistenceError {
    override readonly code = "Workflows/Routing/Dependency" as const;
    public readonly decided: RoutingDecidedSoFar | null;

    constructor(error: unknown, decided: RoutingDecidedSoFar | null = null) {
        let causeCode: string | undefined;
        if (error instanceof RoutingDependencyError) {
            causeCode = error.data.cause.code;
        }
        super("A lookup needed for routing failed.", error, causeCode);
        this.decided = null;
        if (decided) {
            this.decided = {
                candidateTeamIds: [...decided.candidateTeamIds],
                ruleId: decided.ruleId,
                skips: decided.skips.map(skip => ({ ...skip }))
            };
        }
    }
}
