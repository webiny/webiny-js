import type { ContentEntryFormPresenter } from "@webiny/app-headless-cms/exports/admin/cms/entry/editor.js";
import type { EntryEditorAssistantConnector } from "./abstractions.js";

/**
 * The entry editor as the connector reads it, from the CMS entry form presenter. The presenter
 * lives in the entry view's own container, which the connector can't reach, so the editor hands it
 * over through this.
 */
export const createEntryEditorSource = (
    presenter: ContentEntryFormPresenter.Interface
): EntryEditorAssistantConnector.Source => {
    return {
        state: () => {
            const { form, model, entry, status } = presenter.vm;
            if (!form) {
                return null;
            }
            return {
                modelId: model.modelId,
                modelName: model.name,
                entryId: entry?.id || null,
                title: entry?.meta?.title || null,
                status: status ?? null,
                form
            };
        },
        canEdit: () => presenter.vm.canSave
    };
};
