import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { DisableTenantGateway as GatewayAbstraction } from "./abstractions.js";

const DISABLE_TENANT = /* GraphQL */ `
    mutation DisableTenant($tenantId: ID!) {
        tenantManager {
            disableTenant(tenantId: $tenantId) {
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

interface DisableTenantResponse {
    tenantManager: {
        disableTenant: GraphQLResponseEnvelope<boolean | null>;
    };
}

class DisableTenantGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async disableTenant(tenantId: string): GatewayAbstraction.Return {
        await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<DisableTenantResponse>({
                query: DISABLE_TENANT,
                variables: { tenantId }
            });
            return response.tenantManager.disableTenant;
        });
    }
}

export const DisableTenantGateway = GatewayAbstraction.createImplementation({
    implementation: DisableTenantGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
