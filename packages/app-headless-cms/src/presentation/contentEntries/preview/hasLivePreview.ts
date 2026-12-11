import type { CmsModel } from "~/types.js";

/** True when the entry editor shows a live preview for this model: it has a preview path. */
export const hasLivePreview = (model: CmsModel | null | undefined): boolean => {
    return !!model?.settings?.previewPath;
};
