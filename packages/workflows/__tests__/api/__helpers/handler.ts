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
import { WebsocketsListConnectionsUseCase } from "@webiny/api-websockets/exports/api.js";
import { WebsocketsSendToConnectionsUseCase } from "@webiny/api-websockets/exports/api.js";
import { RecordingMailer } from "./RecordingMailer.js";
import { FakeWebsocketConnections } from "./FakeWebsocketConnections.js";
import { RecordingWebsocketsSend } from "./RecordingWebsocketsSend.js";
import { FakeReviewTargetReadAccess } from "./FakeReviewTargetReadAccess.js";
import { TestWorkflowModelParser } from "./TestWorkflowModelParser.js";

export interface WorkflowsTestContext {
    container: Container;
}

export interface WorkflowsContextHandlerParams extends CmsTestHandlerParams {
    notificationTasks?: "inline" | "queued";
}

export const createContextHandler = async (params: WorkflowsContextHandlerParams = {}) => {
    const { notificationTasks = "inline", ...handlerParams } = params;
    const handler = createCmsTestHandler({
        ...handlerParams,
        setup: async container => {
            WorkflowsFeature.register(container);
            container.register(TestWorkflowModelParser);
            container.register(FakeReviewTargetReadAccess);
            container.register(FakeTaskService);
            container.registerInstance(GetTaskUseCase, fakeGetTask);
            container.registerInstance(CleanupTaskSubtreeUseCase, recordingCleanup);
            container.registerInstance(DeleteTaskUseCase, recordingDeleteTask);
            if (notificationTasks === "inline") {
                container.registerInstance(
                    ReviewNotificationTaskTrigger,
                    new InlineReviewNotificationTaskTrigger(container)
                );
            }
            container.registerInstance(MailerService, new RecordingMailer());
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
