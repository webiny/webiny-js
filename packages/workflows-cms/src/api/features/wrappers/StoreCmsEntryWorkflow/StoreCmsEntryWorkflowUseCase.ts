import { CmsNamespace } from "~/shared/CmsNamespace.js";
import { WorkflowModels } from "@webiny/workflows/api/domain/workflow/WorkflowModels.js";
import { Result } from "@webiny/feature/api";
import { CurrentReviewViewer } from "@webiny/workflows/api/features/identity/CurrentReviewViewer/index.js";
import { WorkflowsPermissions } from "@webiny/workflows/api/features/permissions/WorkflowsPermissions/index.js";
import { GetWorkflowUseCase } from "@webiny/workflows/api/features/workflow/GetWorkflow/index.js";
import { StoreWorkflowUseCase } from "@webiny/workflows/api/features/workflow/StoreWorkflow/index.js";
import { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import { WorkflowNotFoundError } from "@webiny/workflows/api/domain/workflow/errors.js";
import { WorkflowPersistenceError } from "@webiny/workflows/api/domain/workflow/errors.js";
import { WorkflowValidationError } from "@webiny/workflows/api/domain/workflow/errors.js";
import { CMS_MODELS_ONLY } from "../shared/cmsWorkflows.js";
import { StoreCmsEntryWorkflowUseCase as UseCase } from "./abstractions.js";

class StoreCmsEntryWorkflowUseCaseImpl implements UseCase.Interface {
    public constructor(
        private viewer: CurrentReviewViewer.Interface,
        private permissions: WorkflowsPermissions.Interface,
        private getWorkflow: GetWorkflowUseCase.Interface,
        private storeWorkflow: StoreWorkflowUseCase.Interface
    ) {}

    public async execute(input: UseCase.Input): UseCase.Return {
        const actor = this.viewer.getActor();
        if (actor.isFail()) {
            return Result.fail(actor.error);
        }
        let canEdit: boolean;
        try {
            canEdit = await this.permissions.canEdit();
        } catch (error) {
            return Result.fail(new WorkflowPersistenceError(error));
        }
        if (!canEdit) {
            return Result.fail(new WorkflowsNotAuthorizedError({ action: "manage workflows" }));
        }
        if (
            !WorkflowModels.from(input.workflow.models).belongTo(
                namespace => CmsNamespace.parse(namespace) !== null
            )
        ) {
            return Result.fail(new WorkflowValidationError(CMS_MODELS_ONLY, { field: "models" }));
        }

        const existing = await this.getWorkflow.execute({ id: input.workflow.id });
        if (existing.isFail() && !(existing.error instanceof WorkflowNotFoundError)) {
            return Result.fail(existing.error);
        }
        if (
            existing.isOk() &&
            !WorkflowModels.from(existing.value.models).isAppWorkflow(
                namespace => CmsNamespace.parse(namespace) !== null
            )
        ) {
            return Result.fail(new WorkflowNotFoundError({ id: input.workflow.id }));
        }

        return this.storeWorkflow.execute({
            workflow: input.workflow,
            savedOn: input.savedOn,
            actor: actor.value
        });
    }
}

export const StoreCmsEntryWorkflowUseCase = UseCase.createImplementation({
    implementation: StoreCmsEntryWorkflowUseCaseImpl,
    dependencies: [
        CurrentReviewViewer,
        WorkflowsPermissions,
        GetWorkflowUseCase,
        StoreWorkflowUseCase
    ]
});
