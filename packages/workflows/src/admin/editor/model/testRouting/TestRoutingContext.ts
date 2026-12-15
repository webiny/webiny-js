import type { RuleValue } from "~/admin/editor/model/assignment/RuleValue.js";
import type { RuleReferences } from "~/admin/editor/model/rules/RuleReferences.js";
import type { RoutingStrategy } from "~/shared/workflow/RoutingStrategy.js";

export interface InspectionNames {
    users: ReadonlyMap<string, string>;
    teams: ReadonlyMap<string, string>;
}

export interface TestRoutingContext {
    rules: RuleValue[];
    strategy: RoutingStrategy | null;
    references: RuleReferences;
    names: InspectionNames;
    stepTeamIds?: string[];
}
