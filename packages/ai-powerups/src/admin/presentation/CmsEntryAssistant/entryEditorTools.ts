import type { AssistantClientTools } from "@webiny/app-admin";
import type { FormModel } from "@webiny/app-admin";
import { findField } from "./findField.js";
import { findList } from "./findList.js";
import { isObjectField } from "./isObjectField.js";

/**
 * What the tools need from the entry editor. Kept narrow so the tools can be tested with a form and
 * no editor. Values change the way the inputs change them, so the form validates, marks itself
 * dirty and shows the change at once.
 */
export interface EntryEditorAccess {
    /** The form of the entry open in the editor. */
    form(): FormModel.FormVM;
    /** Turns `{ tool, params }` envelopes into values: Lexical state, file references. */
    resolveValues(value: Record<string, unknown>): Promise<Record<string, unknown>>;
    /** The envelopes `resolveValues` understands, as the model needs to write them. */
    valueTools(): unknown[];
}

/** More than this is not something the model needs to read to change an entry. */
const MAX_VALUES_LENGTH = 12000;

const TEMPLATE_KEY = "_templateId";

/**
 * How to write values. The one-shot entry generator gives its model the same rules in
 * `api/features/CmsGenerateEntryContent/buildPrompt.ts`; these are the ones that hold for editing a
 * form as well. A change to one likely belongs in the other.
 */
const VALUE_RULES = `Values by field type:
- text, number, boolean, datetime, and fields with "one of": the plain value.
- A list field ("text, list" and the like): an array of those values.
- lexical (rich text): { "tool": "textToLexical", "params": { "text": "<html>" } }. Write semantic HTML: <h2>, <p>, <ul>, <strong> and so on.
- file: an envelope from the value tools below with the id of a real file. Never invent an id; leave the field alone when nothing fits.
- ref (a reference): { "id": "<id>", "modelId": "<model id>" }, where "id" is the "id" queryEntries returns for an entry that exists (not its "entryId").
- object: an object of its fields' values, or set its fields one by one by path.
- A list of objects or templates is changed item by item with addEntryListItem, moveEntryListItem and removeEntryListItem, and its items' fields by path.`;

const isRecord = (value: unknown): value is Record<string, unknown> => {
    return typeof value === "object" && value !== null && !Array.isArray(value);
};

const readString = (input: Record<string, unknown>, key: string): string => {
    const value = input[key];
    if (typeof value !== "string" || !value) {
        throw new Error(`"${key}" is required.`);
    }
    return value;
};

const readIndex = (input: Record<string, unknown>, key: string): number => {
    const value = input[key];
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
        throw new Error(`"${key}" must be a whole number, 0 or more.`);
    }
    return value;
};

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

/**
 * The entry editor's tools for the assistant. They run in the browser, against the form of the
 * entry open in the editor. A change shows in the form at once, and is saved when the user saves
 * the entry: the tools never save.
 */
export const createEntryEditorTools = (access: EntryEditorAccess): AssistantClientTools.Tool[] => {
    return [
        {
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
        },
        {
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
        },
        {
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
        },
        {
            name: "moveEntryListItem",
            description:
                "Moves an item of a list in the entry open in the editor to another position.",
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
        },
        {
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
        },
        {
            name: "listEntryValueTools",
            description:
                "Lists the value tools: the envelopes for values that need converting, such as rich text and files, with their parameters.",
            inputSchema: { type: "object", properties: {} },
            async execute() {
                return { valueTools: access.valueTools() };
            }
        }
    ];
};
