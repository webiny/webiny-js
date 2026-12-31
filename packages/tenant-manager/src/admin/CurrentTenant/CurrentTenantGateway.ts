import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import type { DataSyncRecord } from "~/shared/DataSyncRecord.js";
import { CurrentTenantGateway as GatewayAbstraction } from "./abstractions.js";
import { Tenant, type TenantDto } from "../../shared/Tenant.js";

const GET_CURRENT_TENANT = /* GraphQL */ `
    query GetCurrentTenant {
        tenantManager {
            isDataSyncPossible
            getDataSync {
                data {
                    id
                    status
                }
                error {
                    code
                }
            }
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

interface DataSyncAnswer {
    data: DataSyncRecord | null;
    error: { code: string } | null;
}

interface GetCurrentTenantResponse {
    tenantManager: {
        isDataSyncPossible: boolean | null;
        getDataSync: DataSyncAnswer | null;
        getCurrentTenant: GraphQLResponseEnvelope<TenantDto | null>;
    };
}

class CurrentTenantGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async getTenant(): GatewayAbstraction.Return {
        let isDataSyncPossible = false;
        let dataSync: DataSyncRecord | null | undefined = undefined;
        const { data: dto } = await unwrapGraphQLResponse(async () => {
            const { tenantManager } = await this.client.execute<GetCurrentTenantResponse>({
                query: GET_CURRENT_TENANT
            });
            isDataSyncPossible = tenantManager.isDataSyncPossible ?? false;
            dataSync = this.readDataSync(tenantManager.getDataSync);
            return tenantManager.getCurrentTenant;
        });

        return dto ? { tenant: Tenant.from(dto), isDataSyncPossible, dataSync } : null;
    }

    /* The tenant loads without it too, so a failure isn't thrown. */
    private readDataSync(answer: DataSyncAnswer | null): DataSyncRecord | null | undefined {
        return !answer || answer.error ? undefined : answer.data;
    }
}

export const CurrentTenantGateway = GatewayAbstraction.createImplementation({
    implementation: CurrentTenantGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
