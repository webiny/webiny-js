import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import type { CmsModelField } from "@webiny/api-headless-cms/exports/api/cms/model.js";

export type CmsUrlTemplateField = Pick<
    CmsModelField,
    "fieldId" | "label" | "type" | "list" | "settings" | "validation"
>;

export interface CmsUrlTemplateModel extends Pick<CmsModel, "modelId" | "titleFieldId"> {
    fields: CmsUrlTemplateField[];
}
