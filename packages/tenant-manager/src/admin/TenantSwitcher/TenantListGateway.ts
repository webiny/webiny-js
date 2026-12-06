import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { TenantListGateway as GatewayAbstraction } from "./abstractions.js";
import { Tenant } from "../../shared/Tenant.js";
import type { TenantDto } from "../../shared/Tenant.js";

const LIST_ACCESSIBLE_TENANTS = /* GraphQL */ `
    query ListAccessibleTenants($search: String, $limit: Int) {
        tenantManager {
            listAccessibleTenants(search: $search, limit: $limit) {
                data {
                    id
                    values
                }
                error {
                    code
                    message
                    data
                }
            }
        }
    }
`;

interface ListAccessibleTenantsResponse {
    tenantManager: {
        listAccessibleTenants: GraphQLResponseEnvelope<TenantDto[] | null>;
    };
}

class TenantListGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async listTenants(search?: string, limit?: number): GatewayAbstraction.Return {
        const { data: dtos } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListAccessibleTenantsResponse>({
                query: LIST_ACCESSIBLE_TENANTS,
                variables: { search: search || null, limit: limit ?? null }
            });
            return response.tenantManager.listAccessibleTenants;
        });

        return (dtos ?? []).map(dto => Tenant.from(dto));
    }
}

export const TenantListGateway = GatewayAbstraction.createImplementation({
    implementation: TenantListGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
