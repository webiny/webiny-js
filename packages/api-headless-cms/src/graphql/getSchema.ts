import { codeFrameColumns } from "@babel/code-frame";
import WebinyError from "@webiny/error";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/abstractions.js";
import { CmsGraphQLSchemaFactory } from "./CmsGraphQLSchemaFactory.js";
import { generateSchema } from "./generateSchema.js";
import type { ApiEndpoint, CmsContext } from "~/types/index.js";
import type { GraphQLSchema } from "graphql";
import { generateCacheId } from "./getSchema/generateCacheId.js";
import { generateCacheKey } from "./getSchema/generateCacheKey.js";
import { CmsSchemaCache } from "./getSchema/CmsSchemaCache.js";
import { CmsSchemaCacheLimit } from "~/domain/schemaCache/CmsSchemaCacheLimit.js";
import { BuildParams } from "@webiny/api-core/features/buildParams/index.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import { ListModelsUseCase } from "~/features/contentModel/ListModels/index.js";
import { HeadlessCmsEndpointConfig } from "~/HeadlessCmsEndpointConfig.js";

interface GetSchemaParams {
    context: CmsContext;
    type: ApiEndpoint;
    getTenant: () => Tenant;
}

const schemaCache = new CmsSchemaCache();

/**
 * Gets an existing schema or rewrites existing one or creates a completely new one
 * depending on the schemaId created from type
 */
export const getSchema = async (params: GetSchemaParams): Promise<GraphQLSchema> => {
    const { context } = params;

    /**
     * We need all the API models.
     * Private models are hidden in the GraphQL, so filter them out.
     */
    const modelsResult = await context.container
        .resolve(IdentityContext)
        .withoutAuthorization(async () => {
            return context.container.resolve(ListModelsUseCase).execute({
                includePrivate: false,
                includePlugins: true
            });
        });
    if (modelsResult.isFail()) {
        throw modelsResult.error;
    }
    const models = modelsResult.value;

    const cacheId = generateCacheId(params);

    const factories = context.container.resolveAll(CmsGraphQLSchemaFactory);
    const cacheKey = await generateCacheKey({ models, factoryCount: factories.length });
    const cachedSchema = schemaCache.get(cacheId, cacheKey);
    if (cachedSchema) {
        return cachedSchema;
    }

    try {
        const schema = await generateSchema({
            ...params,
            models
        });
        const buildParams = context.container.resolve(BuildParams);
        schemaCache.set({
            id: cacheId,
            key: cacheKey,
            schema,
            modelCount: models.length,
            limit: CmsSchemaCacheLimit.from(buildParams.get(CmsSchemaCacheLimit.BUILD_PARAM))
        });
        return schema;
    } catch (err) {
        if (!Array.isArray(err.locations)) {
            throw new WebinyError({
                message: err.message,
                code: err.code || "INVALID_GRAPHQL_SCHEMA_LOCATIONS",
                data: {
                    ...(err.data || {}),
                    endpoint: context.container.resolve(HeadlessCmsEndpointConfig).type
                }
            });
        }
        const [location] = err.locations;

        throw new WebinyError({
            code: "INVALID_GRAPHQL_SCHEMA",
            message: err.message,
            data: {
                invalidSegment: codeFrameColumns(err.source.body, {
                    start: {
                        line: location.line,
                        column: location.column
                    }
                })
            }
        });
    }
};
