import type { AssistantPageContext } from "@webiny/app-admin";
import type { FormModel } from "@webiny/app-admin";
import { entryOutline } from "./entryOutline.js";

const TOOLS_HINT =
    "Change this entry with the entry editor tools (setEntryFieldValues, addEntryListItem and the rest), using the field paths in the outline. Read current values with getEntryValues first when a change depends on them. Changes show in the form at once but are not saved: the user reviews them and saves the entry. Don't say the entry is saved, and don't use the server's entry tools on this entry, since they would bypass the form.";

export interface EntryEditorState {
    modelId: string;
    modelName: string;
    entryId: string | null;
    title: string | null;
    status: string | null;
    form: FormModel.FormVM;
}

/**
 * The entry open in the editor, as the assistant is told of it: the model, the entry's id, title and
 * status, and an outline of its fields with the paths the tools take. No values; `getEntryValues`
 * reads them.
 */
export const describeEntry = (state: EntryEditorState): AssistantPageContext.Data => {
    const { lines, truncated } = entryOutline(state.form);
    const title = state.title || "Untitled";

    const details: Record<string, unknown> = {
        modelId: state.modelId,
        model: state.modelName,
        title,
        fields: lines,
        tools: TOOLS_HINT
    };
    if (state.entryId) {
        details["entryId"] = state.entryId;
    } else {
        details["newEntry"] = true;
    }
    if (state.status) {
        details["status"] = state.status;
    }
    if (truncated) {
        details["fieldsTruncated"] = true;
    }

    return {
        view: `The Headless CMS entry editor, editing the ${state.modelName} entry "${title}"`,
        details
    };
};
