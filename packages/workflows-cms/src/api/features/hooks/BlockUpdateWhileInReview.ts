import { EntryBeforeUpdateEventHandler } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { ReviewTargetUpdateGuard } from "@webiny/workflows/api/features/review/ReviewTargetUpdateGuard/index.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";

/**
 * The save block (spec 9.2, D62, D80, D134, R54): on a model bound to a workflow, a revision with
 * an active review cannot be updated, including an approved or rejected one. Covers every public
 * CMS model; private models (the workflows' own) are skipped. Website Builder pages publish no
 * CMS entry events, so their adapter has its own update handler. Unbound models never look up reviews. Failed lookups block the update. Exempt, because they publish
 * other events: the `system.workflow` sync (`UpdateEntrySystemUseCase` publishes
 * `EntryBeforeUpdateSystem`) and revision-description changes (`UpdateRevisionDescriptionUseCase`
 * publishes `EntryBeforeUpdateRevisionDescription`; metadata only, not content). The rule itself
 * (binding lookup, review lookup, the automation bypass) is `ReviewTargetUpdateGuard`, shared with
 * the Website Builder page handler.
 */
class BlockUpdateWhileInReviewImpl implements EntryBeforeUpdateEventHandler.Interface {
    public constructor(private updateGuard: ReviewTargetUpdateGuard.Interface) {}

    public async handle(event: EntryBeforeUpdateEventHandler.Event): Promise<void> {
        const { model, original } = event.payload;
        const namespace = CmsNamespace.forModel(model)?.toString();
        if (!namespace) {
            return;
        }

        const checked = await this.updateGuard.check({
            model: namespace,
            targetRevisionId: original.id
        });
        if (checked.isFail()) {
            throw checked.error;
        }
    }
}

export const BlockUpdateWhileInReview = EntryBeforeUpdateEventHandler.createImplementation({
    implementation: BlockUpdateWhileInReviewImpl,
    dependencies: [ReviewTargetUpdateGuard]
});
