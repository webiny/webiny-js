import type { CmsModelField } from "../modelField.js";
import type { CmsModelFieldValidation } from "../modelField.js";
import type { CmsIcon } from "~/types/index.js";
import type { CmsModelLayoutCell } from "~/types/index.js";

export interface CmsDynamicZoneTemplate {
    id: string;
    name: string;
    gqlTypeName: string;
    description: string;
    icon?: CmsIcon;
    fields: CmsModelField[];
    layout: CmsModelLayoutCell[][];
    validation: CmsModelFieldValidation[];
    tags?: string[];
    componentName?: string;
}

/**
 * A definition for dynamic-zone field to show possible type of the field in settings.
 */
export interface CmsModelDynamicZoneField extends CmsModelField {
    /**
     * Settings object for the field. Contains `templates` property.
     */
    settings: {
        templates: CmsDynamicZoneTemplate[];
    };
}
