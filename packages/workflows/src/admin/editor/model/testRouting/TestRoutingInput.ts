import type { RuleValue } from "~/admin/editor/model/assignment/RuleValue.js";
import type { RoutingStrategy } from "~/shared/workflow/RoutingStrategy.js";

export interface TestRoutingInput {
    stepId: string;
    teams: string[];
    strategy: RoutingStrategy | null;
    allowManualPick: boolean;
    rules: RuleValue[];
    requesterId: string | null;
    folderId: string | null;
}
