import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { TenantStoragesGateway as GatewayAbstraction, type TenantStoragesData } from "./abstractions.js";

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
                    }
                    tenants {
                        tenantId
                        storageId
                        storageLabel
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
        listStorages: {
            data: TenantStoragesData | null;
            error: { code: string; message: string; data: unknown } | null;
        };
    };
}

class TenantStoragesGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async listStorages(): Promise<TenantStoragesData> {
        const response = await this.client.execute<ListStoragesResponse>({
            query: LIST_STORAGES
        });

        const envelope = response.tenantManager.listStorages;
        if (envelope.error) {
            throw new Error(envelope.error.message);
        }
        if (!envelope.data) {
            throw new Error("Unable to load the tenant storages.");
        }
        return envelope.data;
    }
}

export const TenantStoragesGateway = GatewayAbstraction.createImplementation({
    implementation: TenantStoragesGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
