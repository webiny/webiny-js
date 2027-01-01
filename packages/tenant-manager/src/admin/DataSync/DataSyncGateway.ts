import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import type { DataSyncRecord } from "~/shared/DataSyncRecord.js";
import { DataSyncGateway as GatewayAbstraction } from "./abstractions.js";

const GET_DATA_SYNC = /* GraphQL */ `
    query GetDataSync {
        tenantManager {
            getDataSync {
                data {
                    id
                    status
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

interface GetDataSyncResponse {
    tenantManager: {
        getDataSync: GraphQLResponseEnvelope<DataSyncRecord | null>;
    };
}

class DataSyncGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async get(): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetDataSyncResponse>({
                query: GET_DATA_SYNC
            });
            return response.tenantManager.getDataSync;
        });
        return data;
    }
}

export const DataSyncGateway = GatewayAbstraction.createImplementation({
    implementation: DataSyncGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
