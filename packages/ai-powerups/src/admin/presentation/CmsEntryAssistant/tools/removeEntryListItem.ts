import type { AssistantClientTools } from "@webiny/app-admin";
import { findList } from "../findList.js";
import type { EntryEditorAccess } from "./EntryEditorAccess.js";
import { isRecord } from "./readInput.js";
import { readIndex } from "./readInput.js";
import { readString } from "./readInput.js";

export const createRemoveEntryListItemTool = (
    access: EntryEditorAccess
): AssistantClientTools.Tool => {
    return {
        name: "removeEntryListItem",
        description:
            "Removes an item from a list in the entry open in the editor. The items after it move up by one.",
        inputSchema: {
            type: "object",
            properties: {
                path: { type: "string", description: 'The list\'s path, e.g. "content".' },
                index: { type: "integer", description: "The item's position, from 0." }
            },
            required: ["path", "index"]
        },
        async execute(raw) {
            const input = isRecord(raw) ? raw : {};
            const path = readString(input, "path");
            const index = readIndex(input, "index");
            const form = access.form();
            const list = findList(form, path);
            if (index >= list.items.length) {
                throw new Error(`"${path}" has ${list.items.length} items, numbered from 0.`);
            }
            list.removeItem(index);
            return { removed: `${path}.${index}` };
        }
    };
};
