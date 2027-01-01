import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import {
    TenantStoragesGateway as GatewayAbstraction,
    type TenantStoragesData
} from "./abstractions.js";

const LIST_STORAGES = /* GraphQL */ `
    query ListTenantStorages {
        tenantManager {
            listStorages {
                data {
                    storages {
                        id
                        label
                        type
                        isDefault
                        retired
                        canMoveTenantsFrom
                        canMoveTenantsTo
                    }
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

interface ListStoragesResponse {
    tenantManager: {
        listStorages: GraphQLResponseEnvelope<TenantStoragesData | null>;
    };
}

class TenantStoragesGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async listStorages(): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListStoragesResponse>({
                query: LIST_STORAGES
            });
            return response.tenantManager.listStorages;
        });
        return data;
    }
}

export const TenantStoragesGateway = GatewayAbstraction.createImplementation({
    implementation: TenantStoragesGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
