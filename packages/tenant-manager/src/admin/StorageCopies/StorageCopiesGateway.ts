import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import type { StorageCopyRecord } from "~/shared/StorageCopyRecord.js";
import { StorageCopiesGateway as GatewayAbstraction } from "./abstractions.js";

const COPY_FIELDS = /* GraphQL */ `
    id
    tenantId
    source
    target
    status
    startedOn
    finishedOn
    switchedOn
    error {
        code
        message
    }
    report {
        missingModels
        unrecognised {
            count
            examples
        }
    }
`;

const ERROR_FIELDS = /* GraphQL */ `
    code
    message
    data
`;

const LIST_COPIES = /* GraphQL */ `
    query ListTenantStorageCopies($tenantIds: [ID!]!) {
        tenantManager {
            listStorageCopies(tenantIds: $tenantIds) {
                data {
                    ${COPY_FIELDS}
                }
                error {
                    ${ERROR_FIELDS}
                }
            }
        }
    }
`;

const START_COPY = /* GraphQL */ `
    mutation CopyTenantToStorage($tenantId: ID!, $storage: ID!) {
        tenantManager {
            copyTenantToStorage(tenantId: $tenantId, storage: $storage) {
                data {
                    ${COPY_FIELDS}
                }
                error {
                    ${ERROR_FIELDS}
                }
            }
        }
    }
`;

const SWITCH_STORAGE = /* GraphQL */ `
    mutation SwitchTenantStorage($tenantId: ID!, $copyId: ID!) {
        tenantManager {
            switchTenantStorage(tenantId: $tenantId, copyId: $copyId) {
                data {
                    ${COPY_FIELDS}
                }
                error {
                    ${ERROR_FIELDS}
                }
            }
        }
    }
`;

interface ListCopiesResponse {
    tenantManager: {
        listStorageCopies: GraphQLResponseEnvelope<StorageCopyRecord[] | null>;
    };
}

interface StartCopyResponse {
    tenantManager: {
        copyTenantToStorage: GraphQLResponseEnvelope<StorageCopyRecord | null>;
    };
}

interface SwitchStorageResponse {
    tenantManager: {
        switchTenantStorage: GraphQLResponseEnvelope<StorageCopyRecord | null>;
    };
}

class StorageCopiesGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async list(tenantIds: string[]): GatewayAbstraction.ListReturn {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListCopiesResponse>({
                query: LIST_COPIES,
                variables: { tenantIds }
            });
            return response.tenantManager.listStorageCopies;
        });
        return data ?? [];
    }

    async start(tenantId: string, storage: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<StartCopyResponse>({
                query: START_COPY,
                variables: { tenantId, storage }
            });
            return response.tenantManager.copyTenantToStorage;
        });
        return data;
    }

    async switchTo(tenantId: string, copyId: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<SwitchStorageResponse>({
                query: SWITCH_STORAGE,
                variables: { tenantId, copyId }
            });
            return response.tenantManager.switchTenantStorage;
        });
        return data;
    }
}

export const StorageCopiesGateway = GatewayAbstraction.createImplementation({
    implementation: StorageCopiesGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
