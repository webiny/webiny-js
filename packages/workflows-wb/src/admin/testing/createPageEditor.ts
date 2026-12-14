import { Editor } from "@webiny/app-website-builder/editorSdk/Editor.js";
import { WbPageStatus } from "@webiny/app-website-builder/constants.js";
import type { WbStatus } from "@webiny/app-website-builder/constants.js";
import type { IPageEditorDocument } from "~/admin/Components/PageEditor/pageEditorDocument.js";

export const createPageEditor = (
    pageStatus: WbStatus,
    title: string = "Home",
    createdById: string | null = null
): Editor<IPageEditorDocument> => {
    // The loaded page carries its location; the base Publish reads `location.folderId`.
    const document: IPageEditorDocument & { location: { folderId: string } } = {
        id: "page-1#0001",
        status: pageStatus,
        version: 1,
        state: {},
        properties: { title },
        extensions: {},
        metadata: {},
        bindings: {},
        elements: {},
        createdBy: createdById ? { id: createdById } : null,
        location: { folderId: "root" }
    };

    return new Editor<IPageEditorDocument>(document, {
        isReadOnly: pageStatus !== WbPageStatus.Draft
    });
};
