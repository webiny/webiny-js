import { Result } from "@webiny/feature/api";
import { ListModelsUseCase } from "@webiny/api-headless-cms/features/contentModel/ListModels/index.js";
import { ReviewPersistenceError } from "@webiny/api-workflows/domain/review/errors.js";
import { ReviewListReadFilterProvider } from "@webiny/api-workflows/features/review/ReviewListReadFilterProvider/index.js";
import { isBindableModel } from "~/utils/isBindableModel.js";
import { CmsEntryReviewReadFilter } from "./CmsEntryReviewReadFilter/index.js";

/** `ListModelsUseCase` fails with this when the identity can read no model at all. */
const MODEL_NOT_AUTHORIZED = "Cms/Model/NotAuthorized";

/**
 * The `cms.*` part of the review list across apps (D1, C1): the read filter of the CMS review
 * list over every bindable model the viewer can list (R94). Permissions and folder rules only.
 */
class CmsEntryReviewListReadFilterProviderImpl implements ReviewListReadFilterProvider.Interface {
    public constructor(
        private listModels: ListModelsUseCase.Interface,
        private readFilter: CmsEntryReviewReadFilter.Interface
    ) {}

    public async build(): ReviewListReadFilterProvider.Return {
        let models: Awaited<ListModelsUseCase.Return>;
        try {
            models = await this.listModels.execute({ includePrivate: false, includePlugins: true });
        } catch (error) {
            const message = String(error);
            const cause = error instanceof Error ? error : new Error(message);
            const persistenceError = new ReviewPersistenceError(cause);
            return Result.fail(persistenceError);
        }
        if (models.isFail() && models.error.code !== MODEL_NOT_AUTHORIZED) {
            const persistenceError = new ReviewPersistenceError(models.error);
            return Result.fail(persistenceError);
        }
        const listedModels = (models.isOk() ? models.value : []).filter(model =>
            isBindableModel(model)
        );
        return this.readFilter.build(listedModels);
    }
}

export const CmsEntryReviewListReadFilterProvider =
    ReviewListReadFilterProvider.createImplementation({
        implementation: CmsEntryReviewListReadFilterProviderImpl,
        dependencies: [ListModelsUseCase, CmsEntryReviewReadFilter]
    });
