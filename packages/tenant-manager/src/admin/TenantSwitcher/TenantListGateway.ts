import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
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
                }
            }
        }
    }
`;

type ListAccessibleTenantsResponse = {
    tenantManager: {
        listAccessibleTenants: {
            data: TenantDto[] | null;
            error: { code: string; message: string } | null;
        };
    };
};

class TenantListGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async listTenants(search?: string, limit?: number): Promise<Tenant[]> {
        const response = await this.client.execute<ListAccessibleTenantsResponse>({
            query: LIST_ACCESSIBLE_TENANTS,
            variables: { search: search || null, limit: limit ?? null }
        });

        const envelope = response.tenantManager.listAccessibleTenants;
        if (envelope.error) {
            throw new Error(envelope.error.message);
        }

        return (envelope.data ?? []).map(dto => Tenant.from(dto));
    }
}

export const TenantListGateway = GatewayAbstraction.createImplementation({
    implementation: TenantListGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
