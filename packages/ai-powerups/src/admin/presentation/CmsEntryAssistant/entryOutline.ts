import { LayoutTree } from "@webiny/app-admin";
import type { FormModel } from "@webiny/app-admin";
import type { ILayoutTreeNode } from "@webiny/app-admin";
import { isObjectField } from "./isObjectField.js";

/**
 * Past this many characters the outline stops, and says so. The server drops page context details
 * over 8000 characters, and the rest of the entry's details need room too.
 */
const MAX_LENGTH = 5000;

/**
 * The fields of the entry open in the editor, one line each, for the assistant: the path a tool
 * takes, the type, the label, and what a list holds. Built from the tree the Layout panel shows
 * (`LayoutTree`), with tabs left out. Values are left out too; `getEntryValues` reads them.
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
        const indent = "  ".repeat(depth);
        const text = `${indent}- ${line}`;
        if (truncated || length + text.length > MAX_LENGTH) {
            truncated = true;
            return;
        }
        lines.push(text);
        length += text.length + 1;
    };

    const walk = (nodes: ILayoutTreeNode[], depth: number) => {
        for (const node of nodes) {
            if (node.kind === "tab") {
                walk(node.children, depth);
                continue;
            }
            const line = describeNode(node);
            push(depth, line);
            walk(node.children, depth + 1);
        }
    };

    const tree = LayoutTree.fromForm(form).nodes;
    walk(tree, 0);
    return { lines, truncated };
};

const describeNode = (node: ILayoutTreeNode): string => {
    if (node.kind === "item" && node.path) {
        const template = node.templateId ? `, template ${node.templateId}` : "";
        return `${node.path} (item${template})`;
    }
    if (!node.field || !node.path) {
        // The template level of a single templated object, which shares the object's path.
        return `template "${node.label}"`;
    }
    return describeField(node.field, node.path);
};

const describeField = (field: FormModel.FieldVM, path: string): string => {
    const label = field.label ? `: "${field.label}"` : "";
    const traits: string[] = [];

    if (isObjectField(field) && field.isList) {
        const noun = field.items.length === 1 ? "item" : "items";
        const items = `${field.items.length} ${noun}`;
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
