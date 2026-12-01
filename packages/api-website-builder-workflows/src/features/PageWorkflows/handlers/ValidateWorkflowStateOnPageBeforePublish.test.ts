import { describe, expect, it } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import type { WbPage } from "@webiny/api-website-builder/domain/page/abstractions.js";
import { PageBeforePublishEventHandler } from "@webiny/api-website-builder/features/pages/PublishPage/index.js";
import { PageBeforePublishEvent } from "@webiny/api-website-builder/features/pages/PublishPage/events.js";
import { GetTargetWorkflowStateUseCase } from "@webiny/api-workflows/features/workflowState/GetTargetWorkflowState/index.js";
import { HasWorkflowUseCase } from "@webiny/api-workflows/features/internal/HasWorkflow/index.js";
import {
    WorkflowStateNotFoundError,
    WorkflowStatePersistenceError
} from "@webiny/api-workflows/domain/workflowState/errors.js";
import { ValidateWorkflowStateOnPageBeforePublish } from "./ValidateWorkflowStateOnPageBeforePublish.js";

const PAGE_ID = "page-1#0002";

const createHandler = (params: {
    stateResult: Awaited<GetTargetWorkflowStateUseCase.Return>;
    hasWorkflow: boolean;
}) => {
    const container = new Container();
    container.registerInstance(GetTargetWorkflowStateUseCase, {
        async execute() {
            return params.stateResult;
        }
    });
    container.registerInstance(HasWorkflowUseCase, {
        async execute() {
            return Result.ok(params.hasWorkflow);
        }
    });
    container.register(ValidateWorkflowStateOnPageBeforePublish);
    return container.resolve(PageBeforePublishEventHandler);
};

const createEvent = () => {
    const page = { id: PAGE_ID } as WbPage;
    return new PageBeforePublishEvent({ original: page, page });
};

const notFound = () => {
    return Result.fail(
        new WorkflowStateNotFoundError({ app: "wb.page", targetRevisionId: PAGE_ID })
    );
};

describe("ValidateWorkflowStateOnPageBeforePublish", () => {
    it("should not publish a page with no active review when pages have a workflow", async () => {
        const handler = createHandler({ stateResult: notFound(), hasWorkflow: true });

        await expect(handler.handle(createEvent())).rejects.toMatchObject({
            code: "WORKFLOW_STATE_NOT_COMPLETED"
        });
    });

    it("should publish a page with no active review when pages have no workflow", async () => {
        const handler = createHandler({ stateResult: notFound(), hasWorkflow: false });

        await expect(handler.handle(createEvent())).resolves.toBeUndefined();
    });

    it("should throw the read error when the review cannot be read", async () => {
        const handler = createHandler({
            stateResult: Result.fail(new WorkflowStatePersistenceError(new Error("storage down"))),
            hasWorkflow: false
        });

        await expect(handler.handle(createEvent())).rejects.toBeInstanceOf(
            WorkflowStatePersistenceError
        );
    });
});
