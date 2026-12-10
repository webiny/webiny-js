import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { InstallTenantGateway as GatewayAbstraction } from "./abstractions.js";

const INSTALL_TENANT = /* GraphQL */ `
    mutation InstallTenant($tenantId: ID!) {
        tenantManager {
            installTenant(tenantId: $tenantId) {
                data
                error {
                    code
                    message
                    data
                }
            }
        }
    }
`;

interface InstallTenantResponse {
    tenantManager: {
        installTenant: GraphQLResponseEnvelope<boolean | null>;
    };
}

class InstallTenantGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async installTenant(tenantId: string): GatewayAbstraction.Return {
        await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<InstallTenantResponse>({
                query: INSTALL_TENANT,
                variables: { tenantId }
            });
            return response.tenantManager.installTenant;
        });
    }
}

export const InstallTenantGateway = GatewayAbstraction.createImplementation({
    implementation: InstallTenantGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
