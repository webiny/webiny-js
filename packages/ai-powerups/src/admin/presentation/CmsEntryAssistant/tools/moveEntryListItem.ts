import type { AssistantClientTools } from "@webiny/app-admin";
import { findList } from "../findList.js";
import type { EntryEditorAccess } from "./EntryEditorAccess.js";
import { isRecord } from "./readInput.js";
import { readIndex } from "./readInput.js";
import { readString } from "./readInput.js";

export const createMoveEntryListItemTool = (
    access: EntryEditorAccess
): AssistantClientTools.Tool => {
    return {
        name: "moveEntryListItem",
        description: "Moves an item of a list in the entry open in the editor to another position.",
        inputSchema: {
            type: "object",
            properties: {
                path: { type: "string", description: 'The list\'s path, e.g. "content".' },
                from: { type: "integer", description: "The item's position now, from 0." },
                to: { type: "integer", description: "Its new position, from 0." }
            },
            required: ["path", "from", "to"]
        },
        async execute(raw) {
            const input = isRecord(raw) ? raw : {};
            const path = readString(input, "path");
            const from = readIndex(input, "from");
            const to = readIndex(input, "to");
            const form = access.form();
            const list = findList(form, path);
            const count = list.items.length;
            if (from >= count || to >= count) {
                throw new Error(`"${path}" has ${count} items, numbered from 0.`);
            }
            list.moveItem(from, to);
            return { moved: `${path}.${from}`, to: `${path}.${to}` };
        }
    };
};
