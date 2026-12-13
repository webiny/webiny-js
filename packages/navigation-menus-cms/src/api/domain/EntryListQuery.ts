import type { NavigationNodeQueryError } from "@webiny/navigation-menus/api/contracts/index.js";
import type { CmsModelField } from "@webiny/api-headless-cms/exports/api/cms/model.js";

export type EntryListScalar = string | number | boolean;

export type EntryListWhere = {
    AND?: EntryListWhere[];
    OR?: EntryListWhere[];
    [key: string]: EntryListScalar | null | EntryListScalar[] | EntryListWhere[] | undefined;
};

export type EntryListQuery = {
    modelId: string;
    where?: EntryListWhere;
    sort: string[];
    limit: number;
};

export type CmsListValueType = "text" | "number" | "boolean" | "date" | "dateOnly" | "choice";

export interface CmsListFieldOption {
    label: string;
    value: string;
}

export interface CmsListField {
    id: string;
    label: string;
    valueType: CmsListValueType;
    operators: string[];
    sortable: boolean;
    options?: CmsListFieldOption[];
}

export type CmsListModelField = Pick<
    CmsModelField,
    "fieldId" | "label" | "type" | "list" | "settings" | "predefinedValues"
>;

export interface CmsListModel {
    fields: CmsListModelField[];
}

export interface EntryListQueryIssue {
    path: string;
    error: NavigationNodeQueryError;
}
