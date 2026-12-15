import type { WorkflowTeamOptions } from "~/admin/editor/presentation/referenceOptions/abstractions.js";
import { StepFormPickerOption } from "~/admin/editor/presentation/stepForm/StepFormPickerOption.js";
import { createWorkflowTeamSummary } from "~/admin/editor/testing/editorFixtures.js";

export const createTeamOptions = (
    overrides: Partial<WorkflowTeamOptions> = {}
): WorkflowTeamOptions => {
    const teams = [
        createWorkflowTeamSummary({ id: "team-1", name: "Legal", memberCount: 3 }),
        createWorkflowTeamSummary({ id: "team-2", name: "Editors", memberCount: 0 })
    ];
    return {
        results: teams,
        options: teams.map(StepFormPickerOption.forTeam),
        known: teams,
        loading: false,
        failed: false,
        ...overrides
    };
};
