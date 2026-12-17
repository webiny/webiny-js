import type { WorkflowDto } from "~/admin/review/gateway/dto.js";

export const createWorkflowDto = (id: string, models: string[]): WorkflowDto => {
    return {
        id,
        name: `Workflow ${id}`,
        models,
        steps: [
            {
                id: "step-1",
                title: "Editorial check",
                color: "#2f80ed",
                description: null,
                type: "review",
                config: {
                    teams: ["team-1"],
                    assignment: { strategy: "none", allowManualPick: true, rules: [] }
                }
            }
        ]
    };
};
