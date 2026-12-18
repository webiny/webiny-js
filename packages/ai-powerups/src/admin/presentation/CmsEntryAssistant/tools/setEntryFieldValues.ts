import type { AssistantClientTools } from "@webiny/app-admin";
import { findField } from "../findField.js";
import { isObjectField } from "../isObjectField.js";
import type { EntryEditorAccess } from "./EntryEditorAccess.js";
import { isRecord } from "./readInput.js";
import { VALUE_RULES } from "./valueRules.js";

export const createSetEntryFieldValuesTool = (
    access: EntryEditorAccess
): AssistantClientTools.Tool => {
    return {
        name: "setEntryFieldValues",
        description: `Sets fields of the entry open in the editor. Every path is checked before anything changes. The form shows the change at once; the entry is saved when the user saves it.\n\n${VALUE_RULES}`,
        inputSchema: {
            type: "object",
            properties: {
                values: {
                    type: "object",
                    description:
                        'Values by field path from the entry outline, e.g. { "title": "Hello", "content.0.heading": "Welcome" }.',
                    additionalProperties: true
                }
            },
            required: ["values"]
        },
        async execute(raw) {
            const input = isRecord(raw) ? raw : {};
            const values = input["values"];
            if (!isRecord(values) || Object.keys(values).length === 0) {
                throw new Error('"values" must be an object of values by field path.');
            }

            // Every path is checked first, so a bad one changes nothing.
            const form = access.form();
            const fields = Object.keys(values).map(path => {
                const field = findField(form, path);
                if (isObjectField(field) && field.isList) {
                    throw new Error(
                        `"${path}" is a list. Change its items with addEntryListItem, moveEntryListItem and removeEntryListItem.`
                    );
                }
                if (field.disabled) {
                    throw new Error(`"${path}" is read-only.`);
                }
                return { path, field };
            });

            const resolved = await access.resolveValues(values);
            for (const { path, field } of fields) {
                field.onChange(resolved[path]);
            }
            return { changed: fields.map(({ path }) => path) };
        }
    };
};
