export const AI_ASSISTANT_DISABLED_TAG = "$aiAssistant:false";

export const isEntryAssistantEnabled = (model: { tags?: string[] }): boolean => {
    return !model.tags?.includes(AI_ASSISTANT_DISABLED_TAG);
};
