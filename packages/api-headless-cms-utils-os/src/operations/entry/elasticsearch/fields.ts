import WebinyError from "@webiny/error";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModelField } from "@webiny/api-headless-cms/types/index.js";
import type { ModelFieldParent } from "./types.js";
import type { ModelFields } from "./types.js";
import { ENTRY_META_FIELDS } from "@webiny/api-headless-cms/constants.js";
import { isDateTimeEntryMetaField } from "@webiny/api-headless-cms/constants.js";
import { isIdentityEntryMetaField } from "@webiny/api-headless-cms/constants.js";
import { getBaseFieldType } from "@webiny/api-headless-cms/utils/getBaseFieldType.js";
import { liveFields } from "./fields/live.js";
import { createSystemField } from "./fields/createSystemField.js";
import { stateFields } from "./fields/state.js";
import { locationFields } from "./fields/location.js";
import { createEntrySystemFields } from "./fields/system.js";
import { CmsModelFieldToGraphQLRegistry } from "@webiny/api-headless-cms/features/graphql/index.js";
import { CmsEntryOpenSearchFieldIndexRegistry } from "~/features/CmsEntryOpenSearchFieldIndex/index.js";

const createSystemFields = (entrySystemFields: CmsModelField[]): ModelFields => {
    const onMetaFields = ENTRY_META_FIELDS.filter(isDateTimeEntryMetaField).reduce(
        (current, fieldName) => {
            return {
                ...current,
                [fieldName]: {
                    type: "date",
                    unmappedType: "date",
                    keyword: false,
                    systemField: true,
                    searchable: true,
                    sortable: true,
                    field: createSystemField({
                        storageId: fieldName,
                        fieldId: fieldName,
                        type: "text",
                        settings: {
                            type: "dateTimeWithoutTimezone"
                        }
                    }),
                    parents: []
                }
            };
        },
        {}
    );

    const byMetaFields = ENTRY_META_FIELDS.filter(isIdentityEntryMetaField).reduce(
        (current, fieldName) => {
            return {
                ...current,
                [fieldName]: {
                    type: "text",
                    unmappedType: undefined,
                    systemField: true,
                    searchable: true,
                    sortable: true,
                    path: `${fieldName}.id`,
                    field: createSystemField({
                        storageId: fieldName,
                        fieldId: fieldName,
                        type: "text"
                    }),
                    parents: []
                }
            };
        },
        {}
    );

    return {
        id: {
            type: "text",
            systemField: true,
            searchable: true,
            sortable: true,
            field: createSystemField({
                storageId: "id",
                fieldId: "id",
                type: "text"
            }),
            parents: []
        },
        entryId: {
            type: "text",
            systemField: true,
            searchable: true,
            sortable: true,
            field: createSystemField({
                storageId: "entryId",
                fieldId: "entryId",
                type: "text"
            }),
            parents: []
        },

        ...onMetaFields,
        ...byMetaFields,

        ...locationFields,
        version: {
            type: "number",
            unmappedType: undefined,
            keyword: false,
            systemField: true,
            searchable: true,
            sortable: true,
            field: createSystemField({
                storageId: "version",
                fieldId: "version",
                type: "number"
            }),
            parents: []
        },
        status: {
            type: "string",
            unmappedType: undefined,
            keyword: false,
            systemField: true,
            searchable: true,
            sortable: false,
            field: createSystemField({
                storageId: "status",
                fieldId: "status",
                type: "string"
            }),
            parents: []
        },
        wbyDeleted: {
            type: "boolean",
            unmappedType: undefined,
            keyword: false,
            systemField: true,
            searchable: true,
            sortable: false,
            field: createSystemField({
                storageId: "wbyDeleted",
                fieldId: "wbyDeleted",
                type: "boolean"
            }),
            parents: []
        },
        binOriginalFolderId: {
            type: "text",
            unmappedType: undefined,
            keyword: false,
            systemField: true,
            searchable: true,
            sortable: false,
            field: createSystemField({
                storageId: "binOriginalFolderId",
                fieldId: "binOriginalFolderId",
                type: "text"
            }),
            parents: []
        },
        ...stateFields,
        ...liveFields,
        ...createEntrySystemFields(entrySystemFields)
    };
};

