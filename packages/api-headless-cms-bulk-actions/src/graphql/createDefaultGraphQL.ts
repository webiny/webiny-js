import type { HcmsBulkActionsContext } from "~/types.js";
import { CmsGraphQLSchemaPlugin } from "@webiny/api-headless-cms";
import { CmsGraphQLSchemaFactory } from "@webiny/api-headless-cms";
import { isHeadlessCmsReady } from "@webiny/api-headless-cms";
import { ListModelsUseCase } from "@webiny/api-headless-cms/features/contentModel/ListModels/index.js";
import { CMS_MODEL_SINGLETON_TAG } from "@webiny/api-headless-cms/constants.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { HeadlessCmsEndpointConfig } from "@webiny/api-headless-cms/HeadlessCmsEndpointConfig.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/abstractions.js";

/**
 * Registers the "default" bulk-action GraphQL for every public model: the shared response types plus,
 * per model, an empty `BulkAction<Model>Name` enum + `bulkAction<Model>` mutation skeleton (each
 * action extends the enum via createBulkActionGraphQL). Run per request, since models are only
 * known at request time.
 */
export const registerDefaultBulkActionGraphQL = async (context: HcmsBulkActionsContext) => {
    const tenant = context.container.resolve(TenantContext).getTenant();

    if (!(await isHeadlessCmsReady(context))) {
        return;
    }

    const defaultPlugin = new CmsGraphQLSchemaPlugin({
        typeDefs: /* GraphQL */ `
            type BulkActionResponseData {
                id: String
            }

            type BulkActionResponse {
                data: BulkActionResponseData
                error: CmsError
            }
        `
    });
    defaultPlugin.name = `headless-cms.graphql.schema.bulkAction.default`;

    const modelsResult = await context.container
        .resolve(IdentityContext)
        .withoutAuthorization(async () => {
            return context.container.resolve(ListModelsUseCase).execute();
        });
    if (modelsResult.isFail()) {
        return;
    }
    const models = modelsResult.value.filter(model => {
        if (model.isPrivate) {
            return false;
        }
        const tags = Array.isArray(model.tags) ? model.tags : [];
        return !tags.includes(CMS_MODEL_SINGLETON_TAG);
    });

    const modelPlugins: CmsGraphQLSchemaPlugin<HcmsBulkActionsContext>[] = [];

    models.forEach(model => {
        const plugin = new CmsGraphQLSchemaPlugin({
            typeDefs: /* GraphQL */ `
                    enum BulkAction${model.singularApiName}Name {
                        _empty
                    }
                    
                    extend type Mutation {
                        bulkAction${model.singularApiName}(
                            action: BulkAction${model.singularApiName}Name!
                            where: ${model.singularApiName}ListWhereInput
                            search: String
                            data: JSON
                        ): BulkActionResponse
                    }
                `,
            isApplicable: context =>
                context.container.resolve(TenantContext).getTenant().id === tenant.id &&
                // Bulk actions change entries: manage endpoint only.
                context.container.resolve(HeadlessCmsEndpointConfig).type === "manage"
        });

        plugin.name = `headless-cms.graphql.schema.bulkAction.default.${model.modelId}`;
        modelPlugins.push(plugin);
    });

    context.container.registerInstance(CmsGraphQLSchemaFactory, {
        execute: () => [defaultPlugin, ...modelPlugins]
    });
};
