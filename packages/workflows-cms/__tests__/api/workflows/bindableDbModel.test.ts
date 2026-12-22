import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createContextHandler } from "~tests/api/__handler/context.js";
import { createWorkflowValues } from "~tests/api/__workflows/workflow.js";
import { storeWorkflow } from "~tests/api/__workflows/workflow.js";
import { createDbModel } from "~tests/api/__helpers/dbModels.js";
import { EDITOR } from "~tests/api/__helpers/identities.js";
import { WORKFLOWS_EDITOR } from "~tests/api/__helpers/permissions.js";

describe("Bindable check on a database model", () => {
    it("fails validation for a workflow editor without read access to the model", async () => {
        const admin = createContextHandler();
        await createDbModel(await admin.context(), "book");
        const editor = createContextHandler({ identity: EDITOR, permissions: [WORKFLOWS_EDITOR] });

        const result = await storeWorkflow(
            await editor.context(),
            createWorkflowValues(["cms.book"])
        );

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("Workflows/Workflow/ValidationError");
        expect(result.error.message).toBe('You don\'t have access to the model "book".');
    });
});
