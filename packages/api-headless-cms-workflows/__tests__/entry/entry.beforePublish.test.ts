import { describe, expect, it } from "vitest";
import { createContextHandler } from "~tests/__handler/context.js";
import { createWorkflow } from "~tests/__workflows/workflow.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { CreateWorkflowStateUseCase } from "@webiny/api-workflows/features/workflowState/CreateWorkflowState/index.js";
import { model as modelDefinition } from "~tests/__cms/models.js";
import { StartWorkflowStateStepUseCase } from "@webiny/api-workflows/features/workflowState/StartWorkflowStateStep/index.js";
import { ApproveWorkflowStateStepUseCase } from "@webiny/api-workflows/features/workflowState/ApproveWorkflowStateStep/index.js";
import { CancelWorkflowStateUseCase } from "@webiny/api-workflows/features/workflowState/CancelWorkflowState/index.js";
import { GetTargetWorkflowStateUseCase } from "@webiny/api-workflows/features/workflowState/GetTargetWorkflowState/index.js";
import { WorkflowStatePersistenceError } from "@webiny/api-workflows/domain/workflowState/errors.js";
import { FULL_ACCESS_TEAM_ID } from "@webiny/testing";
import { GetUserTeamsUseCase } from "@webiny/api-workflows/features/internal/GetUserTeams/index.js";
import { Result } from "@webiny/feature/api/index.js";
import { WorkflowStateRecordState } from "@webiny/api-workflows/domain/workflowState/abstractions.js";

describe("On Before Entry Publish", () => {
    it("should remove workflow information when publishing an entry", async () => {
        const { context: createContext } = createContextHandler({
            identity: {
                id: "main-user",
                displayName: "MainUser",
                type: "admin",
                teams: [FULL_ACCESS_TEAM_ID]
            }
        });

        const context = await createContext();
        const { workflow } = await createWorkflow(context);

        context.container.registerInstance(GetUserTeamsUseCase, {
            async execute() {
                return Result.ok([{ id: FULL_ACCESS_TEAM_ID }]);
            }
        });

        // Resolve use cases from DI container
        const getModel = context.container.resolve(GetModelUseCase);
        const createEntry = context.container.resolve(CreateEntryUseCase);
        const createWorkflowState = context.container.resolve(CreateWorkflowStateUseCase);
        const startWorkflowState = context.container.resolve(StartWorkflowStateStepUseCase);
        const approveWorkflowState = context.container.resolve(ApproveWorkflowStateStepUseCase);

        // Get the model
        const modelResult = await getModel.execute(modelDefinition.modelId);
        expect(modelResult.isOk()).toBe(true);
        const model = modelResult.value!;

        // Create an entry
        const entryResult = await createEntry.execute(model, {
            values: {
                name: "John Doe"
            }
        });
        expect(entryResult.isOk()).toBe(true);
        const entry = entryResult.value!;
        // then attach a content review
        const state = await createWorkflowState.execute({
            app: workflow.app,
            title: entry.values.name,
            targetRevisionId: entry.id
        });
        expect(state.isOk()).toBe(true);

        const identity = context.security.getIdentity();
        // @ts-expect-error
        identity.data.id = "user-which-can-edit";
        // @ts-expect-error
        identity.profile.id = "user-which-can-edit";
        context.security.setIdentity(identity);

        const startResult = await startWorkflowState.execute(state.value.id);
        expect(startResult.isOk()).toBe(true);
        const approveResult = await approveWorkflowState.execute(state.value.id);

        expect(approveResult.isOk()).toBe(true);
        expect(approveResult.value.state).toEqual(WorkflowStateRecordState.approved);
        // there must be no workflow defined
        const publishResult = await context.cms.publishEntry(model, entry.id);
        expect(publishResult).toMatchObject({
            system: {
                workflow: null
            }
        });
    });

    const setup = async (params: { withWorkflow: boolean }) => {
        const { context: createContext } = createContextHandler({
            identity: {
                id: "main-user",
                displayName: "MainUser",
                type: "admin",
                teams: [FULL_ACCESS_TEAM_ID]
            }
        });

        const context = await createContext();
        const workflow = params.withWorkflow ? (await createWorkflow(context)).workflow : null;

        context.container.registerInstance(GetUserTeamsUseCase, {
            async execute() {
                return Result.ok([{ id: FULL_ACCESS_TEAM_ID }]);
            }
        });

        const modelResult = await context.container
            .resolve(GetModelUseCase)
            .execute(modelDefinition.modelId);
        const model = modelResult.value!;

        const entryResult = await context.container.resolve(CreateEntryUseCase).execute(model, {
            values: {
                name: "John Doe"
            }
        });
        expect(entryResult.isOk()).toBe(true);

        return { context, workflow, model, entry: entryResult.value! };
    };

    it("should not publish an entry that was never reviewed, when its model has a workflow", async () => {
        const { context, model, entry } = await setup({ withWorkflow: true });

        await expect(context.cms.publishEntry(model, entry.id)).rejects.toMatchObject({
            code: "WORKFLOW_STATE_NOT_COMPLETED"
        });
    });

    it("should not publish an entry whose review was cancelled", async () => {
        const { context, workflow, model, entry } = await setup({ withWorkflow: true });

        const state = await context.container.resolve(CreateWorkflowStateUseCase).execute({
            app: workflow!.app,
            title: entry.values.name,
            targetRevisionId: entry.id
        });
        expect(state.isOk()).toBe(true);

        const cancelResult = await context.container
            .resolve(CancelWorkflowStateUseCase)
            .execute(state.value.id);
        expect(cancelResult.isOk()).toBe(true);

        const updated = await context.cms.updateEntry(model, entry.id, {
            values: {
                name: "John Doe, edited after the cancel"
            }
        });
        expect(updated.values.name).toBe("John Doe, edited after the cancel");

        await expect(context.cms.publishEntry(model, entry.id)).rejects.toMatchObject({
            code: "WORKFLOW_STATE_NOT_COMPLETED"
        });
    });

    it("should not publish an entry when its review cannot be read", async () => {
        const { context, model, entry } = await setup({ withWorkflow: false });

        context.container.registerInstance(GetTargetWorkflowStateUseCase, {
            async execute() {
                return Result.fail(new WorkflowStatePersistenceError(new Error("storage down")));
            }
        });

        await expect(context.cms.publishEntry(model, entry.id)).rejects.toMatchObject({
            code: "Workflows/State/Persistence"
        });
    });

    it("should publish an entry when its model has no workflow", async () => {
        const { context, model, entry } = await setup({ withWorkflow: false });

        const published = await context.cms.publishEntry(model, entry.id);
        expect(published.id).toBe(entry.id);
    });
});
