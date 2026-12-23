/**
 * Model tag that turns the AI assistant panel off in the model's entry editor. Internal models
 * (Tenant, Language, Webhook...) carry it.
 */
export const AI_ASSISTANT_DISABLED_TAG = "$aiAssistant:false";

export const isEntryAssistantEnabled = (model: { tags?: string[] }): boolean => {
    return !model.tags?.includes(AI_ASSISTANT_DISABLED_TAG);
};
