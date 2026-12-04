import type { CmsModel, CmsModelField } from "@webiny/api-headless-cms/exports/api/cms/model.js";

export type CmsUrlTemplateField = Pick<
    CmsModelField,
    "fieldId" | "label" | "type" | "list" | "settings" | "validation" | "predefinedValues"
>;

export type CmsUrlTemplateModel = Pick<CmsModel, "modelId" | "titleFieldId"> & {
    fields: CmsUrlTemplateField[];
};
