import { ContextPlugin, createRegisterExtensionPlugin } from "@webiny/handler";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { WcpContext } from "@webiny/api-core/features/wcp/WcpContext/index.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import {
    WORKFLOW_MODEL_ID,
    WorkflowModel as WorkflowPrivateModel
} from "./domain/workflow/workflowModel.js";
import {
    WORKFLOW_STATE_MODEL_ID,
    WorkflowStateModel as WorkflowStatePrivateModel
} from "./domain/workflowState/stateModel.js";
import { createWorkflowsSchema } from "~/graphql/workflows.js";
import { createWorkflowStateSchema } from "~/graphql/workflowState.js";
import { WorkflowModel } from "./domain/workflow/abstractions.js";
import { WorkflowStateModel } from "./domain/workflowState/abstractions.js";
import { WorkflowMapper } from "~/domain/workflow/WorkflowMapper.js";
import { WorkflowStateMapper } from "~/domain/workflowState/WorkflowStateMapper.js";
import { GetWorkflowFeature } from "~/features/workflow/GetWorkflow/feature.js";
import { ListWorkflowsFeature } from "~/features/workflow/ListWorkflows/feature.js";
import { CreateWorkflowFeature } from "~/features/workflow/CreateWorkflow/feature.js";
import { DeleteWorkflowFeature } from "~/features/workflow/DeleteWorkflow/feature.js";
import { UpdateWorkflowFeature } from "~/features/workflow/UpdateWorkflow/feature.js";
import { StoreWorkflowFeature } from "~/features/workflow/StoreWorkflow/feature.js";
import { WorkflowAppAccessFeature } from "~/features/workflow/WorkflowAppAccess/feature.js";
import { GetWorkflowStateFeature } from "~/features/workflowState/GetWorkflowState/feature.js";
import { GetTargetWorkflowStateFeature } from "~/features/workflowState/GetTargetWorkflowState/feature.js";
import { ListOwnWorkflowStatesFeature } from "~/features/workflowState/ListOwnWorkflowStates/feature.js";
import { ListWorkflowStatesFeature } from "~/features/workflowState/ListWorkflowStates/feature.js";
import { ListRequestedWorkflowStatesFeature } from "~/features/workflowState/ListRequestedWorkflowStates/feature.js";
import { CreateWorkflowStateFeature } from "~/features/workflowState/CreateWorkflowState/feature.js";
import { UpdateWorkflowStateFeature } from "~/features/workflowState/UpdateWorkflowState/feature.js";
import { CancelWorkflowStateFeature } from "~/features/workflowState/CancelWorkflowState/feature.js";
import { DeleteWorkflowStateFeature } from "~/features/workflowState/DeleteWorkflowState/feature.js";
import { DeleteTargetWorkflowStateFeature } from "~/features/workflowState/DeleteTargetWorkflowState/feature.js";
import { StartWorkflowStateStepFeature } from "~/features/workflowState/StartWorkflowStateStep/feature.js";
import { ApproveWorkflowStateStepFeature } from "~/features/workflowState/ApproveWorkflowStateStep/feature.js";
import { RejectWorkflowStateStepFeature } from "~/features/workflowState/RejectWorkflowStateStep/feature.js";
import { TakeOverWorkflowStateStepFeature } from "~/features/workflowState/TakeOverWorkflowStateStep/feature.js";
import { GetUserTeamsFeature } from "~/features/internal/GetUserTeams/feature.js";
import { HasWorkflowFeature } from "~/features/internal/HasWorkflow/feature.js";
import { ListNotificationTypesFeature } from "~/features/notifications/ListNotificationTypes/index.js";
import { NotificationTransportFeature } from "./features/notifications/NotificationTransport/index.js";
import { createNotificationsGraphQL } from "~/graphql/notifications.js";

export const createWorkflows = () => {
    const modelsPlugin = createRegisterExtensionPlugin(context => {
        context.container.register(WorkflowPrivateModel);
        context.container.register(WorkflowStatePrivateModel);
    });

    const workflowsContextPlugin = new ContextPlugin(async context => {
        const tenantContext = context.container.resolve(TenantContext);
        const identityContext = context.container.resolve(IdentityContext);
        const wcpContext = context.container.resolve(WcpContext);

        const hasTenant = tenantContext.getTenant();
        const canUseWorkflows = wcpContext.canUseWorkflows();
        if (!hasTenant) {
            return;
        }

        if (!canUseWorkflows) {
            return;
        }

        // Register private models
        context.container.register(WorkflowPrivateModel);
        context.container.register(WorkflowStatePrivateModel);

        // Fetch and register CMS models
        const getModel = context.container.resolve(GetModelUseCase);

        await identityContext.withoutAuthorization(async () => {
            const [workflowModel, workflowStateModel] = await Promise.all([
                getModel.execute(WORKFLOW_MODEL_ID),
                getModel.execute(WORKFLOW_STATE_MODEL_ID)
            ]);

            context.container.registerInstance(WorkflowModel, workflowModel.value);
            context.container.registerInstance(WorkflowStateModel, workflowStateModel.value);
        });

        // Register mappers
        context.container.register(WorkflowMapper);
        context.container.register(WorkflowStateMapper);

        // Register notification features
        ListNotificationTypesFeature.register(context.container);
        NotificationTransportFeature.register(context.container);

        // Register workflow features
        WorkflowAppAccessFeature.register(context.container);
        GetWorkflowFeature.register(context.container);
        ListWorkflowsFeature.register(context.container);
        CreateWorkflowFeature.register(context.container);
        DeleteWorkflowFeature.register(context.container);
        UpdateWorkflowFeature.register(context.container);
        StoreWorkflowFeature.register(context.container);

        // Register internal features
        GetUserTeamsFeature.register(context.container);
        HasWorkflowFeature.register(context.container);

        // Register workflow state features
        GetWorkflowStateFeature.register(context.container);
        GetTargetWorkflowStateFeature.register(context.container);
        ListOwnWorkflowStatesFeature.register(context.container);
        ListWorkflowStatesFeature.register(context.container);
        ListRequestedWorkflowStatesFeature.register(context.container);
        CreateWorkflowStateFeature.register(context.container);
        UpdateWorkflowStateFeature.register(context.container);
        CancelWorkflowStateFeature.register(context.container);
        DeleteWorkflowStateFeature.register(context.container);
        DeleteTargetWorkflowStateFeature.register(context.container);
        StartWorkflowStateStepFeature.register(context.container);
        ApproveWorkflowStateStepFeature.register(context.container);
        RejectWorkflowStateStepFeature.register(context.container);
        TakeOverWorkflowStateStepFeature.register(context.container);

        context.plugins.register(
            createNotificationsGraphQL(),
            createWorkflowsSchema(),
            createWorkflowStateSchema()
        );
    });

    workflowsContextPlugin.name = "workflows.context";

    return [workflowsContextPlugin, modelsPlugin];
};
