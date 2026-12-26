import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createContextHandler } from "~tests/api/__helpers/handler.js";
import { createWorkflowValues } from "~tests/api/__helpers/fixtures.js";
import { editor } from "~tests/api/__helpers/fixtures.js";
import { expectOk } from "~tests/api/__helpers/fixtures.js";
import { otherReviewer } from "~tests/api/__helpers/fixtures.js";
import { RecordingEventPublisher } from "~tests/api/__helpers/RecordingEventPublisher.js";
import { recordedEvents } from "~tests/api/__helpers/RecordingEventPublisher.js";
import { StoreWorkflowUseCase } from "~/api/features/workflow/StoreWorkflow/index.js";
import { DeleteWorkflowUseCase } from "~/api/features/workflow/DeleteWorkflow/index.js";

const createUseCases = async () => {
    recordedEvents.length = 0;
    const { context } = await createContextHandler({
        setup: container => {
            container.registerDecorator(RecordingEventPublisher);
        }
    });
    return {
        storeWorkflow: context.container.resolve(StoreWorkflowUseCase),
        deleteWorkflow: context.container.resolve(DeleteWorkflowUseCase)
    };
};

const actorOf = (eventType: string) => {
    const event = recordedEvents.find(item => item.eventType === eventType);
    return event?.payload.actor;
};

describe("Workflow events carry the actor", () => {
    it("puts the creating, updating and deleting actor on every workflow event", async () => {
        const { storeWorkflow, deleteWorkflow } = await createUseCases();

        const created = expectOk(
            await storeWorkflow.execute({ workflow: createWorkflowValues(), actor: editor })
        );
        expectOk(
            await storeWorkflow.execute({
                workflow: createWorkflowValues({ name: "Article review v2" }),
                savedOn: created.savedOn,
                actor: otherReviewer
            })
        );
        expectOk(await deleteWorkflow.execute({ id: created.id, actor: editor }));

        expect(actorOf("Workflows/Workflow/BeforeCreate")).toEqual(editor);
        expect(actorOf("Workflows/Workflow/AfterCreate")).toEqual(editor);
        expect(actorOf("Workflows/Workflow/BeforeUpdate")).toEqual(otherReviewer);
        expect(actorOf("Workflows/Workflow/AfterUpdate")).toEqual(otherReviewer);
        expect(actorOf("Workflows/Workflow/BeforeDelete")).toEqual(editor);
        expect(actorOf("Workflows/Workflow/AfterDelete")).toEqual(editor);
    });
});
