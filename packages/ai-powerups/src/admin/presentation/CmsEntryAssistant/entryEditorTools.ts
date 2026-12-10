import type { AssistantClientTools } from "@webiny/app-admin";
import type { EntryEditorAccess } from "./tools/EntryEditorAccess.js";
import { createGetEntryValuesTool } from "./tools/getEntryValues.js";
import { createSetEntryFieldValuesTool } from "./tools/setEntryFieldValues.js";
import { createAddEntryListItemTool } from "./tools/addEntryListItem.js";
import { createMoveEntryListItemTool } from "./tools/moveEntryListItem.js";
import { createRemoveEntryListItemTool } from "./tools/removeEntryListItem.js";
import { createListEntryValueToolsTool } from "./tools/listEntryValueTools.js";

export type { EntryEditorAccess } from "./tools/EntryEditorAccess.js";

/**
 * The entry editor's tools for the assistant. They run in the browser, against the form of the
 * entry open in the editor. A change shows in the form at once, and is saved when the user saves
 * the entry: the tools never save.
 */
export const createEntryEditorTools = (access: EntryEditorAccess): AssistantClientTools.Tool[] => {
    return [
        createGetEntryValuesTool(access),
        createSetEntryFieldValuesTool(access),
        createAddEntryListItemTool(access),
        createMoveEntryListItemTool(access),
        createRemoveEntryListItemTool(access),
        createListEntryValueToolsTool(access)
    ];
};
