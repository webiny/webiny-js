import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { ErrorResponse, Response } from "@webiny/api-graphql";
import { ListTenantStoragesUseCase } from "../features/TenantStorage/abstractions.js";

/** The storages of the deploy, for root's Tenant Manager. */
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
                # Its tenants keep running on it; no new tenant can be placed on it.
                retired: Boolean!
                # An installed tenant on it can be moved to another storage.
                canMoveTenantsFrom: Boolean!
                # An installed tenant on another storage can be moved to it.
                canMoveTenantsTo: Boolean!
            }

            type TenantManagerStorages {
                # The default storage first, then the declared ones, retired ones included.
                storages: [TenantManagerStorage!]!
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
