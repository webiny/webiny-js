import { EntryBeforeRepublishEventHandler } from "@webiny/api-headless-cms/features/contentEntry/RepublishEntry/index.js";
import { GetRevisionByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetRevisionById/index.js";
import { GetBoundWorkflowUseCase } from "@webiny/workflows/api/features/workflow/GetBoundWorkflow/index.js";
import { ApprovedReviewPublishRule } from "@webiny/workflows/api/features/publishRule/ApprovedReviewPublishRule/index.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";

/**
 * Publish rule for `republish<Model>(revision)` (D79, R53). `RepublishEntryUseCase` takes any
 * revision and publishes `EntryBeforeRepublish`, not `EntryBeforePublish`, so without this rule an
 * unapproved draft of a bound model could be published. The payload's `status` is already set to
 * published, so the stored revision is read as the caller: one that is already published is only
 * refreshed and allowed; any other needs what publish needs (`ApprovedReviewPublishRule`, force
 * publish included). Private
 * models are left to their app (R52); unbound models never read the revision or look up reviews;
 * failed lookups block (fail closed).
 */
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
