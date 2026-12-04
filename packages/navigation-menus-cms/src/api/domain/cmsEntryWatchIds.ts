/**
 * The watch ids of a CMS entry: the entry itself and its model.
 */
export const getCmsEntryWatchIds = (entryId: string, modelId: string): string[] => {
    return [`cms:entry:${entryId}`, `cms:model:${modelId}`];
};

/**
 * The watch ids of many CMS entries of one model: every entry once, plus the model once.
 */
export const getCmsEntriesWatchIds = (entryIds: string[], modelId: string): string[] => {
    return [
        ...new Set([...entryIds.map(entryId => `cms:entry:${entryId}`), `cms:model:${modelId}`])
    ];
};

/**
 * The watch id of a CMS model definition.
 */
export const getCmsModelDefWatchIds = (modelId: string): string[] => {
    return [`cms:modelDef:${modelId}`];
};
