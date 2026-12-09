import type { AssistantClientTools } from "@webiny/app-admin";
import { findList } from "../findList.js";
import type { EntryEditorAccess } from "./EntryEditorAccess.js";
import { isRecord } from "./readInput.js";
import { readString } from "./readInput.js";
import { VALUE_RULES } from "./valueRules.js";

const TEMPLATE_KEY = "_templateId";

export const createAddEntryListItemTool = (
    access: EntryEditorAccess
): AssistantClientTools.Tool => {
    return {
        name: "addEntryListItem",
        description: `Adds an item to a list of objects or templates in the entry open in the editor, with values for its fields. A list of templates needs the template id from the entry outline.\n\n${VALUE_RULES}`,
        inputSchema: {
            type: "object",
            properties: {
                path: { type: "string", description: 'The list\'s path, e.g. "content".' },
                templateId: {
                    type: "string",
                    description: "For a list of templates: which template the item uses."
                },
                values: {
                    type: "object",
                    description: "The item's field values, by field name.",
                    additionalProperties: true
                }
            },
            required: ["path"]
        },
        async execute(raw) {
            const input = isRecord(raw) ? raw : {};
            const path = readString(input, "path");
            const form = access.form();
            const list = findList(form, path);
            const templateId = input["templateId"];
            const values = isRecord(input["values"]) ? input["values"] : {};

            if (list.isTemplated) {
                const ids = list.availableTemplates.map(template => template.id);
                if (typeof templateId !== "string" || !ids.includes(templateId)) {
                    throw new Error(
                        `"${path}" needs a templateId, one of: ${ids.join(", ") || "(none)"}.`
                    );
                }
            } else if (templateId !== undefined) {
                throw new Error(`"${path}" has no templates. Leave templateId out.`);
            }

            const resolved = await access.resolveValues(values);
            const index = list.items.length;
            if (typeof templateId === "string") {
                list.addItem({ ...resolved, [TEMPLATE_KEY]: templateId });
            } else {
                list.addItem(resolved);
            }
            return { path: `${path}.${index}` };
        }
    };
};
