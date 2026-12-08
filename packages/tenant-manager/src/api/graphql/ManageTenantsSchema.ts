import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { ErrorResponse } from "@webiny/api-graphql";
import { ListResponse } from "@webiny/api-graphql";
import { Response } from "@webiny/api-graphql";
import { ListTenantsUseCase } from "../features/ListTenants/abstractions.js";
import { DeleteTenantEntryUseCase } from "../features/DeleteTenantEntry/abstractions.js";

/**
 * Lets any tenant manage the tenants below it without the CMS API: their entries are in root's CMS,
 * where only root has the Tenant model.
 */
class ManageTenantsSchema implements GraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("tenant-manager/ManageTenantsSchema");

    async execute(
        builder: GraphQLSchemaFactory.SchemaBuilder
    ): Promise<GraphQLSchemaFactory.SchemaBuilder> {
        builder.addTypeDefs(/* GraphQL */ `
            type TenantListMeta {
                # Pass as after to get the next page; null on the last page.
                cursor: String
                hasMoreItems: Boolean!
            }

            type TenantListResponse {
                data: [Tenant!]
                meta: TenantListMeta
                error: Error
            }

            extend type TenantManagerQuery {
                # The current tenant's direct children, or with descendants every tenant below it,
                # a page at a time (limit defaults to 50, at most 1000).
                listTenants(descendants: Boolean, limit: Int, after: String): TenantListResponse
            }

            extend type TenantManagerMutation {
                deleteTenant(tenantId: ID!): BooleanResponse
            }
        `);

        builder.addResolver<{
            descendants?: boolean | null;
            limit?: number | null;
            after?: string | null;
        }>({
            path: "TenantManagerQuery.listTenants",
            dependencies: [ListTenantsUseCase],
            resolver: (listTenants: ListTenantsUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await listTenants.execute({
                        descendants: args.descendants === true,
                        limit: args.limit ?? undefined,
                        after: args.after ?? null
                    });
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    const { tenants, meta } = result.value;
                    return new ListResponse(
                        tenants.map(tenant => ({ id: tenant.id, values: tenant.values })),
                        meta
                    );
                };
            }
        });

        builder.addResolver<{ tenantId: string }>({
            path: "TenantManagerMutation.deleteTenant",
            dependencies: [DeleteTenantEntryUseCase],
            resolver: (deleteTenant: DeleteTenantEntryUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await deleteTenant.execute(args.tenantId);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(true);
                };
            }
        });

        return builder;
    }
}

export default GraphQLSchemaFactory.createImplementation({
    implementation: ManageTenantsSchema,
    dependencies: []
});
