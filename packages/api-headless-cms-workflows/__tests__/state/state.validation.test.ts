import { describe, expect, it } from "vitest";
import { createContextHandler } from "~tests/__handler/context.js";
import { model as modelDefinition } from "~tests/__cms/models.js";
import { createWorkflow } from "~tests/__workflows/workflow.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { GetRevisionByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetRevisionById/index.js";
import { CreateWorkflowStateUseCase } from "@webiny/api-workflows/features/workflowState/CreateWorkflowState/index.js";

/**
 * A draft can be saved without validation, so it may miss required values.
 * A review must not be requested for such an entry: once approved, the entry can't be changed,
 * and publishing it fails on the same validation.
 */
describe("state validation", () => {
    const setup = async () => {
        const { context: createContext } = createContextHandler({
            modifyModel: model => ({
                ...model,
                fields: model.fields.map(field => ({
                    ...field,
                    validation: [
                        {
                            name: "required",
                            message: "Name is required."
                        }
                    ]
                })) as typeof model.fields
            })
        });

        const context = await createContext();
        const { workflow } = await createWorkflow(context);

        const modelResult = await context.container
            .resolve(GetModelUseCase)
            .execute(modelDefinition.modelId);
        expect(modelResult.isOk()).toBe(true);

        return {
            context,
            workflow: workflow!,
            model: modelResult.value!,
            createEntry: context.container.resolve(CreateEntryUseCase),
            getRevisionById: context.container.resolve(GetRevisionByIdUseCase),
            createWorkflowState: context.container.resolve(CreateWorkflowStateUseCase)
        };
    };

    it("should not create a state for an entry that does not pass validation", async () => {
        const { workflow, model, createEntry, getRevisionById, createWorkflowState } =
            await setup();

        const entryResult = await createEntry.execute(
            model,
            {
                values: {
                    name: ""
                }
            },
            { skipValidation: true }
        );
        expect(entryResult.isOk()).toBe(true);
        const entry = entryResult.value!;

        const stateResult = await createWorkflowState.execute({
            app: workflow.app,
            targetRevisionId: entry.id,
            title: "CMS: invalid entry"
        });

        expect(stateResult.isFail()).toBe(true);
        expect(stateResult.error).toMatchObject({
            code: "Workflows/State/TargetValidation",
            data: {
                errors: [
                    {
                        fieldId: "name",
                        error: "Name is required."
                    }
                ]
            }
        });

        // The entry is not marked as being under review.
        const afterResult = await getRevisionById.execute(model, entry.id);
        expect(afterResult.isOk()).toBe(true);
        expect(afterResult.value!.system?.workflow).toBeFalsy();
    });

    it("should create a state for an entry that passes validation", async () => {
        const { workflow, model, createEntry, createWorkflowState } = await setup();

        const entryResult = await createEntry.execute(model, {
            values: {
                name: "John Doe"
            }
        });
        expect(entryResult.isOk()).toBe(true);
        const entry = entryResult.value!;

        const stateResult = await createWorkflowState.execute({
            app: workflow.app,
            targetRevisionId: entry.id,
            title: "CMS: valid entry"
        });

        expect(stateResult.isOk()).toBe(true);
        expect(stateResult.value!.targetRevisionId).toEqual(entry.id);
    });
});
