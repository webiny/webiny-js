import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createUserContext } from "~tests/api/__helpers/userContext.js";
import { createWbWorkflowValues } from "~tests/api/__helpers/engine.js";
import { createWbWorkflowValuesWithAssignment } from "~tests/api/__helpers/engine.js";
import { storeWbWorkflow } from "~tests/api/__helpers/engine.js";
import { createCmsReview } from "~tests/api/__helpers/cmsReview.js";
import { REVIEWER } from "~tests/api/__helpers/identities.js";
import { WB_READER } from "~tests/api/__helpers/identities.js";
import { registerTestUsers } from "~tests/api/__helpers/FakeListUsers.js";
import { failListWorkflows } from "~tests/api/__helpers/FailingListWorkflows.js";
import { countEngineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { engineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { asGraphQLUser } from "~tests/api/__helpers/graphql.js";
import { DELETE_WORKFLOW } from "~tests/api/__helpers/graphql.js";
import { GET_WORKFLOW } from "~tests/api/__helpers/graphql.js";
import { LIST_WORKFLOWS } from "~tests/api/__helpers/graphql.js";
import { STORE_WORKFLOW } from "~tests/api/__helpers/graphql.js";

describe("WB workflow operations through GraphQL", () => {
    beforeEach(() => {
        engineCalls.length = 0;
    });

    it("stores, lists, gets, updates and deletes the pages workflow", async () => {
        const admin = asGraphQLUser();

        const created = await admin.run(STORE_WORKFLOW, { data: createWbWorkflowValues() });
        const stored = created.data.websiteBuilder.storeWebsiteBuilderPageWorkflow;
        const listed = await admin.run(LIST_WORKFLOWS);
        const read = await admin.run(GET_WORKFLOW, { id: "wb-workflow" });
        const updated = await admin.run(STORE_WORKFLOW, {
            data: { ...createWbWorkflowValues(), name: "Pages review v2" },
            savedOn: stored.data.savedOn
        });
        const deleted = await admin.run(DELETE_WORKFLOW, { id: "wb-workflow" });

        expect(stored.error).toBeNull();
        expect(stored.data).toMatchObject({ id: "wb-workflow", models: ["wb.page"] });
        expect(stored.data.steps).toEqual([
            {
                id: "step-1",
                title: "Step 1",
                type: "review",
                config: createWbWorkflowValues().steps[0].config
            }
        ]);
        expect(
            listed.data.websiteBuilder.listWebsiteBuilderPageWorkflows.data.map(
                (workflow: { id: string }) => workflow.id
            )
        ).toEqual(["wb-workflow"]);
        expect(listed.data.websiteBuilder.listWebsiteBuilderPageWorkflows.meta).toEqual({
            cursor: null,
            hasMoreItems: false
        });
        expect(read.data.websiteBuilder.getWebsiteBuilderPageWorkflow.data.name).toBe(
            "Pages review"
        );
        expect(updated.data.websiteBuilder.storeWebsiteBuilderPageWorkflow.error).toBeNull();
        expect(updated.data.websiteBuilder.storeWebsiteBuilderPageWorkflow.data.name).toBe(
            "Pages review v2"
        );
        expect(deleted.data.websiteBuilder.deleteWebsiteBuilderPageWorkflow).toEqual({
            data: { id: "wb-workflow" },
            error: null
        });
    });

    it("gives a page reader the workflow without routing rules", async () => {
        const rule = {
            id: "rule-1",
            conditions: { requesterUserId: "user-1" },
            target: { type: "user" as const, id: REVIEWER.id }
        };
        const values = createWbWorkflowValuesWithAssignment({
            strategy: "roundRobin",
            allowManualPick: true,
            rules: [rule]
        });
        const admin = asGraphQLUser({ legacyPlugins: [registerTestUsers] });
        const reviewer = asGraphQLUser({ identity: REVIEWER, permissions: WB_READER });
        const stored = await admin.run(STORE_WORKFLOW, { data: values });
        expect(stored.data.websiteBuilder.storeWebsiteBuilderPageWorkflow.error).toBeNull();

        const editorRead = await admin.run(GET_WORKFLOW, { id: "wb-workflow" });
        const readerRead = await reviewer.run(GET_WORKFLOW, { id: "wb-workflow" });
        const readerList = await reviewer.run(LIST_WORKFLOWS);

        const editorStep =
            editorRead.data.websiteBuilder.getWebsiteBuilderPageWorkflow.data.steps[0];
        const readerStep =
            readerRead.data.websiteBuilder.getWebsiteBuilderPageWorkflow.data.steps[0];
        const listedStep =
            readerList.data.websiteBuilder.listWebsiteBuilderPageWorkflows.data[0].steps[0];
        expect(editorStep.config.assignment.rules).toEqual([rule]);
        expect(readerStep.config).toEqual({
            teams: editorStep.config.teams,
            assignment: { strategy: "roundRobin", allowManualPick: true, rules: [] }
        });
        expect(listedStep).toEqual(readerStep);
    });

    it("returns the conflict error with its code and data when savedOn is stale", async () => {
        const workflow = await storeWbWorkflow(await createUserContext());
        const admin = asGraphQLUser();

        const body = await admin.run(STORE_WORKFLOW, {
            data: createWbWorkflowValues(),
            savedOn: "2020-01-01T00:00:00.000Z"
        });
        const result = body.data.websiteBuilder.storeWebsiteBuilderPageWorkflow;

        expect(result.data).toBeNull();
        expect(result.error.code).toBe("Workflows/Workflow/Conflict");
        expect(result.error.data).toEqual({
            savedOn: workflow.savedOn,
            savedBy: workflow.savedBy
        });
    });

    it("returns Workflows/Workflow/NotAuthorized with data to a user without editor", async () => {
        await storeWbWorkflow(await createUserContext());
        const reviewer = asGraphQLUser({ identity: REVIEWER, permissions: WB_READER });

        const stored = await reviewer.run(STORE_WORKFLOW, { data: createWbWorkflowValues() });
        const deleted = await reviewer.run(DELETE_WORKFLOW, { id: "wb-workflow" });

        for (const result of [
            stored.data.websiteBuilder.storeWebsiteBuilderPageWorkflow,
            deleted.data.websiteBuilder.deleteWebsiteBuilderPageWorkflow
        ]) {
            expect(result.data).toBeNull();
            expect(result.error.code).toBe("Workflows/Workflow/NotAuthorized");
            expect(result.error.data).toEqual({ action: "manage workflows" });
        }
    });

    it("reports a Headless CMS workflow as not found through get and delete", async () => {
        const setup = await createUserContext();
        await storeWbWorkflow(setup);
        await createCmsReview(setup);
        const admin = asGraphQLUser({ legacyPlugins: [countEngineCalls] });

        const read = await admin.run(GET_WORKFLOW, { id: "cms-workflow" });
        const deleted = await admin.run(DELETE_WORKFLOW, { id: "cms-workflow" });
        const listed = await admin.run(LIST_WORKFLOWS);

        for (const result of [
            read.data.websiteBuilder.getWebsiteBuilderPageWorkflow,
            deleted.data.websiteBuilder.deleteWebsiteBuilderPageWorkflow
        ]) {
            expect(result.data).toBeNull();
            expect(result.error).toMatchObject({
                code: "Workflows/Workflow/NotFound",
                data: { id: "cms-workflow" }
            });
        }
        expect(engineCalls).not.toContain("DeleteWorkflow");
        expect(
            listed.data.websiteBuilder.listWebsiteBuilderPageWorkflows.data.map(
                (workflow: { id: string }) => workflow.id
            )
        ).toEqual(["wb-workflow"]);
    });

    it("returns a list error response with null meta when listing the workflows fails", async () => {
        await storeWbWorkflow(await createUserContext());
        const admin = asGraphQLUser({ legacyPlugins: [failListWorkflows] });

        const body = await admin.run(LIST_WORKFLOWS);
        const result = body.data.websiteBuilder.listWebsiteBuilderPageWorkflows;

        expect(result.data).toBeNull();
        expect(result.meta).toBeNull();
        expect(result.error.code).toBe("Workflows/Workflow/PersistenceError");
    });
});
