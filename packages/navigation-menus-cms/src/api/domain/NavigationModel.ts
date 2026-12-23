import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { isSingletonModel } from "@webiny/api-headless-cms/domain/contentModel/isSingletonModel.js";
import { isPublishingEnabled } from "@webiny/api-headless-cms/domain/contentModel/isPublishingEnabled.js";

export class NavigationModel {
    static isEligible(model: Pick<CmsModel, "isPrivate" | "tags">): boolean {
        if (model.isPrivate) {
            return false;
        }
        return !isSingletonModel(model) && isPublishingEnabled(model);
    }
}
