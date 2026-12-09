import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { EnableTenantGateway as GatewayAbstraction } from "./abstractions.js";

const ENABLE_TENANT = /* GraphQL */ `
    mutation EnableTenant($tenantId: ID!) {
        tenantManager {
            enableTenant(tenantId: $tenantId) {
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

interface EnableTenantResponse {
    tenantManager: {
        enableTenant: GraphQLResponseEnvelope<boolean | null>;
    };
}

class EnableTenantGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async enableTenant(tenantId: string): GatewayAbstraction.Return {
        await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<EnableTenantResponse>({
                query: ENABLE_TENANT,
                variables: { tenantId }
            });
            return response.tenantManager.enableTenant;
        });
    }
}

export const EnableTenantGateway = GatewayAbstraction.createImplementation({
    implementation: EnableTenantGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
