import type { AssistantClientTools } from "@webiny/app-admin";
import type { EntryEditorAccess } from "./EntryEditorAccess.js";

export const createListEntryValueToolsTool = (
    access: EntryEditorAccess
): AssistantClientTools.Tool => {
    return {
        name: "listEntryValueTools",
        description:
            "Lists the value tools: the envelopes for values that need converting, such as rich text and files, with their parameters.",
        inputSchema: { type: "object", properties: {} },
        async execute() {
            return { valueTools: access.valueTools() };
        }
    };
};
