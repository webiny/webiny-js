import { COLLABORATION_DISABLED_TAG } from "./constants.js";

/**
 * Models tagged `$collaboration:false` keep no activity log: the API records no writes to their
 * entries, and the entry editor shows no activity panel.
 */
export const isActivityLogEnabled = (model: { tags?: string[] }): boolean => {
    return !model.tags?.includes(COLLABORATION_DISABLED_TAG);
};
