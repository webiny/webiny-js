import { EntryBeforeRepublishEventHandler } from "@webiny/api-headless-cms/features/contentEntry/RepublishEntry/index.js";
import { GetRevisionByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetRevisionById/index.js";
import { GetBoundWorkflowUseCase } from "@webiny/workflows/api/features/workflow/GetBoundWorkflow/index.js";
import { ApprovedReviewPublishRule } from "@webiny/workflows/api/features/publishRule/ApprovedReviewPublishRule/index.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";

class RequireApprovedReviewOnRepublishImpl implements EntryBeforeRepublishEventHandler.Interface {
    public constructor(
        private getRevisionById: GetRevisionByIdUseCase.Interface,
        private getBoundWorkflow: GetBoundWorkflowUseCase.Interface,
        private publishRule: ApprovedReviewPublishRule.Interface
    ) {}

    public async handle(event: EntryBeforeRepublishEventHandler.Event): Promise<void> {
        const { model, entry } = event.payload;
        const namespace = CmsNamespace.forModel(model)?.toString();
        if (!namespace) {
            return;
        }

        const bound = await this.getBoundWorkflow.execute({ model: namespace });
        if (bound.isFail()) {
            throw bound.error;
        }
        if (!bound.value) {
            return;
        }

        const stored = await this.getRevisionById.execute(model, entry.id);
        if (stored.isFail()) {
            throw stored.error;
        }
        if (stored.value.status === "published") {
            return;
        }

        const allowed = await this.publishRule.check({
            namespace,
            targetRevisionId: entry.id,
            allowForcePublish: true
        });
        if (allowed.isFail()) {
            throw allowed.error;
        }
    }
}

export const RequireApprovedReviewOnRepublish =
    EntryBeforeRepublishEventHandler.createImplementation({
        implementation: RequireApprovedReviewOnRepublishImpl,
        dependencies: [GetRevisionByIdUseCase, GetBoundWorkflowUseCase, ApprovedReviewPublishRule]
    });
