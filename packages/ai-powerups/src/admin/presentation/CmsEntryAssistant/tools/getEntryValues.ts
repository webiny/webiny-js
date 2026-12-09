import type { AssistantClientTools } from "@webiny/app-admin";
import { findField } from "../findField.js";
import type { EntryEditorAccess } from "./EntryEditorAccess.js";
import { isRecord } from "./readInput.js";

/** More than this is not something the model needs to read to change an entry. */
const MAX_VALUES_LENGTH = 12000;

const valueAt = (data: unknown, path: string): unknown => {
    let current: unknown = data;
    for (const part of path.split(".")) {
        if (Array.isArray(current)) {
            current = current[Number(part)];
        } else if (isRecord(current)) {
            current = current[part];
        } else {
            return undefined;
        }
    }
    return current;
};

const truncate = (values: unknown): unknown => {
    const json = JSON.stringify(values) ?? "null";
    if (json.length <= MAX_VALUES_LENGTH) {
        return values;
    }
    return {
        truncated: true,
        note: "Too long to return whole. Read a smaller part with the paths parameter.",
        start: json.slice(0, MAX_VALUES_LENGTH)
    };
};

export const createGetEntryValuesTool = (access: EntryEditorAccess): AssistantClientTools.Tool => {
    return {
        name: "getEntryValues",
        description:
            "Reads values of the entry open in the editor, as they are in the form now, including changes not saved yet. Without paths it returns the whole entry.",
        inputSchema: {
            type: "object",
            properties: {
                paths: {
                    type: "array",
                    items: { type: "string" },
                    description:
                        'Field paths from the entry outline, e.g. ["title", "content.1.heading"].'
                }
            }
        },
        async execute(raw) {
            const input = isRecord(raw) ? raw : {};
            const form = access.form();
            const data = form.getData();
            const paths = Array.isArray(input["paths"]) ? input["paths"] : [];
            if (paths.length === 0) {
                return { values: truncate(data) };
            }

            const values: Record<string, unknown> = {};
            for (const path of paths) {
                if (typeof path !== "string") {
                    throw new Error("Each path must be a string.");
                }
                findField(form, path);
                values[path] = valueAt(data, path) ?? null;
            }
            return { values: truncate(values) };
        }
    };
};
