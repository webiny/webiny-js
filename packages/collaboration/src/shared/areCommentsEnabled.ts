import { COLLABORATION_DISABLED_TAG } from "./constants.js";

/**
 * Models tagged `$collaboration:false` take no comments: the API refuses threads on their
 * entries, and the admin shows no header toggle, no panel and no per-field markers.
 */
export const areCommentsEnabled = (model: { tags?: string[] }): boolean => {
    return !model.tags?.includes(COLLABORATION_DISABLED_TAG);
};
