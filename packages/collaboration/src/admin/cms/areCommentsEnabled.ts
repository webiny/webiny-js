import type { CmsModel } from "@webiny/app-headless-cms/types.js";

/**
 * Models tagged `$hidden:true` are internal system models (Tenant, Language, Webhook...), edited
 * through their own screens. Their entries get no comments: no header toggle, no panel, no
 * per-field markers.
 */
export const areCommentsEnabled = (model: Pick<CmsModel, "tags">): boolean => {
    return !model.tags?.includes("$hidden:true");
};
