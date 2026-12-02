/**
 * Models tagged `$hidden:true` are internal system models (Tenant, Language, Webhook...), edited
 * through their own screens. Their entries get no comments: the API refuses threads on them, and
 * the admin shows no header toggle, no panel and no per-field markers.
 */
export const areCommentsEnabled = (model: { tags?: string[] }): boolean => {
    return !model.tags?.includes("$hidden:true");
};
