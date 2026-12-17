import { useEffect } from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { useDocumentEditor } from "@webiny/app-website-builder/DocumentEditor/index.js";
import { WbPageReviewFeature } from "~/admin/features/editorReview/feature.js";

export const PageReadOnlySync = createReactiveComponent(() => {
    const { session } = useFeature(WbPageReviewFeature);
    const editor = useDocumentEditor();
    const allowsEditing = session.presenter.vm.allowsEditing;

    useEffect(() => {
        const options = editor.getEditorOptions();
        editor.updateEditor(state => {
            state.isReadOnly = options.isReadOnly === true || !allowsEditing;
        });
    }, [editor, allowsEditing]);

    return null;
});
