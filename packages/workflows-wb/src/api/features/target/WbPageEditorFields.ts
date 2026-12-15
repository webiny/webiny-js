import type { WbPage } from "@webiny/api-website-builder/domain/page/abstractions.js";
import type { ReviewTargetEditorField } from "@webiny/workflows/api/features/review/ReviewTargetEditor/abstractions.js";

// The parts of a page the editor reads.
export type WbPageEditorSource = Pick<
    WbPage,
    "properties" | "location" | "status" | "metadata" | "bindings" | "elements" | "extensions"
>;

// A field the AI may write.
interface WbPageWritableField {
    /** The key `update` takes. */
    path: string;
    /** The key inside `properties.seo`; empty for the page title. */
    key: string;
    label: string;
    type: string;
}

// What the model reads for the element tree instead of the tree itself.
interface WbElementsSummary {
    count: number;
    /** Component name to the number of elements that use it. */
    components: Record<string, number>;
}

export class WbPageEditorFields {
    private static readonly TITLE_FIELD: WbPageWritableField = {
        path: "properties.title",
        key: "",
        label: "Page title",
        type: "text"
    };

    // The SEO scalars of the page editor's SEO group. `metaTags` and the rest are read-only.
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

    // The pathname rule of the admin SEO group (`PATHNAME_REGEX` in
    // `packages/app-website-builder/src/presentation/pages/PageEditor/PageSettings/groups/SeoSettingsGroup.ts`),
    // copied here, not imported (the API must not depend on admin code). An empty string passes the
    // admin form (it is optional) but is rejected here: the model must send `null` to clear the key.
    private static readonly PATHNAME_REGEX = new RegExp(
        `^\\/(?:[a-zA-Z0-9._~:@!$&'()*+,;=%/-])*(?:\\?[a-zA-Z0-9._~:@!$&'()*+,;=?/%#[\\]-]*)?(?:#[a-zA-Z0-9._~:@!$&'()*+,;=?/%#[\\]-]*)?$`
    );

    private constructor(private readonly page: WbPageEditorSource) {}

    static from(page: WbPageEditorSource): WbPageEditorFields {
        return new WbPageEditorFields(page);
    }

    // The page as the target editor shows it: the title, every other `properties` key as one
    // read-only row with its whole value, the five writable SEO scalars, the rest of the SEO group
    // as read-only rows, the read-only page parts (`location`, `status`, `metadata`, `bindings`,
    // `extensions`) and a read-only summary of the element tree. `properties.path` and
    // `properties.language` are never writable. A `properties` key that contains a dot is skipped:
    // its row path could shadow an allowlisted path. Throws when `properties` is missing (the
    // editor turns that into a failed Result).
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

    // Whether `value` is acceptable for the writable page path. The page model stores `properties`
    // as JSON and nothing type-checks it, so the editor does before writing. The title is required
    // and never cleared; the SEO text fields accept `null` (the key is removed); the canonical URL
    // must also be a pathname (`/path`, the admin rule); the SEO flags are booleans. Any other
    // path is not writable.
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

    // What the model should send for a writable page path, for the error text.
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

    // The FULL `properties` object for the page update. The update replaces `properties` as a
    // whole (the CMS update merges top-level keys only), so every key of the current blob is
    // carried over (`path`, `language`, `social`, `seo.metaTags` and the rest) and only the written
    // allowlisted keys change. `seo` is a copy when any SEO key is written, a missing or non-object
    // `seo` is created, and an SEO key written as `null` is removed. The paths are already checked
    // against the allowlist (`list`, `isValue`), so a path is the title or one of the SEO fields.
    // The current values are never mutated.
    static toProperties(
        current: Record<string, unknown>,
        updates: Record<string, unknown>
    ): Record<string, unknown> {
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

    // The admin rule lets `//host` through (its path class includes `/`), and a protocol-relative
    // URL is an external URL, so it is rejected on top of the copied rule.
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
                const component = WbPageEditorFields.isRecord(element)
                    ? element.component
                    : undefined;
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
