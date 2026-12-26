import type { CmsDynamicZoneTemplate } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModelField } from "@webiny/api-headless-cms/types/index.js";

/** A CMS model field with what every field carries filled in. */
export const field = (overrides: Partial<CmsModelField> & { fieldId: string }): CmsModelField => {
    return {
        id: overrides.fieldId,
        type: "text",
        storageId: `text@${overrides.fieldId}`,
        label: overrides.fieldId,
        validation: [],
        listValidation: [],
        ...overrides
    } as CmsModelField;
};

/**
 * A dynamic-zone template. Only `id`, `name` and `fields` matter here; the rest of the type is
 * GraphQL and form-layout metadata that neither the mapper nor the AST converter reads.
 */
export const template = (
    overrides: Partial<CmsDynamicZoneTemplate> & { id: string; name: string }
): CmsDynamicZoneTemplate => {
    return {
        gqlTypeName: overrides.name,
        description: "",
        fields: [],
        layout: [],
        validation: [],
        ...overrides
    };
};
