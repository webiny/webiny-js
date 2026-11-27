import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { ErrorResponse, Response } from "@webiny/api-graphql";
import { ListTenantStoragesUseCase } from "../features/TenantStorage/abstractions.js";

/** The storages of the deploy, for root's storage picker and Storage column (`perTenantStorage`). */
class TenantStoragesSchema implements GraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("tenant-manager/TenantStoragesSchema");

    async execute(
        builder: GraphQLSchemaFactory.SchemaBuilder
    ): Promise<GraphQLSchemaFactory.SchemaBuilder> {
        builder.addTypeDefs(/* GraphQL */ `
            type TenantManagerStorage {
                id: ID!
                label: String!
                type: String!
                isDefault: Boolean!
            }

            type TenantManagerTenantStorage {
                tenantId: ID!
                storageId: ID!
                storageLabel: String!
            }

            type TenantManagerStorages {
                # What a new tenant can be placed on: the default storage first, none retired.
                storages: [TenantManagerStorage!]!
                # Every tenant's storage, from its core record.
                tenants: [TenantManagerTenantStorage!]!
            }

            type TenantManagerStoragesResponse {
                data: TenantManagerStorages
                error: Error
            }

            extend type TenantManagerQuery {
                listStorages: TenantManagerStoragesResponse
            }
        `);

        builder.addResolver({
            path: "TenantManagerQuery.listStorages",
            dependencies: [ListTenantStoragesUseCase],
            resolver: (listStorages: ListTenantStoragesUseCase.Interface) => {
                return async () => {
                    const result = await listStorages.execute();
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        return builder;
    }
}

export default GraphQLSchemaFactory.createImplementation({
    implementation: TenantStoragesSchema,
    dependencies: []
});
