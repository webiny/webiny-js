import type { Container } from "@webiny/di";
import { CmsGraphQLSchemaPlugin } from "@webiny/api-headless-cms";
import { CmsGraphQLSchemaFactory } from "@webiny/api-headless-cms";
import { isHeadlessCmsReady } from "@webiny/api-headless-cms";
import { ListModelsUseCase } from "@webiny/api-headless-cms/features/contentModel/ListModels/index.js";
import { CMS_MODEL_SINGLETON_TAG } from "@webiny/api-headless-cms/constants.js";
import { Response } from "@webiny/api-graphql";
import { ErrorResponse } from "@webiny/api-graphql";
import { EntryNotAuthorizedError } from "@webiny/api-headless-cms/domain/contentEntry/errors.js";
import { AccessControl } from "@webiny/api-headless-cms/features/shared/abstractions.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { HeadlessCmsEndpointConfig } from "@webiny/api-headless-cms/HeadlessCmsEndpointConfig.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/abstractions.js";
import { TriggerTaskUseCase } from "@webiny/background-tasks/api";
import { EntriesBulkAction } from "~/features/EntriesBulkAction/abstractions.js";
import { BulkActionName } from "~/domain/BulkActionName.js";
import { BULK_ACTION_LIST_TASK_ID } from "~/features/EntriesBulkAction/createBulkActionTasks.js";
import { RequestContainer } from "@webiny/api-kernel-core";
import type { HcmsBulkActionsContext } from "~/types.js";
import { canMoveToFolder } from "./bulkActionAccess.js";
import { getRequiredAccess } from "./bulkActionAccess.js";
import { restrictWhere } from "./bulkActionAccess.js";

class BulkActionsGraphQLSchemaImpl implements CmsGraphQLSchemaFactory.Interface {
    constructor(private readonly container: Container) {}

    async execute() {
        const context = { container: this.container } as HcmsBulkActionsContext;
        const tenantCtx = this.container.resolve(TenantContext);
        const tenant = tenantCtx.getTenant();

        if (!(await isHeadlessCmsReady(context))) {
            return [];
        }

        const identityCtx = this.container.resolve(IdentityContext);
        const modelsResult = await identityCtx.withoutAuthorization(async () => {
            return this.container.resolve(ListModelsUseCase).execute();
        });

        if (modelsResult.isFail()) {
            return [];
        }

        const allModels = modelsResult.value.filter(model => {
            if (model.isPrivate) {
                return false;
            }
            const tags = Array.isArray(model.tags) ? model.tags : [];
            return !tags.includes(CMS_MODEL_SINGLETON_TAG);
        });

        const bulkActions = this.container.resolveAll(EntriesBulkAction);
        const plugins: CmsGraphQLSchemaPlugin<HcmsBulkActionsContext>[] = [];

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
        defaultPlugin.name = "headless-cms.graphql.schema.bulkAction.default";
        plugins.push(defaultPlugin);

        for (const model of allModels) {
            const applicableActions = bulkActions.filter(action => {
                if (action.modelIds?.length) {
                    return action.modelIds.includes(model.modelId);
                }
                return true;
            });

            const enumValues = applicableActions
                .map(action => BulkActionName.from(action.name))
                .join("\n                        ");

            const modelPlugin = new CmsGraphQLSchemaPlugin<HcmsBulkActionsContext>({
                typeDefs: /* GraphQL */ `
                    enum BulkAction${model.singularApiName}Name {
                        _empty
                        ${enumValues}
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
                resolvers: {
                    Mutation: {
                        [`bulkAction${model.singularApiName}`]: async (_, args, context) => {
                            const canAccess = await context.container
                                .resolve(AccessControl)
                                .canAccessEntry({ model, ...getRequiredAccess(args.action) });
                            if (!canAccess) {
                                return new ErrorResponse(EntryNotAuthorizedError.fromModel(model));
                            }

                            if (args.action === BulkActionName.from("moveToFolder")) {
                                const folderId = args.data?.folderId;
                                if (!folderId) {
                                    return new ErrorResponse({
                                        code: "VALIDATION_FAILED",
                                        message: `Missing "data.folderId" in the input.`
                                    });
                                }
                                if (!(await canMoveToFolder(context, folderId))) {
                                    return new ErrorResponse(
                                        EntryNotAuthorizedError.fromModel(model)
                                    );
                                }
                            }

                            const identity = context.container
                                .resolve(IdentityContext)
                                .getIdentity();

                            /* The task lists and changes entries without authorization, so its
                               query is limited here to the entries the caller may act on. */
                            const where = await restrictWhere(
                                context,
                                model,
                                args.action,
                                args.where
                            );

                            const response = await context.container
                                .resolve(TriggerTaskUseCase)
                                .execute({
                                    definition: BULK_ACTION_LIST_TASK_ID,
                                    input: {
                                        actionName: args.action,
                                        modelId: model.modelId,
                                        where,
                                        search: args.search,
                                        data: args.data,
                                        identity
                                    }
                                });

                            return new Response({
                                id: response.value.id
                            });
                        }
                    }
                },
                isApplicable: context =>
                    context.container.resolve(TenantContext).getTenant().id === tenant.id &&
                    // Bulk actions change entries: manage endpoint only.
                    context.container.resolve(HeadlessCmsEndpointConfig).type === "manage"
            });

            modelPlugin.name = `headless-cms.graphql.schema.bulkAction.${model.modelId}`;
            plugins.push(modelPlugin);
        }

        return plugins;
    }
}

export const BulkActionsGraphQLSchema = CmsGraphQLSchemaFactory.createImplementation({
    implementation: BulkActionsGraphQLSchemaImpl,
    dependencies: [RequestContainer]
});
