import { ListModelsUseCase } from "@webiny/app-headless-cms/features/model/listModels/abstractions.js";
import { ReviewWidgetSource } from "@webiny/app-workflows/review/widgetSource/abstractions.js";
import { toContentTypes } from "~/presentation/contentReviews/toContentTypes.js";
import { createAppName } from "~/utils/appName.js";
import { CmsReviewRowProvider } from "./CmsReviewRowProvider/abstractions.js";

/*
 * The CMS part of the shared dashboard widgets (D1): its row provider, and one namespace per
 * bindable model, the same as the Content Reviews list. The models load (cached by the CMS), so
 * the widgets follow the CMS namespaces once they arrive; a failed load follows none.
 */
class CmsReviewWidgetSourceImpl implements ReviewWidgetSource.Interface {
    constructor(
        public readonly rowProvider: CmsReviewRowProvider.Interface,
        private listModels: ListModelsUseCase.Interface
    ) {}

    async listNamespaces(): Promise<string[]> {
        const result = await this.listModels.execute();
        if (result.isFail()) {
            console.error(
                "[CmsReviewWidgetSource] Could not load the content models.",
                result.error
            );
            return [];
        }
        return toContentTypes(result.value).map(contentType => {
            return createAppName(contentType);
        });
    }
}

export const CmsReviewWidgetSource = ReviewWidgetSource.createImplementation({
    implementation: CmsReviewWidgetSourceImpl,
    dependencies: [CmsReviewRowProvider, ListModelsUseCase]
});
