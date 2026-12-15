import { createCmsTestHandler } from "@webiny/api-headless-cms-testing";
import type { CmsTestHandlerParams } from "@webiny/api-headless-cms-testing";
import type { Container } from "@webiny/feature/api";
import { WorkflowsFeature } from "~/api/WorkflowsFeature.js";
import { GetTaskUseCase } from "@webiny/background-tasks/api/features/GetTask/index.js";
import { CleanupTaskSubtreeUseCase } from "@webiny/background-tasks/api/features/CleanupTaskSubtree/index.js";
import { DeleteTaskUseCase } from "@webiny/background-tasks/api/features/DeleteTask/index.js";
import { ReviewNotificationTaskTrigger } from "~/api/features/notifications/ReviewNotificationTaskTrigger/index.js";
import { FakeTaskService } from "./FakeTaskService.js";
import { InlineReviewNotificationTaskTrigger } from "./InlineReviewNotificationTaskTrigger.js";
import { recordingDeleteTask } from "./RecordingDeleteTask.js";
import { fakeGetTask } from "./FakeGetTask.js";
import { recordingCleanup } from "./RecordingCleanupTaskSubtree.js";
import { MailerService } from "@webiny/api-mailer";
import { SendMailFeature } from "@webiny/api-mailer/features/SendMail/feature.js";
import {
    WebsocketsListConnectionsUseCase,
    WebsocketsSendToConnectionsUseCase
} from "@webiny/api-websockets/exports/api.js";
import { RecordingMailer } from "./RecordingMailer.js";
import { FakeWebsocketConnections } from "./FakeWebsocketConnections.js";
import { RecordingWebsocketsSend } from "./RecordingWebsocketsSend.js";
import { FakeReviewTargetReadAccess } from "./FakeReviewTargetReadAccess.js";
import { TestWorkflowModelParser } from "./TestWorkflowModelParser.js";

/** The part of the request context the tests read. `getContext()` is otherwise `Record<string, any>`. */
export interface WorkflowsTestContext {
    container: Container;
}

/**
 * Request context with `WorkflowsFeature` registered. `params.setup` runs after it, so tests can
 * register fakes and decorators on top of the workflows abstractions. The same handler also serves
 * GraphQL on `/graphql`: `invoke`, `createQuery`, `createMutation` and `introspect`.
 */
export interface WorkflowsContextHandlerParams extends CmsTestHandlerParams {
    /**
     * `"inline"` (default) runs the review notifications task inside the saving call, so a test
     * sees the notifications right after the save. `"queued"` keeps the real trigger: the task is
     * handed to the fake `TaskService` and nothing runs.
     */
    notificationTasks?: "inline" | "queued";
}

export const createContextHandler = async (params: WorkflowsContextHandlerParams = {}) => {
    const { notificationTasks = "inline", ...handlerParams } = params;
    const handler = createCmsTestHandler({
        ...handlerParams,
        setup: async container => {
            WorkflowsFeature.register(container);
            // The app adapters register the model parsers; the engine tests stand in for them.
            container.register(TestWorkflowModelParser);
            /*
             * And the read access adapters: notifications check that their recipients can read
             * the content. Nobody can until a test adds them to `readableUsers`.
             */
            container.register(FakeReviewTargetReadAccess);
            // `ReviewSaver` aborts tasks through `TaskService`; the test containers have no
            // background-tasks feature. A test that needs another one registers it in `setup`.
            container.register(FakeTaskService);
            // Single review reads look at the step's task (stuck detection, R152).
            container.registerInstance(GetTaskUseCase, fakeGetTask);
            // Deleting a review cleans up the tasks of its step attempts (R256); recorded here.
            container.registerInstance(CleanupTaskSubtreeUseCase, recordingCleanup);
            // The review notifications task deletes its own record when it ends.
            container.registerInstance(DeleteTaskUseCase, recordingDeleteTask);
            if (notificationTasks === "inline") {
                container.registerInstance(
                    ReviewNotificationTaskTrigger,
                    new InlineReviewNotificationTaskTrigger(container)
                );
            }
            // The review notification handlers (R182) depend on the mailer and the websocket use
            // cases, which the test context does not provide. Inert instances, so no test sends a
            // mail or a frame; a test's own `registerInstance` in `params.setup` wins.
            container.registerInstance(MailerService, new RecordingMailer());
            // The e-mail transport sends through `SendMailUseCase`, which calls the instance above.
            SendMailFeature.register(container);
            container.registerInstance(
                WebsocketsListConnectionsUseCase,
                new FakeWebsocketConnections()
            );
            container.registerInstance(
                WebsocketsSendToConnectionsUseCase,
                new RecordingWebsocketsSend()
            );
            await params.setup?.(container);
        },
        permissions: params.permissions ?? [{ name: "*" }]
    });
    const context = await handler.getContext<WorkflowsTestContext>();

    return {
        handler,
        context,
        invoke: handler.invoke,
        createQuery: handler.createQuery,
        createMutation: handler.createMutation,
        introspect: handler.introspect
    };
};
