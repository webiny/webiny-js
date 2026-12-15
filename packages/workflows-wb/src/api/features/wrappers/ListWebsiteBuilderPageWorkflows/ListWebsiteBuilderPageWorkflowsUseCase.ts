import { WorkflowModels } from "@webiny/workflows/api/domain/workflow/WorkflowModels.js";
import { Result } from "@webiny/feature/api";
import { WorkflowsPermissions } from "@webiny/workflows/api/features/permissions/WorkflowsPermissions/index.js";
import { WbPermissions } from "@webiny/api-website-builder/features/permissions/abstractions.js";
import { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import { WbWorkflowReadCheck } from "../shared/WbWorkflowReadCheck.js";
import { WorkflowPersistenceError } from "@webiny/workflows/api/domain/workflow/errors.js";
import { WorkflowReaderView } from "@webiny/workflows/api/domain/workflow/WorkflowReaderView.js";
import { CurrentReviewViewer } from "@webiny/workflows/api/features/identity/CurrentReviewViewer/index.js";
import { ListWorkflowsUseCase } from "@webiny/workflows/api/features/workflow/ListWorkflows/index.js";
import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";
import { ListWebsiteBuilderPageWorkflowsUseCase as UseCase } from "./abstractions.js";

/** v1 binds one workflow per model (D15); a few extra cover the accepted save race (D41). */
const LIMIT = 10;

class ListWebsiteBuilderPageWorkflowsUseCaseImpl implements UseCase.Interface {
    public constructor(
        private viewer: CurrentReviewViewer.Interface,
        private workflowsPermissions: WorkflowsPermissions.Interface,
        private wbPermissions: WbPermissions.Interface,
        private listWorkflows: ListWorkflowsUseCase.Interface
    ) {}

    public async execute(): UseCase.Return {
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

        const listed = await this.listWorkflows.execute({
            where: { models_in: [WB_PAGE_NAMESPACE] },
            limit: LIMIT
        });
        if (listed.isFail()) {
            return Result.fail(listed.error);
        }
        const workflows = listed.value.items.filter(workflow =>
            WorkflowModels.from(workflow.models).isAppWorkflow(
                namespace => namespace === WB_PAGE_NAMESPACE
            )
        );
        if (canEdit) {
            return Result.ok(workflows);
        }
        return Result.ok(workflows.map(workflow => WorkflowReaderView.from(workflow).toWorkflow()));
    }
}

export const ListWebsiteBuilderPageWorkflowsUseCase = UseCase.createImplementation({
    implementation: ListWebsiteBuilderPageWorkflowsUseCaseImpl,
    dependencies: [CurrentReviewViewer, WorkflowsPermissions, WbPermissions, ListWorkflowsUseCase]
});
