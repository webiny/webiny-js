import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { CurrentTenantGateway as GatewayAbstraction } from "./abstractions.js";
import { Tenant } from "../../shared/Tenant.js";
import { type TenantDto } from "../../shared/Tenant.js";

const GET_CURRENT_TENANT = /* GraphQL */ `
    query GetCurrentTenant {
        tenantManager {
            getCurrentTenant {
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

interface GetCurrentTenantResponse {
    tenantManager: {
        getCurrentTenant: GraphQLResponseEnvelope<TenantDto | null>;
    };
}

class CurrentTenantGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async getTenant(): GatewayAbstraction.Return {
        const { data: dto } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetCurrentTenantResponse>({
                query: GET_CURRENT_TENANT
            });
            return response.tenantManager.getCurrentTenant;
        });

        return dto ? Tenant.from(dto) : null;
    }
}

export const CurrentTenantGateway = GatewayAbstraction.createImplementation({
    implementation: CurrentTenantGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
