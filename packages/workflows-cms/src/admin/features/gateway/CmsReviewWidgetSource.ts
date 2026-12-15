import { ListModelsUseCase } from "@webiny/app-headless-cms/features/model/listModels/abstractions.js";
import { ReviewWidgetSource } from "@webiny/workflows/admin/review/widgetSource/abstractions.js";
import { ContentTypes } from "~/admin/presentation/contentReviews/ContentTypes.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";
import { CmsReviewRowProvider } from "./CmsReviewRowProvider/abstractions.js";

/*
 * The CMS part of the shared dashboard widgets (D1): its row provider, and one namespace per
 * bindable model, the same as the Content Reviews list. The models load (cached by the CMS), so
 * the widgets follow the CMS namespaces once they arrive; a failed load (for example a user
 * without model read access) follows none, quietly.
 */
class CmsReviewWidgetSourceImpl implements ReviewWidgetSource.Interface {
    constructor(
        public readonly rowProvider: CmsReviewRowProvider.Interface,
        private listModels: ListModelsUseCase.Interface
    ) {}

    async listNamespaces(): Promise<string[]> {
        const result = await this.listModels.execute();
        if (result.isFail()) {
            return [];
        }
        return ContentTypes.fromModels(result.value).map(contentType => {
            return CmsNamespace.fromModelId(contentType.modelId).toString();
        });
    }
}

export const CmsReviewWidgetSource = ReviewWidgetSource.createImplementation({
    implementation: CmsReviewWidgetSourceImpl,
    dependencies: [CmsReviewRowProvider, ListModelsUseCase]
});
