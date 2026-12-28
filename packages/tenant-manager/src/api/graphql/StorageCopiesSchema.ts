import { ErrorResponse } from "@webiny/api-graphql";
import { Response } from "@webiny/api-graphql";
import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { CopyTenantToStorageUseCase } from "../features/StorageCopy/abstractions.js";
import { ListStorageCopiesUseCase } from "../features/StorageCopy/abstractions.js";
import { SwitchTenantStorageUseCase } from "../features/StorageCopy/abstractions.js";

/* Moving an installed tenant to another storage, for root's Tenant Manager. */
class StorageCopiesSchemaImpl implements GraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("tenant-manager/StorageCopiesSchema");

    async execute(
        builder: GraphQLSchemaFactory.SchemaBuilder
    ): Promise<GraphQLSchemaFactory.SchemaBuilder> {
        builder.addTypeDefs(/* GraphQL */ `
            enum TenantManagerStorageCopyStatus {
                copying
                # Verified. The tenant can be switched to it.
                copied
                # A new copy can be started.
                failed
                # The tenant was switched to it.
                switched
            }

            type TenantManagerStorageCopyError {
                code: String!
                message: String!
            }

            type TenantManagerUnrecognisedRecords {
                count: Int!
                # Some of their keys.
                examples: [String!]!
            }

            type TenantManagerStorageCopyReport {
                # Records on the old storage that aren't in the copy.
                unrecognised: TenantManagerUnrecognisedRecords!
                # Models that no longer exist, but have entries, which were copied.
                missingModels: [String!]!
            }

            type TenantManagerStorageCopy {
                id: ID!
                tenantId: ID!
                # The storage the tenant was copied from.
                source: ID!
                # The storage the tenant was copied to.
                target: ID!
                status: TenantManagerStorageCopyStatus!
                # Changes made in the tenant after this can be missing from the copy.
                startedOn: DateTime!
                finishedOn: DateTime
                switchedOn: DateTime
                error: TenantManagerStorageCopyError
                # Set once the copy is verified.
                report: TenantManagerStorageCopyReport
            }

            type TenantManagerStorageCopyResponse {
                data: TenantManagerStorageCopy
                error: Error
            }

            type TenantManagerStorageCopiesResponse {
                data: [TenantManagerStorageCopy!]
                error: Error
            }

            extend type TenantManagerQuery {
                # The latest copy of each of these tenants (100 at most). One never copied is left out.
                listStorageCopies(tenantIds: [ID!]!): TenantManagerStorageCopiesResponse
            }

            extend type TenantManagerMutation {
                # Starts a copy in the background. The tenant stays on its storage.
                copyTenantToStorage(tenantId: ID!, storage: ID!): TenantManagerStorageCopyResponse
                # Makes the tenant run on its latest copy.
                switchTenantStorage(tenantId: ID!, copyId: ID!): TenantManagerStorageCopyResponse
            }
        `);

        builder.addResolver<ListStorageCopiesUseCase.Input>({
            path: "TenantManagerQuery.listStorageCopies",
            dependencies: [ListStorageCopiesUseCase],
            resolver: (listCopies: ListStorageCopiesUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await listCopies.execute(args);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<CopyTenantToStorageUseCase.Input>({
            path: "TenantManagerMutation.copyTenantToStorage",
            dependencies: [CopyTenantToStorageUseCase],
            resolver: (copyTenant: CopyTenantToStorageUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await copyTenant.execute(args);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<SwitchTenantStorageUseCase.Input>({
            path: "TenantManagerMutation.switchTenantStorage",
            dependencies: [SwitchTenantStorageUseCase],
            resolver: (switchStorage: SwitchTenantStorageUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await switchStorage.execute(args);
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

export const StorageCopiesSchema = GraphQLSchemaFactory.createImplementation({
    implementation: StorageCopiesSchemaImpl,
    dependencies: []
});
