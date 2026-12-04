import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { isSingletonModel } from "@webiny/api-headless-cms/domain/contentModel/isSingletonModel.js";
import { isPublishingEnabled } from "@webiny/api-headless-cms/domain/contentModel/isPublishingEnabled.js";

/**
 * A model is eligible for navigation menus when it is public, holds many entries
 * and its entries can be published.
 */
export function isNavigationModel(model: Pick<CmsModel, "isPrivate" | "tags">): boolean {
    if (model.isPrivate) {
        return false;
    }
    return !isSingletonModel(model) && isPublishingEnabled(model);
}
