import WebinyError from "@webiny/error";
import { CmsModelFieldToGraphQL } from "../abstractions/CmsModelFieldToGraphQL.js";
import type { CmsContext } from "~/types/index.js";
import type { CmsEntry } from "~/types/index.js";
import type { CmsModel } from "~/types/index.js";
import type { CmsModelField } from "~/types/index.js";
import type { CmsModelFieldType } from "~/types/index.js";
import type { CmsModelFieldDefinition } from "~/types/index.js";
import type { GraphQLSchemaDefinition } from "@webiny/api-graphql/types.js";
import { createTypeName } from "~/utils/createTypeName.js";
import { parseIdentifier } from "@webiny/utils";
import { createGraphQLInputField } from "./utils/createGraphQLInputField.js";
import { HeadlessCmsEndpointConfig } from "~/HeadlessCmsEndpointConfig.js";
import { GetModelUseCase } from "~/features/contentModel/GetModel/index.js";
import { GetPublishedEntriesByIdsUseCase } from "~/features/contentEntry/GetPublishedEntriesByIds/index.js";
import { GetLatestEntriesByIdsUseCase } from "~/features/contentEntry/GetLatestEntriesByIds/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";

interface RefFieldValue {
    /**
     * `id` is optional for backwards compatibility with records created before this property was introduced.
     */
    id?: string;
    entryId: string;
    modelId: string;
}

const createUnionTypeName = (model: CmsModel, field: CmsModelField) => {
    return `${model.singularApiName}_${createTypeName(field.fieldId)}`;
};

const createListFilters = (fieldId: string): string => {
    return `
        ${fieldId}: RefFieldWhereInput
    `;
};

const createFilteringTypeDef = () => {
    return `
        input RefFieldWhereInput {
            id: String
            id_not: String
            id_in: [String!]
            id_not_in: [String]
            entryId: String
            entryId_not: String
            entryId_in: [String!]
            entryId_not_in: [String!]
            modelId: String
            modelId_not: String
            modelId_in: [String!]
            modelId_not_in: [String!]
        }
    `;
};

const appendTypename = (entries: CmsEntry[], typename: string): CmsEntry[] => {
    return entries.map(item => {
        return {
            ...item,
            __typename: typename
        };
    });
};

const getFieldModels = (field: CmsModelField): Pick<CmsModel, "modelId">[] => {
    if (!field.settings || Array.isArray(field.settings.models) === false) {
        return [];
    }
    return field.settings.models as Pick<CmsModel, "modelId">[];
};

const modelIdToTypeName = new Map<string, string>();

interface GetModelParams {
    models: CmsModel[];
    modelId: string;
}

const getModel = (params: GetModelParams): CmsModel => {
    const { models, modelId } = params;
    const model = models.find(item => item.modelId === modelId);
    if (model) {
        return model;
    }
    throw new WebinyError(
        `Could not find model with ID "${modelId}" in the list of models.`,
        "MODEL_NOT_FOUND",
        { modelId }
    );
};

const getModelSingularApiName = (params: GetModelParams): string => {
    return getModel(params).singularApiName;
};

class ReadApi implements CmsModelFieldToGraphQL.ReadApi {
    public createTypeField({
        model,
        field,
        models
    }: CmsModelFieldToGraphQL.TypeFieldParams): CmsModelFieldDefinition {
        const fieldModels = field.settings?.models || [];
        const gqlType =
            fieldModels.length > 1
                ? createUnionTypeName(model, field)
                : getModelSingularApiName({ models, modelId: fieldModels[0].modelId });
        const typeDefs =
            fieldModels.length > 1
                ? `union ${gqlType} = ${getFieldModels(field)
                      .map(({ modelId }) => getModelSingularApiName({ models, modelId }))
                      .join(" | ")}`
                : "";

        return {
            fields:
                field.fieldId +
                `(populate: Boolean = true): ${field.list ? `[${gqlType}!]` : gqlType}`,
            typeDefs
        };
    }

    public createListFilters({ field }: CmsModelFieldToGraphQL.ListFiltersParams): string {
        return createListFilters(field.fieldId);
    }

