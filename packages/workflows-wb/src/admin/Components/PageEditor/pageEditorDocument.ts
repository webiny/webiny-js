import type { EditorDocument } from "@webiny/app-website-builder/BaseEditor/hooks/useSelectFromDocument.js";
import type { WbStatus } from "@webiny/app-website-builder/constants.js";

export interface IPageEditorDocumentIdentity {
    id: string;
}

export interface IPageEditorDocument extends EditorDocument {
    status: WbStatus;
    savedOn?: string;
    modifiedOn?: string | null;
    createdBy?: IPageEditorDocumentIdentity | null;
}

export interface ISelectedPage {
    id: string;
    title: string;
    status: WbStatus;
    createdById: string | null;
}
