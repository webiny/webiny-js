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
                listAccessibleTenants(search: String): AccessibleTenantListResponse
            }
        `);

        builder.addResolver<{ search?: string }>({
            path: "TenantManagerQuery.listAccessibleTenants",
            dependencies: [ListAccessibleTenantsUseCase],
            resolver: (listAccessibleTenants: ListAccessibleTenantsUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await listAccessibleTenants.execute({ search: args.search });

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
