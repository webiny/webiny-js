/** The watch id of one CMS entry. */
export const cmsEntryWatchId = (entryId: string): string => {
    return `cms:entry:${entryId}`;
};

/** The watch id of every entry event of one CMS model. */
export const cmsModelWatchId = (modelId: string): string => {
    return `cms:model:${modelId}`;
};

/** The watch id of the definition of one CMS model. */
export const cmsModelDefWatchId = (modelId: string): string => {
    return `cms:modelDef:${modelId}`;
};
