import { ReviewableModel } from "~/admin/utils/ReviewableModel.js";
import type { ContentType } from "./abstractions.js";
import type { ListedModel } from "./abstractions.js";

export class ContentTypes {
    /*
     * The content types a Content Reviews list can show: bindable models that are not being deleted,
     * sorted by name. Only reviewable models (`ReviewableModel`) are kept.
     */
    static fromModels(models: ListedModel[]): ContentType[] {
        const bindable = models.filter(model => {
            if (model.isBeingDeleted) {
                return false;
            }
            return ReviewableModel.from(model).isReviewable();
        });

        return bindable
            .map(model => {
                return { modelId: model.modelId, name: model.name };
            })
            .sort((a, b) => a.name.localeCompare(b.name));
    }
}
