import React, { useEffect } from "react";
import debounce from "lodash/debounce.js";
import { useFeature } from "@webiny/app";
import { useToast } from "@webiny/admin-ui";
import { useDocumentEditor } from "~/DocumentEditor/index.js";
import { useUpdatePage } from "~/features/pages/index.js";
import { isGlobalOnlyChange } from "~/presentation/globals/overrides/isGlobalOnlyChange.js";
import { PageGlobalComponentsFeature } from "./GlobalComponents/feature.js";

const PageAutoSaveAction = () => {
    const editor = useDocumentEditor();

    const toast = useToast();
    const { updatePage } = useUpdatePage();
    const { presenter: globalComponents } = useFeature(PageGlobalComponentsFeature);

    // The page as stored: without global instances, with its overrides of globals and layout elements.
    // A failed save must not pass silently: the user would think their edits are stored.
    const savePage = debounce(async page => {
        const result = await updatePage(globalComponents.toStoredDocument(page));
        if (result.isFail()) {
            toast.showWarningToast({
                title: "Could not save the page.",
                description: result.error.message
            });
        }
        return result;
    }, 500);

    useEffect(() => {
        // A global's changes saved for this page only are page data: save the page.
        const offOverrides = globalComponents.onOverridesChange(() => {
            if (!editor.getEditorState().read().isReadOnly) {
                void savePage(editor.getDocumentState().toJson());
            }
        });

        const offChanges = editor.onDocumentStateChange(async event => {
            const isReadOnly = editor.getEditorState().read().isReadOnly;
            if (isReadOnly) {
                return;
            }

            const { state } = event;
            if (isGlobalOnlyChange(event.diff, state.elements)) {
                return;
            }

            editor.updateEditor(state => {
                state.autoSaving = true;
            });

            await savePage(state);

            setTimeout(() => {
                editor.updateEditor(state => {
                    state.autoSaving = false;
                });
            }, 500);
        });

        return () => {
            offOverrides();
            offChanges();
        };
    }, []);

    return null;
};

export const PageAutoSave = () => {
    return <PageAutoSaveAction />;
};
