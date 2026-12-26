import type { AiModel } from "~/admin/editor/domain/types.js";
import type { AiTool } from "~/admin/editor/domain/types.js";
import type { AutomationDefinition } from "~/admin/editor/domain/types.js";
import type { EditorStep } from "~/admin/editor/domain/types.js";
import type { WorkflowTeamSummary } from "~/admin/editor/domain/types.js";
import type { RuleReferences } from "./rules/RuleReferences.js";

export interface StepContext {
    teams: WorkflowTeamSummary[];
    automations: AutomationDefinition[];
    automationsLoaded: boolean;
    aiModels: AiModel[] | null;
    aiTools: AiTool[] | null;
    aiEditable: boolean;
    baselineStep: EditorStep | null;
    references: RuleReferences;
    reviewAvailable: boolean;
}
