import type { CmsModel } from "~/types/model.js";
import { CMS_MODEL_LAYOUT_PANEL_DISABLED_TAG } from "~/constants.js";

/**
 * The entry editor shows its Layout panel (the field tree left of the form) unless the model is
 * tagged `$layoutPanel:false`. Internal models (Tenant, Language, Webhook...) carry it.
 */
export const isLayoutPanelEnabled = (model: Pick<CmsModel, "tags">): boolean => {
    return !model.tags?.includes(CMS_MODEL_LAYOUT_PANEL_DISABLED_TAG);
};
