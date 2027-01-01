import { ErrorResponse } from "@webiny/api-graphql";
import { Response } from "@webiny/api-graphql";
import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { CheckDataSyncPossibleUseCase } from "../features/DataSync/abstractions.js";
import { GetDataSyncUseCase } from "../features/DataSync/abstractions.js";

/* For everybody in a tenant that was moved to another storage. */
class DataSyncSchemaImpl implements GraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("tenant-manager/DataSyncSchema");

    async execute(
        builder: GraphQLSchemaFactory.SchemaBuilder
    ): Promise<GraphQLSchemaFactory.SchemaBuilder> {
        builder.addTypeDefs(/* GraphQL */ `
            enum TenantManagerDataSyncStatus {
                # Some of the latest changes can still be missing.
                running
                # Some of the latest changes are missing, until root tries again.
                failed
                # Everything that people changed has arrived.
                finished
            }

            type TenantManagerDataSync {
                # The same for as long as it's about the same sync.
                id: ID!
                status: TenantManagerDataSyncStatus!
            }

            type TenantManagerDataSyncResponse {
                # Null when the current tenant wasn't moved.
                data: TenantManagerDataSync
                error: Error
            }

            extend type TenantManagerQuery {
                # Of the current tenant, for everybody in it.
                getDataSync: TenantManagerDataSyncResponse
                # Whether the current tenant can ever have one. If not, there's no need to ask for it.
                isDataSyncPossible: Boolean
            }
        `);

        builder.addResolver({
            path: "TenantManagerQuery.getDataSync",
            dependencies: [GetDataSyncUseCase],
            resolver: (getDataSync: GetDataSyncUseCase.Interface) => {
                return async () => {
                    const result = await getDataSync.execute();
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver({
            path: "TenantManagerQuery.isDataSyncPossible",
            dependencies: [CheckDataSyncPossibleUseCase],
            resolver: (checkPossible: CheckDataSyncPossibleUseCase.Interface) => {
                return async () => {
                    const result = await checkPossible.execute();
                    // The Admin reads it along with the current tenant, which must load either way.
                    return result.isOk() && result.value;
                };
            }
        });

        return builder;
    }
}

export const DataSyncSchema = GraphQLSchemaFactory.createImplementation({
    implementation: DataSyncSchemaImpl,
    dependencies: []
});
