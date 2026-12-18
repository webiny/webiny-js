import { Result } from "@webiny/feature/api";
import { GetBoundWorkflowUseCase } from "@webiny/workflows/api/features/workflow/GetBoundWorkflow/index.js";
import { WorkflowsPermissions } from "@webiny/workflows/api/features/permissions/WorkflowsPermissions/index.js";
import type { WorkflowPersistenceError } from "@webiny/workflows/api/domain/workflow/errors.js";
import { UpdateVariantUseCase } from "@webiny/api-website-builder/features/variants/UpdateVariant/index.js";
import { GetVariantByIdUseCase } from "@webiny/api-website-builder/features/variants/GetVariantById/index.js";
import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";
import { VariantForcePublishRequiredError } from "~/api/domain/variant/VariantForcePublishRequiredError.js";

declare module "@webiny/api-website-builder/features/variants/UpdateVariant/abstractions/UpdateVariantUseCase.js" {
    interface IUpdateVariantUseCaseErrors {
        forcePublishRequired: VariantForcePublishRequiredError;
        workflowPersistence: WorkflowPersistenceError;
    }
}

class RequireForcePublishOnVariantReadyDecoratorImpl implements UpdateVariantUseCase.Interface {
    public constructor(
        private getBoundWorkflow: GetBoundWorkflowUseCase.Interface,
        private workflowsPermissions: WorkflowsPermissions.Interface,
        private getVariantById: GetVariantByIdUseCase.Interface,
        private decoratee: UpdateVariantUseCase.Interface
    ) {}

    public async execute(params: UpdateVariantUseCase.Params): UpdateVariantUseCase.Return {
        const bound = await this.getBoundWorkflow.execute({ model: WB_PAGE_NAMESPACE });
        if (bound.isFail()) {
            return Result.fail(bound.error);
        }
        if (!bound.value) {
            return this.decoratee.execute(params);
        }
        if (await this.workflowsPermissions.canForcePublish(WB_PAGE_NAMESPACE)) {
            return this.decoratee.execute(params);
        }
        const status = params.data.status ?? "draft";
        if (status !== "draft") {
            return Result.fail(new VariantForcePublishRequiredError());
        }

        const stored = await this.getVariantById.execute(params.id);
        if (stored.isFail()) {
            return Result.fail(stored.error);
        }
        if (stored.value.status !== "draft") {
            return Result.fail(new VariantForcePublishRequiredError());
        }
        return this.decoratee.execute(params);
    }
}

export const RequireForcePublishOnVariantReadyDecorator = UpdateVariantUseCase.createDecorator({
    decorator: RequireForcePublishOnVariantReadyDecoratorImpl,
    dependencies: [GetBoundWorkflowUseCase, WorkflowsPermissions, GetVariantByIdUseCase]
});
