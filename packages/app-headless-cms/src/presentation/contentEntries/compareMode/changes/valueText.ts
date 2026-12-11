import { parseIdentifier } from "@webiny/utils/parseIdentifier.js";
import type { CmsDynamicZoneTemplate } from "~/types.js";
import type { CmsModelField } from "~/types.js";

/** How long an item summary gets before it is cut. */
const SUMMARY_LENGTH = 140;

const TEMPLATE_ID = "_templateId";

/** The words of a rich text value: the `text` of every node, paragraphs apart. */
const richText = (value: unknown): string => {
    let tree = value;
    if (typeof value === "string") {
        try {
            tree = JSON.parse(value);
        } catch {
            return value;
        }
    }
    const blocks: string[] = [];
    const walk = (node: unknown, line: string[]): void => {
        if (!node || typeof node !== "object") {
            return;
        }
        const record = node as { text?: unknown; children?: unknown; root?: unknown };
        if (record.root) {
            walk(record.root, line);
            return;
        }
        if (typeof record.text === "string") {
            line.push(record.text);
        }
        if (Array.isArray(record.children)) {
            const isBlock = record.children.some(child => {
                return !!child && typeof child === "object" && "children" in child;
            });
            if (isBlock) {
                for (const child of record.children) {
                    const childLine: string[] = [];
                    walk(child, childLine);
                    if (childLine.length > 0) {
                        blocks.push(childLine.join(""));
                    }
                }
                return;
            }
            for (const child of record.children) {
                walk(child, line);
            }
        }
    };
    const line: string[] = [];
    walk(tree, line);
    if (line.length > 0) {
        blocks.push(line.join(""));
    }
    return blocks.join("\n");
};

/** The file name of a file URL, without the folders and the query. */
export const fileName = (value: unknown): string => {
    const url = String(value);
    const path = url.split("?")[0];
    const name = path.split("/").pop() || url;
    try {
        return decodeURIComponent(name);
    } catch {
        return name;
    }
};

const refText = (value: unknown): string => {
    if (!value || typeof value !== "object") {
        return String(value ?? "");
    }
    const ref = value as { modelId?: string; id?: string; entryId?: string };
    const entryId = ref.entryId || (ref.id ? parseIdentifier(ref.id).id : "");
    return ref.modelId ? `${ref.modelId} ${entryId}` : entryId;
};

const isEmpty = (value: unknown): boolean => {
    if (value === null || value === undefined || value === "") {
        return true;
    }
    return Array.isArray(value) && value.length === 0;
};

/** The fields of an object or dynamic zone value. */
export const childFields = (
    field: CmsModelField,
    value: unknown,
    template?: CmsDynamicZoneTemplate | null
): CmsModelField[] => {
    if (field.type === "dynamicZone") {
        if (template) {
            return template.fields ?? [];
        }
        const templates = field.settings?.templates ?? [];
        const templateId = (value as Record<string, unknown> | null)?.[TEMPLATE_ID];
        return templates.find(item => item.id === templateId)?.fields ?? [];
    }
    return field.settings?.fields ?? [];
};

/**
 * A value as one line of text, for a field of any type. An object or a list item reads as the
 * values of its fields, one after the other.
 */
export const valueText = (field: CmsModelField, value: unknown): string => {
    if (isEmpty(value)) {
        return "";
    }
    if (field.list && Array.isArray(value)) {
        const single = { ...field, list: false };
        return value
            .map(item => valueText(single, item))
            .filter(Boolean)
            .join(", ");
    }
    switch (field.type) {
        case "boolean":
            return value ? "Yes" : "No";
        case "rich-text":
            return richText(value);
        case "file":
            return fileName(value);
        case "ref":
            return refText(value);
        case "object":
        case "dynamicZone":
            return itemSummary(childFields(field, value), value);
        default:
            if (typeof value === "string" || typeof value === "number") {
                return String(value);
            }
            return JSON.stringify(value);
    }
};

/** The values of an item's fields, one after the other, cut to a line or two. */
export const itemSummary = (fields: CmsModelField[], item: unknown): string => {
    if (!item || typeof item !== "object") {
        return "";
    }
    const values = item as Record<string, unknown>;
    const texts = fields
        .map(field => valueText(field, values[field.fieldId]))
        .filter(text => text !== "");
    const summary = texts.join(" · ").replace(/\s+/g, " ");
    if (summary.length <= SUMMARY_LENGTH) {
        return summary;
    }
    return `${summary.slice(0, SUMMARY_LENGTH - 1)}…`;
};
