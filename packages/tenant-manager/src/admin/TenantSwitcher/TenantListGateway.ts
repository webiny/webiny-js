import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { TenantListGateway as GatewayAbstraction } from "./abstractions.js";
import { Tenant } from "../../shared/Tenant.js";
import type { TenantDto } from "../../shared/Tenant.js";

const LIST_SWITCHER_TENANTS = /* GraphQL */ `
    query ListSwitcherTenants($search: String) {
        tenantManager {
            listSwitcherTenants(search: $search) {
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

type ListSwitcherTenantsResponse = {
    tenantManager: {
        listSwitcherTenants: {
            data: TenantDto[] | null;
            error: { code: string; message: string } | null;
        };
    };
};

class TenantListGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async listTenants(search?: string): Promise<Tenant[]> {
        const response = await this.client.execute<ListSwitcherTenantsResponse>({
            query: LIST_SWITCHER_TENANTS,
            variables: { search: search || null }
        });

        const envelope = response.tenantManager.listSwitcherTenants;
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
