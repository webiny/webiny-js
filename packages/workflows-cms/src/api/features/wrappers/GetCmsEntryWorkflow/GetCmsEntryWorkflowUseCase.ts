import { CmsNamespace } from "~/shared/CmsNamespace.js";
import { WorkflowModels } from "@webiny/workflows/api/domain/workflow/WorkflowModels.js";
import { Result } from "@webiny/feature/api";
import { CurrentReviewViewer } from "@webiny/workflows/api/features/identity/CurrentReviewViewer/index.js";
import { GetWorkflowUseCase } from "@webiny/workflows/api/features/workflow/GetWorkflow/index.js";
import {
    WorkflowNotFoundError,
    WorkflowPersistenceError
} from "@webiny/workflows/api/domain/workflow/errors.js";
import { WorkflowReaderView } from "@webiny/workflows/api/domain/workflow/WorkflowReaderView.js";
import { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import { WorkflowsPermissions } from "@webiny/workflows/api/features/permissions/WorkflowsPermissions/index.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { AccessControl } from "@webiny/api-headless-cms/features/shared/abstractions.js";
import { CmsWorkflowReadCheck } from "../shared/CmsWorkflowReadCheck.js";
import { GetCmsEntryWorkflowUseCase as UseCase } from "./abstractions.js";

class GetCmsEntryWorkflowUseCaseImpl implements UseCase.Interface {
    public constructor(
        private viewer: CurrentReviewViewer.Interface,
        private getWorkflow: GetWorkflowUseCase.Interface,
        private permissions: WorkflowsPermissions.Interface,
        private getModel: GetModelUseCase.Interface,
        private accessControl: AccessControl.Interface
    ) {}

    public async execute(input: UseCase.Input): UseCase.Return {
        const actor = this.viewer.getActor();
        if (actor.isFail()) {
            return Result.fail(actor.error);
        }

        const workflow = await this.getWorkflow.execute({ id: input.id });
        if (workflow.isFail()) {
            return Result.fail(workflow.error);
        }
        if (
            !WorkflowModels.from(workflow.value.models).isAppWorkflow(
                namespace => CmsNamespace.parse(namespace) !== null
            )
        ) {
            return Result.fail(new WorkflowNotFoundError({ id: input.id }));
        }
        // Security: workflow editors, or identities that can read entries of a bound model.
        let canRead: boolean;
        let canEdit: boolean;
        try {
            canEdit = await this.permissions.canEdit();
            const readCheck = CmsWorkflowReadCheck.from({
                permissions: this.permissions,
                getModel: this.getModel,
                accessControl: this.accessControl
            });
            canRead = await readCheck.canRead(workflow.value);
        } catch (error) {
            return Result.fail(new WorkflowPersistenceError(error));
        }
        if (!canRead) {
            return Result.fail(new WorkflowsNotAuthorizedError({ action: "read workflows" }));
        }
        if (canEdit) {
            return Result.ok(workflow.value);
        }
        return Result.ok(WorkflowReaderView.from(workflow.value).toWorkflow());
    }
}

export const GetCmsEntryWorkflowUseCase = UseCase.createImplementation({
    implementation: GetCmsEntryWorkflowUseCaseImpl,
    dependencies: [
        CurrentReviewViewer,
        GetWorkflowUseCase,
        WorkflowsPermissions,
        GetModelUseCase,
        AccessControl
    ]
});
