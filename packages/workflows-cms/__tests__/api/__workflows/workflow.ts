import { StoreWorkflowUseCase } from "@webiny/workflows/api/features/workflow/StoreWorkflow/index.js";
import type { Actor } from "@webiny/workflows/api/domain/review/types.js";
import type { WorkflowValues } from "@webiny/workflows/api/domain/workflow/types.js";
import type { ReviewStepAssignmentConfig } from "@webiny/workflows/api/domain/workflow/types.js";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import { model } from "~tests/api/__cms/models.js";

export const createWorkflowValues = (
    models: string[] = [`cms.${model.modelId}`]
): WorkflowValues => {
    return {
        id: "workflow-1",
        name: "Test Workflow",
        models,
        steps: [
            {
                id: "step-1",
                title: "Step 1",
                description: "This is step 1",
                color: "blue",
                type: "review",
                notifications: [{ id: "e-mail" }],
                config: {
                    teams: ["team-1"],
                    assignment: { strategy: "none", allowManualPick: false, rules: [] }
                }
            }
        ]
    };
};

export const createWorkflowValuesWithAssignment = (
    assignment: ReviewStepAssignmentConfig
): WorkflowValues => {
    const values = createWorkflowValues();
    return {
        ...values,
        steps: values.steps.map(step => {
            return { ...step, config: { teams: ["team-1"], assignment } };
        })
    };
};

export const ADMIN_ACTOR: Actor = {
    type: "user",
    id: "id-12345678",
    displayName: "John Doe",
    identityType: "admin"
};

export const storeWorkflow = async (
    context: CmsContext,
    values: WorkflowValues = createWorkflowValues(),
    savedOn?: string
) => {
    return context.container
        .resolve(StoreWorkflowUseCase)
        .execute({ workflow: values, savedOn, actor: ADMIN_ACTOR });
};