    public createResolver({
        field,
        models
    }: CmsModelFieldToGraphQL.ResolverParams): CmsModelFieldToGraphQL.Resolver {
        const fieldModels = field.settings?.models || [];
        for (const item of fieldModels) {
            modelIdToTypeName.set(
                item.modelId,
                getModelSingularApiName({ models, modelId: item.modelId })
            );
        }

        const getValue = (parent: any): RefFieldValue | RefFieldValue[] => {
            if (parent.values) {
                return parent.values[field.fieldId];
            }
            return parent[field.fieldId];
        };

        return async (parent: CmsEntry, args: any, context: CmsContext) => {
            const { container } = context;
            const isReadEndpoint = container.resolve(HeadlessCmsEndpointConfig).type === "read";

            const getModel = container.resolve(GetModelUseCase);
            const getPublishedByIds = container.resolve(GetPublishedEntriesByIdsUseCase);
            const getLatestByIds = container.resolve(GetLatestEntriesByIdsUseCase);
            const logger = container.resolve(Logger);

            const initialValue = getValue(parent);

            if (!initialValue) {
                return null;
            }
            if (args.populate === false) {
                return initialValue;
            }

            if (field.list) {
                const referenceFieldValues = initialValue as RefFieldValue[];
                if (
                    Array.isArray(referenceFieldValues) === false ||
                    referenceFieldValues.length === 0
                ) {
                    return [];
                }

                const entriesByModel = referenceFieldValues.reduce<Record<string, string[]>>(
                    (collection, ref) => {
                        if (!collection[ref.modelId]) {
                            collection[ref.modelId] = [];
                        } else if (collection[ref.modelId].includes(ref.entryId) === true) {
                            return collection;
                        }
                        collection[ref.modelId].push(ref.entryId);
                        return collection;
                    },
                    {}
                );

                const getters = Object.keys(entriesByModel).map(async modelId => {
                    const idList = entriesByModel[modelId];
                    const modelResult = await getModel.execute(modelId);
                    if (modelResult.isFail()) {
                        logger.error(
                            { error: modelResult.error },
                            "Could not load the referenced model."
                        );
                        return [];
                    }
                    const model = modelResult.value;
                    // Private models are internal; a reference must never expose their entries.
                    if (model.isPrivate) {
                        return [];
                    }

                    let entries: CmsEntry[] = [];
                    if (isReadEndpoint) {
                        const getPublishedResult = await getPublishedByIds.execute(model, idList);
                        if (getPublishedResult.isOk()) {
                            entries = getPublishedResult.value;
                        }
                    } else {
                        const latestByIsResult = await getLatestByIds.execute(model, idList);
                        if (latestByIsResult.isOk()) {
                            entries = latestByIsResult.value;
                        }
                    }
                    return appendTypename(entries, modelIdToTypeName.get(modelId)!);
                });

                const references = await Promise.all(getters).then((results: CmsEntry[][]) => {
                    return results.reduce((result, item) => {
                        return result.concat(item);
                    }, []);
                });

                return referenceFieldValues
                    .map(v => {
                        return references.find(ref => ref.entryId === v.entryId);
                    })
                    .filter(Boolean);
            }

            const value = initialValue as RefFieldValue;
            const modelResult = await getModel.execute(value.modelId);
            if (modelResult.isFail()) {
                logger.error({ error: modelResult.error }, "Could not load the referenced model.");
                return null;
            }
            const model = modelResult.value;
            // Private models are internal; a reference must never expose their entries.
            if (model.isPrivate) {
                return null;
            }

            let revisions: CmsEntry[] = [];
            if (isReadEndpoint) {
                const publishedByIdsResult = await getPublishedByIds.execute(model, [
                    value.entryId
                ]);
                if (publishedByIdsResult.isOk()) {
                    revisions = publishedByIdsResult.value;
                }
            } else {
                const latestByIdsResult = await getLatestByIds.execute(model, [value.entryId]);
                if (latestByIdsResult.isOk()) {
                    revisions = latestByIdsResult.value;
                }
            }

            if (!revisions || revisions.length === 0) {
                return null;
            }
            return {
                ...revisions[0],
                __typename: modelIdToTypeName.get(value.modelId)
            };
        };
    }

    public createSchema(): GraphQLSchemaDefinition<CmsContext> {
        return {
            typeDefs: createFilteringTypeDef(),
            resolvers: {}
        };
    }
}

class ManageApi implements CmsModelFieldToGraphQL.ManageApi {
    public createTypeField({ field }: CmsModelFieldToGraphQL.TypeFieldParams): string {
        if (field.list) {
            return `${field.fieldId}: [RefField!]`;
        }
        return `${field.fieldId}: RefField`;
    }

    public createInputField({ field }: CmsModelFieldToGraphQL.TypeFieldParams): string {
        return createGraphQLInputField(field, "RefFieldInput");
    }

    public createListFilters({ field }: CmsModelFieldToGraphQL.ListFiltersParams): string {
        return createListFilters(field.fieldId);
    }

    public createSchema(): GraphQLSchemaDefinition<CmsContext> {
        return {
            typeDefs: /* GraphQL */ `
                type RefField {
                    modelId: String!
                    entryId: ID!
                    id: ID!
                }

                input RefFieldInput {
                    modelId: String!
                    id: RevisionId!
                }

                ${createFilteringTypeDef()}
            `,
            resolvers: {
                RefField: {
                    entryId: (parent: RefFieldValue) => {
                        const { id } = parseIdentifier(parent.entryId || parent.id);
                        return id;
                    },
                    id: (parent: RefFieldValue) => {
                        return parent.id || parent.entryId;
                    }
                }
            }
        };
    }
}

class RefToGraphQL implements CmsModelFieldToGraphQL.Interface {
    public readonly read = new ReadApi();
    public readonly manage = new ManageApi();

    public readonly fieldType: CmsModelFieldType = "ref";
    public readonly isSearchable: boolean = true;
    public readonly isSortable: boolean = false;
    public readonly isFullTextSearchable: boolean = false;

    public getReadApi(): CmsModelFieldToGraphQL.ReadApi {
        return this.read;
    }

    public getManageApi(): CmsModelFieldToGraphQL.ManageApi {
        return this.manage;
    }
}

export const RefFieldToGraphQL = CmsModelFieldToGraphQL.createImplementation({
    implementation: RefToGraphQL,
    dependencies: []
});
