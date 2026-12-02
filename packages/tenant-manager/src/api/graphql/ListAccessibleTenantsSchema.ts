import { Response } from "@webiny/api-graphql";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { ErrorResponse } from "@webiny/api-graphql";
import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { ListAccessibleTenantsUseCase } from "../features/ListAccessibleTenants/abstractions.js";

class ListAccessibleTenantsSchema implements GraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("tenant-manager/ListAccessibleTenantsSchema");

    async execute(
        builder: GraphQLSchemaFactory.SchemaBuilder
    ): Promise<GraphQLSchemaFactory.SchemaBuilder> {
        builder.addTypeDefs(/* GraphQL */ `
            type AccessibleTenantListResponse {
                data: [Tenant!]
                error: Error
            }

            extend type TenantManagerQuery {
                listAccessibleTenants(search: String, limit: Int): AccessibleTenantListResponse
            }
        `);

        builder.addResolver<{ search?: string; limit?: number }>({
            path: "TenantManagerQuery.listAccessibleTenants",
            dependencies: [ListAccessibleTenantsUseCase],
            resolver: (listAccessibleTenants: ListAccessibleTenantsUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await listAccessibleTenants.execute({
                        search: args.search,
                        limit: args.limit ?? undefined
                    });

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
    implementation: ListAccessibleTenantsSchema,
    dependencies: []
});
