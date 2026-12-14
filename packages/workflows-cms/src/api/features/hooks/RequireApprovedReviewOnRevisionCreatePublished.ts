import { EntryRevisionBeforeCreateEventHandler } from "@webiny/api-headless-cms/features/contentEntry/CreateEntryRevisionFrom/index.js";
import { ApprovedReviewPublishRule } from "@webiny/workflows/api/features/publishRule/ApprovedReviewPublishRule/index.js";
import { ForcePublishMarkers } from "@webiny/workflows/api/features/publishRule/ForcePublishMarkers/index.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";

/*
 * Creating a revision as published is a publish on a model bound to a workflow (replaces D134 point
 * 2). A new revision has no review, so only force publish lets it through. The marker scope is opened
 * here because nothing after a create reads the marker. Private models are left to their app.
 */
class RequireApprovedReviewOnRevisionCreatePublishedImpl
    implements EntryRevisionBeforeCreateEventHandler.Interface
{
    public constructor(
        private publishRule: ApprovedReviewPublishRule.Interface,
        private forcePublishMarkers: ForcePublishMarkers.Interface
    ) {}

    public async handle(event: EntryRevisionBeforeCreateEventHandler.Event): Promise<void> {
        const { model, entry } = event.payload;
        if (entry.status !== "published") {
            return;
        }

        const namespace = CmsNamespace.forModel(model)?.toString();
        if (!namespace) {
            return;
        }

        const params: ApprovedReviewPublishRule.Params = {
            namespace,
            targetRevisionId: entry.id,
            allowForcePublish: true,
            newRevision: true
        };
        const allowed = await this.forcePublishMarkers.run(() => this.publishRule.check(params));
        if (allowed.isFail()) {
            throw allowed.error;
        }
    }
}

export const RequireApprovedReviewOnRevisionCreatePublished =
    EntryRevisionBeforeCreateEventHandler.createImplementation({
        implementation: RequireApprovedReviewOnRevisionCreatePublishedImpl,
        dependencies: [ApprovedReviewPublishRule, ForcePublishMarkers]
    });
