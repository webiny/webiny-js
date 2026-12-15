import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createWorkflowValues } from "~tests/api/__workflows/workflow.js";
import { createWorkflowValuesWithAssignment } from "~tests/api/__workflows/workflow.js";
import { createUserContext } from "~tests/api/__helpers/userContext.js";
import { EDITOR } from "~tests/api/__helpers/identities.js";
import { CMS_READER } from "~tests/api/__helpers/permissions.js";
import { WORKFLOWS_EDITOR } from "~tests/api/__helpers/permissions.js";
import { createGraphQLClient } from "~tests/api/__helpers/graphql.js";

const STORE_WORKFLOW = `
    mutation StoreWorkflow($data: WorkflowsWorkflowInput!, $savedOn: String) {
        cms {
            storeCmsEntryWorkflow(data: $data, savedOn: $savedOn) {
                data {
                    id
                }
                error {
                    code
                    message
                    data
                }
            }
        }
    }
`;

const EDITOR_PERMISSIONS = [WORKFLOWS_EDITOR, ...CMS_READER];

const createEditorClient = async () => {
    await createUserContext();
    return createGraphQLClient({ identity: EDITOR, permissions: EDITOR_PERMISSIONS });
};

describe("CMS workflow validation errors carry their data", () => {
    it("marks the models field when the workflow is bound to a model of another app", async () => {
        const editor = await createEditorClient();

        const body = await editor(STORE_WORKFLOW, { data: createWorkflowValues(["wb.page"]) });

        expect(body.errors).toBeUndefined();
        const result = body.data.cms.storeCmsEntryWorkflow;
        expect(result.data).toBeNull();
        expect(result.error.code).toBe("Workflows/Workflow/ValidationError");
        expect(result.error.data).toEqual({
            stepId: null,
            field: "models",
            workflowId: null,
            ruleId: null
        });
    });

    it("marks the step and the title field of a step with a blank title", async () => {
        const editor = await createEditorClient();
        const values = createWorkflowValues();
        const data = { ...values, steps: [{ ...values.steps[0], title: " " }] };

        const body = await editor(STORE_WORKFLOW, { data });

        expect(body.errors).toBeUndefined();
        const result = body.data.cms.storeCmsEntryWorkflow;
        expect(result.error.code).toBe("Workflows/Workflow/ValidationError");
        expect(result.error.data).toEqual({
            stepId: "step-1",
            field: "title",
            workflowId: null,
            ruleId: null
        });
    });

    it("names the rule of a team target outside the step's teams", async () => {
        const editor = await createEditorClient();
        const data = createWorkflowValuesWithAssignment({
            strategy: "none",
            allowManualPick: false,
            rules: [
                { id: "rule-1", conditions: {}, target: { type: "team", id: "team-elsewhere" } }
            ]
        });

        const body = await editor(STORE_WORKFLOW, { data });

        expect(body.errors).toBeUndefined();
        const result = body.data.cms.storeCmsEntryWorkflow;
        expect(result.data).toBeNull();
        expect(result.error.code).toBe("Workflows/Workflow/ValidationError");
        expect(result.error.message).toBe(
            "The target team is not one of the step's reviewing teams."
        );
        expect(result.error.data).toEqual({
            stepId: "step-1",
            field: "config.assignment.rules.target",
            workflowId: null,
            ruleId: "rule-1"
        });
    });

    it("names the other workflow when the model already has one", async () => {
        const editor = await createEditorClient();
        const stored = await editor(STORE_WORKFLOW, { data: createWorkflowValues() });
        expect(stored.data.cms.storeCmsEntryWorkflow.error).toBeNull();

        const body = await editor(STORE_WORKFLOW, {
            data: { ...createWorkflowValues(), id: "workflow-2", name: "Second workflow" }
        });

        expect(body.errors).toBeUndefined();
        const result = body.data.cms.storeCmsEntryWorkflow;
        expect(result.error.code).toBe("Workflows/Workflow/ValidationError");
        expect(result.error.data).toEqual({
            stepId: null,
            field: "models",
            workflowId: "workflow-1",
            ruleId: null
        });
    });
});
