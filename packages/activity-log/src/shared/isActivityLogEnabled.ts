import { COLLABORATION_DISABLED_TAG } from "./constants.js";

// The activity log is a collaboration feature, so the tag that turns comments off turns it off too.
export const isActivityLogEnabled = (model: { tags?: string[] }): boolean => {
    return !model.tags?.includes(COLLABORATION_DISABLED_TAG);
};
