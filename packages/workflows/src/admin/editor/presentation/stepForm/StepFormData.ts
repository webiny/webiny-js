import type { RuleValue } from "~/admin/editor/model/assignment/RuleValue.js";
import type { RoutingStrategy } from "~/shared/workflow/RoutingStrategy.js";

export interface CommonFormValues {
    title: string | null;
    color: string | null;
    description: string | null;
    notifications: string[] | null;
}

export interface AssignmentFormValues {
    strategy: RoutingStrategy | null;
    allowManualPick: boolean;
    rules: RuleValue[];
}

export interface PeopleFormValues extends CommonFormValues {
    teams: string[] | null;
    assignment: AssignmentFormValues;
}

export interface AutomationFormValues extends CommonFormValues {
    automationId: string | null;
    settings: Record<string, unknown> | null;
}

export interface AiFormValues extends CommonFormValues {
    instructions: string | null;
    model: string | null;
    tools: string[] | null;
}
