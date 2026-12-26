import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";
import { WorkflowModels } from "@webiny/workflows/api/domain/workflow/WorkflowModels.js";
import { Result } from "@webiny/feature/api";
import { WorkflowsPermissions } from "@webiny/workflows/api/features/permissions/WorkflowsPermissions/index.js";
import { WbPermissions } from "@webiny/api-website-builder/features/permissions/abstractions.js";
import { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import { WbWorkflowReadCheck } from "../shared/WbWorkflowReadCheck.js";
import { WorkflowReaderView } from "@webiny/workflows/api/domain/workflow/WorkflowReaderView.js";
import { CurrentReviewViewer } from "@webiny/workflows/api/features/identity/CurrentReviewViewer/index.js";
import { GetWorkflowUseCase } from "@webiny/workflows/api/features/workflow/GetWorkflow/index.js";
import { WorkflowNotFoundError } from "@webiny/workflows/api/domain/workflow/errors.js";
import { WorkflowPersistenceError } from "@webiny/workflows/api/domain/workflow/errors.js";
import { GetWebsiteBuilderPageWorkflowUseCase as UseCase } from "./abstractions.js";

class GetWebsiteBuilderPageWorkflowUseCaseImpl implements UseCase.Interface {
    public constructor(
        private viewer: CurrentReviewViewer.Interface,
        private workflowsPermissions: WorkflowsPermissions.Interface,
        private wbPermissions: WbPermissions.Interface,
        private getWorkflow: GetWorkflowUseCase.Interface
    ) {}

    public async execute(input: UseCase.Input): UseCase.Return {
        const actor = this.viewer.getActor();
        if (actor.isFail()) {
            return Result.fail(actor.error);
        }
        let canRead: boolean;
        let canEdit: boolean;
        try {
            canEdit = await this.workflowsPermissions.canEdit();
            const readCheck = WbWorkflowReadCheck.from(
                this.workflowsPermissions,
                this.wbPermissions
            );
            canRead = await readCheck.canRead();
        } catch (error) {
            return Result.fail(new WorkflowPersistenceError(error));
        }
        if (!canRead) {
            return Result.fail(new WorkflowsNotAuthorizedError({ action: "read workflows" }));
        }

        const workflow = await this.getWorkflow.execute({ id: input.id });
        if (workflow.isFail()) {
            return Result.fail(workflow.error);
        }
        if (
            !WorkflowModels.from(workflow.value.models).isAppWorkflow(
                namespace => namespace === WB_PAGE_NAMESPACE
            )
        ) {
            return Result.fail(new WorkflowNotFoundError({ id: input.id }));
        }
        if (canEdit) {
            return Result.ok(workflow.value);
        }
        return Result.ok(WorkflowReaderView.from(workflow.value).toWorkflow());
    }
}

export const GetWebsiteBuilderPageWorkflowUseCase = UseCase.createImplementation({
    implementation: GetWebsiteBuilderPageWorkflowUseCaseImpl,
    dependencies: [CurrentReviewViewer, WorkflowsPermissions, WbPermissions, GetWorkflowUseCase]
});
