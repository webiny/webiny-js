import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { createModelSchemaKey } from "@webiny/api-headless-cms/utils/createModelSchemaKey.js";
import { Response } from "@webiny/api-graphql";
import { ErrorResponse } from "@webiny/api-graphql";
import { renderInputFields } from "@webiny/api-headless-cms/utils/renderInputFields.js";
import { CreateTenantUseCase } from "../features/CreateTenant/abstractions.js";
import { UpdateTenantUseCase } from "../features/UpdateTenant/abstractions.js";
import { RootTenantCms } from "../features/RootTenantCms/abstractions.js";
import { ListModelsUseCase } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";
import { CmsModelFieldToGraphQLRegistry } from "@webiny/api-headless-cms/exports/api/cms/graphql.js";
import type { TenantExtensions } from "~/shared/Tenant.js";

interface IUpdateTenantArgs {
    tenantId: string;
    input: {
        name?: string;
        description?: string;
        extensions?: TenantExtensions;
    };
}

/**
 * Creating and updating a tenant. The input's `extensions` follow the Tenant model, which exists
 * only in root's scope (every tenant's entry is in root's CMS), so the model is read there.
 */
class CreateTenantSchema implements GraphQLSchemaFactory.Interface {
    constructor(
        private rootTenantCms: RootTenantCms.Interface,
        private readonly fieldRegistry: CmsModelFieldToGraphQLRegistry.Interface
    ) {}

    async getSchemaKey(): Promise<string> {
        const models = await this.loadModels();
        if (!models) {
            return "TenantManager/CreateTenant:no-models";
        }

        const model = models.find(m => m.modelId === TENANT_MODEL_ID);
        if (!model) {
            return "TenantManager/CreateTenant:no-tenant-model";
        }

        const modelKey = createModelSchemaKey([model], models);
        return `TenantManager/CreateTenant:${modelKey}`;
    }

    async execute(
        builder: GraphQLSchemaFactory.SchemaBuilder
    ): Promise<GraphQLSchemaFactory.SchemaBuilder> {
        const inputCreateFields = await this.getExtensionsInput();

        builder.addTypeDefs(/* GraphQL */ `
            ${inputCreateFields.map(f => f.typeDefs).join("\n")}

            input CreateTenantInput {
                id: ID
                name: String!
                description: String
                ${inputCreateFields.map(f => f.fields).join("\n")}
            }

            input UpdateTenantInput {
                name: String
                description: String
                ${inputCreateFields.map(f => f.fields).join("\n")}
            }
        `);

        builder.addTypeDefs(/* GraphQL */ `
            extend type TenantManagerMutation {
                createTenant(input: CreateTenantInput!): BooleanResponse
                updateTenant(tenantId: ID!, input: UpdateTenantInput!): BooleanResponse
            }
        `);

        builder.addResolver<{ input: CreateTenantUseCase.Input }>({
            path: "TenantManagerMutation.createTenant",
            dependencies: [CreateTenantUseCase],
            resolver: (createTenant: CreateTenantUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await createTenant.execute(args.input);

                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }

                    return new Response(true);
                };
            }
        });

        builder.addResolver<IUpdateTenantArgs>({
            path: "TenantManagerMutation.updateTenant",
            dependencies: [UpdateTenantUseCase],
            resolver: (updateTenant: UpdateTenantUseCase.Interface) => {
                return async ({ args }) => {
                    const { name, description, extensions } = args.input;
                    const result = await updateTenant.execute(args.tenantId, {
                        ...(name !== undefined ? { name } : {}),
                        ...(description !== undefined ? { description } : {}),
                        ...(extensions !== undefined ? { extensions } : {})
                    });

                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }

                    return new Response(true);
                };
            }
        });

        return builder;
    }

    // Root's full model list, or null when it can't be read.
    private async loadModels() {
        const modelsResult = await this.rootTenantCms.run(scope => {
            return scope.resolve(ListModelsUseCase).execute({
                includePlugins: true,
                includePrivate: false
            });
        });

        if (modelsResult.isFail()) {
            return null;
        }

        return modelsResult.value;
    }

    private async getExtensionsInput() {
        const models = await this.loadModels();
        if (!models) {
            return [
                {
                    typeDefs: "",
                    fields: "extensions: JSON"
                }
            ];
        }

        const model = models.find(m => m.modelId === TENANT_MODEL_ID);

        if (!model) {
            return [{ typeDefs: "", fields: "extensions: JSON" }];
        }

        const inputCreateFields = renderInputFields({
            models,
            model,
            fields: model.fields.filter(f => f.fieldId === "extensions"),
            fieldRegistry: this.fieldRegistry
        });

        return inputCreateFields;
    }
}

export default GraphQLSchemaFactory.createImplementation({
    implementation: CreateTenantSchema,
    dependencies: [RootTenantCms, CmsModelFieldToGraphQLRegistry]
});
