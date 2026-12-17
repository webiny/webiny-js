import type { RoutingRuleTargetType } from "~/shared/workflow/RoutingRuleTargetType.js";
import type { RoutingStrategy } from "~/shared/workflow/RoutingStrategy.js";
import type { WorkflowIdentity } from "~/shared/workflow/WorkflowIdentity.js";

export interface WorkflowStepNotification {
    id: string;
}

export interface WorkflowStep {
    id: string;
    title: string;
    color: string;
    description?: string;
    type: string;
    notifications: WorkflowStepNotification[];
    config: unknown;
}

export interface WorkflowValues {
    id: string;
    name: string;
    models: string[];
    steps: WorkflowStep[];
}

export interface Workflow extends WorkflowValues {
    createdOn: string;
    savedOn: string;
    createdBy: WorkflowIdentity;
    savedBy: WorkflowIdentity;
}

export interface RoutingRuleFolderCondition {
    id: string;
    type: string;
    includeDescendants: boolean;
}

export interface RoutingRuleConditions {
    requesterUserId?: string;
    requesterTeamId?: string;
    folder?: RoutingRuleFolderCondition;
    modelId?: string;
}

export interface RoutingRuleTarget {
    type: RoutingRuleTargetType;
    id: string;
}

export interface RoutingRule {
    id: string;
    conditions: RoutingRuleConditions;
    target: RoutingRuleTarget;
}

export interface ReviewStepAssignmentConfig {
    strategy: RoutingStrategy;
    allowManualPick: boolean;
    rules: RoutingRule[];
}

export interface ReviewStepConfig {
    teams: string[];
    assignment: ReviewStepAssignmentConfig;
}

export interface ReviewStepConfigNoTeamsProblem {
    type: "noTeams";
}

export interface ReviewStepConfigDuplicateRuleIdProblem {
    type: "duplicateRuleId";
    ruleId: string;
}

export interface ReviewStepConfigTeamTargetProblem {
    type: "teamTargetOutsideTeams";
    ruleId: string;
}

export type ReviewStepConfigProblem =
    | ReviewStepConfigNoTeamsProblem
    | ReviewStepConfigDuplicateRuleIdProblem
    | ReviewStepConfigTeamTargetProblem;
