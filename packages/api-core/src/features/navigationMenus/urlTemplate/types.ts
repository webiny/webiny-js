export interface UrlTemplateWarning {
    code: string;
    message: string;
}

export interface UrlTemplateKey {
    name: string;
    kind: "text" | "date";
    warning?: UrlTemplateWarning;
    uniquePerEntry?: boolean;
}

export interface UrlTemplatePlaceholder {
    key: string;
    format?: string;
}

export interface UrlTemplateValidationOptions {
    keys?: UrlTemplateKey[];
    allowUnknownKeys?: boolean;
    requireUniqueKey?: boolean;
}

export interface UrlTemplateValidation {
    errors: string[];
    warnings: UrlTemplateWarning[];
    placeholders: UrlTemplatePlaceholder[];
}

export type UrlTemplateValue = string | number | Date | null | undefined;

export type UrlTemplateRenderReason =
    | "invalidTemplate"
    | "missingValue"
    | "invalidDate"
    | "invalidValue";

export interface UrlTemplateRender {
    url?: string;
    reason?: UrlTemplateRenderReason;
    key?: string;
}
