import type { WbPage } from "@webiny/api-website-builder/domain/page/abstractions.js";
import type { ReviewTargetEditorField } from "@webiny/workflows/api/features/review/ReviewTargetEditor/abstractions.js";

export type WbPageEditorSource = Pick<
    WbPage,
    "properties" | "location" | "status" | "metadata" | "bindings" | "elements" | "extensions"
>;

interface WbPageWritableField {
    path: string;
    key: string;
    label: string;
    type: string;
}

interface WbElementsSummary {
    count: number;
    components: Record<string, number>;
}

export class WbPageEditorFields {
    private static readonly TITLE_FIELD: WbPageWritableField = {
        path: "properties.title",
        key: "",
        label: "Page title",
        type: "text"
    };

    private static readonly SEO_FIELDS: WbPageWritableField[] = [
        { path: "properties.seo.title", key: "title", label: "SEO title", type: "text" },
        {
            path: "properties.seo.description",
            key: "description",
            label: "SEO description",
            type: "long-text"
        },
        {
            path: "properties.seo.canonicalUrl",
            key: "canonicalUrl",
            label: "SEO canonical URL",
            type: "text"
        },
        { path: "properties.seo.noIndex", key: "noIndex", label: "SEO no index", type: "boolean" },
        {
            path: "properties.seo.noFollow",
            key: "noFollow",
            label: "SEO no follow",
            type: "boolean"
        }
    ];

    private static readonly PATHNAME_REGEX = new RegExp(
        `^\\/(?:[a-zA-Z0-9._~:@!$&'()*+,;=%/-])*(?:\\?[a-zA-Z0-9._~:@!$&'()*+,;=?/%#[\\]-]*)?(?:#[a-zA-Z0-9._~:@!$&'()*+,;=?/%#[\\]-]*)?$`
    );

    private constructor(private readonly page: WbPageEditorSource) {}

    static from(page: WbPageEditorSource): WbPageEditorFields {
        return new WbPageEditorFields(page);
    }

    list(): ReviewTargetEditorField[] {
        const page = this.page;
        const properties: Record<string, unknown> = page.properties;
        const seo = WbPageEditorFields.isRecord(properties.seo) ? properties.seo : {};
        const rows: ReviewTargetEditorField[] = [
            WbPageEditorFields.writableRow(WbPageEditorFields.TITLE_FIELD, properties.title)
        ];

        for (const [key, value] of Object.entries(properties)) {
            if (key === "title" || key === "seo" || key.includes(".")) {
                continue;
            }
            rows.push(WbPageEditorFields.readOnlyRow(`properties.${key}`, value));
        }
        for (const field of WbPageEditorFields.SEO_FIELDS) {
            rows.push(WbPageEditorFields.writableRow(field, seo[field.key]));
        }
        for (const [key, value] of Object.entries(seo)) {
            if (
                key.includes(".") ||
                WbPageEditorFields.SEO_FIELDS.some(field => field.key === key)
            ) {
                continue;
            }
            rows.push(WbPageEditorFields.readOnlyRow(`properties.seo.${key}`, value));
        }

        rows.push(
            WbPageEditorFields.readOnlyRow("location", page.location),
            WbPageEditorFields.readOnlyRow("status", page.status),
            WbPageEditorFields.readOnlyRow("metadata", page.metadata),
            WbPageEditorFields.readOnlyRow("bindings", page.bindings),
            WbPageEditorFields.readOnlyRow("extensions", page.extensions),
            {
                path: "elements",
                label: "elements",
                type: "object",
                value: WbPageEditorFields.summarizeElements(page.elements),
                writable: false
            }
        );
        return rows;
    }

    static isValue(path: string, value: unknown): boolean {
        switch (path) {
            case "properties.title":
                return typeof value === "string" && value.trim() !== "";
            case "properties.seo.title":
            case "properties.seo.description":
                return value === null || typeof value === "string";
            case "properties.seo.canonicalUrl":
                return value === null || WbPageEditorFields.isPathname(value);
            case "properties.seo.noIndex":
            case "properties.seo.noFollow":
                return typeof value === "boolean";
            default:
                return false;
        }
    }

    static describe(path: string): string {
        switch (path) {
            case "properties.title":
                return "a non-empty string";
            case "properties.seo.canonicalUrl":
                return "a pathname such as /path, or null";
            case "properties.seo.noIndex":
            case "properties.seo.noFollow":
                return "true or false";
            default:
                return "a string or null";
        }
    }

    toProperties(updates: Record<string, unknown>): Record<string, unknown> {
        const current: Record<string, unknown> = this.page.properties;
        const merged: Record<string, unknown> = { ...current };
        let seo: Record<string, unknown> | null = null;
        for (const [path, value] of Object.entries(updates)) {
            if (path === WbPageEditorFields.TITLE_FIELD.path) {
                merged.title = value;
                continue;
            }
            const field = WbPageEditorFields.SEO_FIELDS.find(item => item.path === path);
            if (!field) {
                continue;
            }
            if (seo === null) {
                seo = WbPageEditorFields.isRecord(current.seo) ? { ...current.seo } : {};
            }
            if (value === null) {
                delete seo[field.key];
            } else {
                seo[field.key] = value;
            }
        }
        if (seo !== null) {
            merged.seo = seo;
        }
        return merged;
    }

    private static isPathname(value: unknown): boolean {
        return (
            typeof value === "string" &&
            !value.startsWith("//") &&
            WbPageEditorFields.PATHNAME_REGEX.test(value)
        );
    }

    private static isRecord(value: unknown): value is Record<string, unknown> {
        return typeof value === "object" && value !== null && !Array.isArray(value);
    }

    private static typeOfValue(value: unknown): string {
        if (value === null || value === undefined) {
            return "null";
        }
        if (Array.isArray(value)) {
            return "list";
        }
        switch (typeof value) {
            case "string":
                return "text";
            case "number":
                return "number";
            case "boolean":
                return "boolean";
            default:
                return "object";
        }
    }

    private static writableRow(
        field: WbPageWritableField,
        value: unknown
    ): ReviewTargetEditorField {
        return {
            path: field.path,
            label: field.label,
            type: field.type,
            value: value === undefined ? null : value,
            writable: true
        };
    }

    private static readOnlyRow(path: string, value: unknown): ReviewTargetEditorField {
        return {
            path,
            label: path,
            type: WbPageEditorFields.typeOfValue(value),
            value: value === undefined ? null : value,
            writable: false
        };
    }

    private static summarizeElements(elements: unknown): WbElementsSummary {
        const components = new Map<string, number>();
        let count = 0;
        if (WbPageEditorFields.isRecord(elements)) {
            for (const element of Object.values(elements)) {
                count++;
                let component: unknown;
                if (WbPageEditorFields.isRecord(element)) {
                    component = element.component;
                }
                let name = "(none)";
                if (WbPageEditorFields.isRecord(component) && typeof component.name === "string") {
                    name = component.name;
                }
                components.set(name, (components.get(name) ?? 0) + 1);
            }
        }
        return { count, components: Object.fromEntries(components) };
    }
}
