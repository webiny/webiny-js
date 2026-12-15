import { createTestWcpLicense } from "@webiny/wcp/testing/createTestWcpLicense.js";
import { createTestOpenSearchClient } from "@webiny/api-opensearch/testing";
import { createRegisterExtensionPlugin } from "@webiny/handler";
import { createCmsTestHandler } from "@webiny/api-headless-cms-testing";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import type { CmsTestHandlerParams } from "@webiny/api-headless-cms-testing";
import { NoopFolderLevelPermissions } from "@webiny/api-aco/features/flp/FolderLevelPermissions/index.js";
import { createModelsPlugins } from "../__cms/models.js";
import { type ICreateModelsPluginsParams } from "../__cms/models.js";
import { WorkflowsFeature } from "@webiny/workflows/api";
import { CmsWorkflowsFeature } from "~/api/index.js";
import { registerFakeFolders } from "../__helpers/FakeFolders.js";
import { GetTaskUseCase } from "@webiny/background-tasks/api/features/GetTask/index.js";
import { CleanupTaskSubtreeUseCase } from "@webiny/background-tasks/api/features/CleanupTaskSubtree/index.js";
import { NoopGetTask } from "../__helpers/NoopGetTask.js";
import { NoopCleanupTaskSubtree } from "../__helpers/NoopCleanupTaskSubtree.js";
import { FakeTaskService } from "../__helpers/FakeTaskService.js";
import { ReviewNotificationTaskTrigger } from "@webiny/workflows/api/features/notifications/ReviewNotificationTaskTrigger/index.js";
import { NoopReviewNotificationTaskTrigger } from "../__helpers/NoopReviewNotificationTaskTrigger.js";
import { MailerService } from "@webiny/api-mailer";
import { SendMailFeature } from "@webiny/api-mailer/features/SendMail/feature.js";
import { WebsocketsListConnectionsUseCase } from "@webiny/api-websockets/exports/api.js";
import { WebsocketsSendToConnectionsUseCase } from "@webiny/api-websockets/exports/api.js";
import { InertMailer } from "../__helpers/InertMailer.js";
import { InertWebsocketConnections } from "../__helpers/InertWebsocketConnections.js";
import { InertWebsocketsSend } from "../__helpers/InertWebsocketsSend.js";
import { FakeWbWorkflowModelParser } from "../__helpers/FakeWbWorkflowModelParser.js";

const registerNoopFlp = createRegisterExtensionPlugin(context => {
    context.container.register(NoopFolderLevelPermissions);
});

export const createContextHandler = (
    params?: CmsTestHandlerParams & ICreateModelsPluginsParams
) => {
    const testLicence = createTestWcpLicense();

    const handler = createCmsTestHandler({
        ...params,
        legacyPlugins: [
            ...createModelsPlugins(params),
            registerNoopFlp,
            params?.legacyPlugins || []
        ],
        setup: container => {
            WorkflowsFeature.register(container);
            CmsWorkflowsFeature.register(container);
            container.register(FakeWbWorkflowModelParser);
            container.registerInstance(MailerService, new InertMailer());
            SendMailFeature.register(container);
            container.registerInstance(
                WebsocketsListConnectionsUseCase,
                new InertWebsocketConnections()
            );
            container.registerInstance(
                WebsocketsSendToConnectionsUseCase,
                new InertWebsocketsSend()
            );
            container.register(FakeTaskService);
            container.registerInstance(
                ReviewNotificationTaskTrigger,
                new NoopReviewNotificationTaskTrigger()
            );
            container.registerInstance(GetTaskUseCase, NoopGetTask);
            container.registerInstance(CleanupTaskSubtreeUseCase, NoopCleanupTaskSubtree);
            registerFakeFolders(container);
        },
        testProjectLicense: params?.testProjectLicense ?? testLicence
    });

    return {
        identity: { id: "id-12345678", type: "admin", displayName: "John Doe" },
        tenant: { id: "root" },
        opensearch: createTestOpenSearchClient(),
        handler,
        context: () => handler.getContext<CmsContext>(),
        invoke: handler.invoke,
        invokeCms: handler.invokeCms,
        createQuery: handler.createQuery,
        createMutation: handler.createMutation,
        introspect: handler.introspect
    };
};
