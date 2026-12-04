import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";

const SINGLE_ENTRY_TAG = "singleEntry";
const PUBLISHING_DISABLED_TAG = "$publishing:false";

/**
 * A model is eligible for navigation menus when it is public, holds many entries
 * and its entries can be published.
 */
export function isNavigationModel(model: Pick<CmsModel, "isPrivate" | "tags">): boolean {
    if (model.isPrivate) {
        return false;
    }
    const tags = model.tags ?? [];
    if (tags.includes(SINGLE_ENTRY_TAG)) {
        return false;
    }
    return !tags.includes(PUBLISHING_DISABLED_TAG);
}