interface UnmappedFieldTypes {
    [type: string]: (field: Pick<CmsModelField, "fieldId" | "type">) => string | undefined;
}

interface FieldTypePlugin {
    unmappedType?: (field: Pick<CmsModelField, "fieldId" | "type">) => string | undefined;
    searchable: boolean;
    sortable: boolean;
    isFullTextSearchable?: boolean;
}

interface FieldTypePlugins {
    [key: string]: FieldTypePlugin;
}

interface BuildParams {
    plugins: FieldTypePlugins;
    fields: CmsModelField[];
    parents: ModelFieldParent[];
}

const buildFieldsList = (params: BuildParams): ModelFields => {
    const { plugins, fields, parents } = params;

    return fields.reduce<ModelFields>((result, field) => {
        const fieldType = getBaseFieldType(field);
        const plugin = plugins[fieldType];
        if (!plugin) {
            throw new WebinyError(`There is no plugin for field type "${field.type}".`);
        }

        const { searchable, sortable, unmappedType, isFullTextSearchable: fullTextSearch } = plugin;
        /**
         * If a field has child fields, go through them and add them to a result.
         */
        const childFields = field.settings?.fields || [];
        if (childFields.length > 0) {
            /**
             * Let's build all the child fields
             */
            const childResult = buildFieldsList({
                fields: childFields,
                plugins,
                parents: [
                    ...parents,
                    {
                        fieldId: field.fieldId,
                        storageId: field.storageId,
                        type: fieldType
                    }
                ]
            });
            Object.assign(result, childResult);
        }

        const identifier = [...parents.map(p => p.fieldId), field.fieldId].join(".");

        result[identifier] = {
            type: fieldType,
            parents,
            searchable,
            sortable,
            fullTextSearch,
            unmappedType: typeof unmappedType === "function" ? unmappedType(field) : undefined,
            systemField: false,
            field
        };

        return result;
    }, {});
};

interface ICreateModelFieldsParams {
    model: CmsModel;
    fieldRegistry: CmsModelFieldToGraphQLRegistry.Interface;
    fieldIndexRegistry: CmsEntryOpenSearchFieldIndexRegistry.Interface;
    /** Fields registered as `CmsEntrySystemField`, filterable under `system`. */
    systemFields: CmsModelField[];
}

export const createModelFields = ({
    model,
    fieldRegistry,
    fieldIndexRegistry,
    systemFields
}: ICreateModelFieldsParams) => {
    const fields = model.fields;
    /**
     * Collect all unmappedType from field index registry.
     */
    const unmappedTypes = fieldIndexRegistry
        .getAll()
        .reduce<UnmappedFieldTypes>((acc, fieldIndex) => {
            if (!fieldIndex.unmappedType) {
                return acc;
            }
            acc[fieldIndex.fieldType] = fieldIndex.unmappedType;
            return acc;
        }, {});
    /**
     * Collect all field types from the plugins.
     */
    const fieldTypePlugins = fieldRegistry.getAll().reduce<FieldTypePlugins>((types, field) => {
        types[field.fieldType] = {
            unmappedType: unmappedTypes[field.fieldType],
            searchable: field.isSearchable,
            sortable: field.isSortable,
            isFullTextSearchable: field.isFullTextSearchable
        };
        return types;
    }, {});

    return {
        ...createSystemFields(systemFields),
        ...buildFieldsList({
            fields,
            plugins: fieldTypePlugins,
            parents: [
                {
                    fieldId: "values",
                    type: "object",
                    storageId: "values"
                }
            ]
        })
    };
};
