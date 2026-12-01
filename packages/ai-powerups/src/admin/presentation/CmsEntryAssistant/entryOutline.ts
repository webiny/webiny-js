import type { FormModel } from "@webiny/app-admin";
import { isEditable, isObjectField, layoutFields } from "./formFields.js";

type FieldVM = FormModel.FieldVM;

/**
 * Past this many characters the outline stops, and says so. The server drops page context details
 * over 8000 characters, and the rest of the entry's details need room too.
 */
const MAX_LENGTH = 5000;

/**
 * The fields of the entry open in the editor, one line each, for the assistant: the path a tool
 * takes, the type, the label, and what a list holds. Values are left out; `getEntryValues` reads
 * them.
 *
 *   - title (text, required): "Title"
 *   - content (list of templates hero "Hero", banner "Banner"; 2 items): "Content"
 *     - content.0 (item, template hero)
 *       - content.0.heading (text): "Heading"
 */
export const entryOutline = (form: FormModel.FormVM): { lines: string[]; truncated: boolean } => {
    const lines: string[] = [];
    let length = 0;
    let truncated = false;

    const push = (depth: number, line: string) => {
        const text = `${"  ".repeat(depth)}- ${line}`;
        if (truncated || length + text.length > MAX_LENGTH) {
            truncated = true;
            return;
        }
        lines.push(text);
        length += text.length + 1;
    };

    const walk = (fields: FieldVM[], prefix: string, depth: number) => {
        for (const field of fields) {
            const path = prefix ? `${prefix}.${field.name}` : field.name;
            push(depth, describeField(field, path));

            if (!isObjectField(field)) {
                continue;
            }
            if (!field.isList) {
                walk(field.fields.filter(isEditable), path, depth + 1);
                continue;
            }
            field.items.forEach((item, index) => {
                const itemPath = `${path}.${index}`;
                const template = item.templateId ? `, template ${item.templateId}` : "";
                push(depth + 1, `${itemPath} (item${template})`);
                walk(item.fields.filter(isEditable), itemPath, depth + 2);
            });
        }
    };

    walk(layoutFields(form.layout), "", 0);
    return { lines, truncated };
};

const describeField = (field: FieldVM, path: string): string => {
    const label = field.label ? `: "${field.label}"` : "";
    const traits: string[] = [];

    if (isObjectField(field) && field.isList) {
        const items = `${field.items.length} ${field.items.length === 1 ? "item" : "items"}`;
        if (field.isTemplated) {
            const templates = field.availableTemplates
                .map(template => `${template.id} "${template.label}"`)
                .join(", ");
            traits.push(`list of templates ${templates}; ${items}`);
        } else {
            traits.push(`list of objects; ${items}`);
        }
    } else if (field.isList) {
        traits.push(`${field.type}, list`);
    } else {
        traits.push(field.type);
    }

    if (field.required) {
        traits.push("required");
    }
    if (field.disabled) {
        traits.push("read-only");
    }
    if (field.options && field.options.length > 0) {
        const values = field.options.map(option => JSON.stringify(option.value)).join(" | ");
        traits.push(`one of ${values}`);
    }

    return `${path} (${traits.join(", ")})${label}`;
};
