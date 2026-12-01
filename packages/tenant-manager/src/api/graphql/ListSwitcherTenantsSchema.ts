import { Response } from "@webiny/api-graphql";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { ErrorResponse } from "@webiny/api-graphql";
import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { ListSwitcherTenantsUseCase } from "../features/ListSwitcherTenants/abstractions.js";

class ListSwitcherTenantsSchema implements GraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("tenant-manager/ListSwitcherTenantsSchema");

    async execute(
        builder: GraphQLSchemaFactory.SchemaBuilder
    ): Promise<GraphQLSchemaFactory.SchemaBuilder> {
        builder.addTypeDefs(/* GraphQL */ `
            type TenantSwitcherListResponse {
                data: [Tenant!]
                error: Error
            }

            extend type TenantManagerQuery {
                listSwitcherTenants(search: String): TenantSwitcherListResponse
            }
        `);

        builder.addResolver<{ search?: string }>({
            path: "TenantManagerQuery.listSwitcherTenants",
            dependencies: [ListSwitcherTenantsUseCase],
            resolver: (listSwitcherTenants: ListSwitcherTenantsUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await listSwitcherTenants.execute({ search: args.search });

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
    implementation: ListSwitcherTenantsSchema,
    dependencies: []
});
