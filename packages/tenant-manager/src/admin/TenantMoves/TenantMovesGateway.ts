import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import type { TenantMoveSummary } from "~/admin/domain/TenantMove.js";
import { TenantMovesGateway as GatewayAbstraction } from "./abstractions.js";

const MOVE_FIELDS = /* GraphQL */ `
    id
    tenantId
    source
    target
    status
    startedOn
    requestedOn
    switchedOn
    error {
        code
        message
    }
`;

const ERROR_FIELDS = /* GraphQL */ `
    code
    message
    data
`;

const LIST_MOVES = /* GraphQL */ `
    query ListTenantMoves($tenantIds: [ID!]!) {
        tenantManager {
            listTenantMoves(tenantIds: $tenantIds) {
                data {
                    ${MOVE_FIELDS}
                }
                error {
                    ${ERROR_FIELDS}
                }
            }
        }
    }
`;

const START_MOVE = /* GraphQL */ `
    mutation MoveTenantToStorage($tenantId: ID!, $storage: ID!) {
        tenantManager {
            moveTenantToStorage(tenantId: $tenantId, storage: $storage) {
                data {
                    ${MOVE_FIELDS}
                }
                error {
                    ${ERROR_FIELDS}
                }
            }
        }
    }
`;

const RETRY_MOVE = /* GraphQL */ `
    mutation RetryTenantMove($tenantId: ID!, $moveId: ID!) {
        tenantManager {
            retryTenantMove(tenantId: $tenantId, moveId: $moveId) {
                data {
                    ${MOVE_FIELDS}
                }
                error {
                    ${ERROR_FIELDS}
                }
            }
        }
    }
`;

interface ListMovesResponse {
    tenantManager: {
        listTenantMoves: GraphQLResponseEnvelope<TenantMoveSummary[] | null>;
    };
}

interface StartMoveResponse {
    tenantManager: {
        moveTenantToStorage: GraphQLResponseEnvelope<TenantMoveSummary | null>;
    };
}

interface RetryMoveResponse {
    tenantManager: {
        retryTenantMove: GraphQLResponseEnvelope<TenantMoveSummary | null>;
    };
}

class TenantMovesGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async list(tenantIds: string[]): GatewayAbstraction.ListReturn {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListMovesResponse>({
                query: LIST_MOVES,
                variables: { tenantIds }
            });
            return response.tenantManager.listTenantMoves;
        });
        return data ?? [];
    }

    async start(tenantId: string, storage: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<StartMoveResponse>({
                query: START_MOVE,
                variables: { tenantId, storage }
            });
            return response.tenantManager.moveTenantToStorage;
        });
        return data;
    }

    async retry(tenantId: string, moveId: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<RetryMoveResponse>({
                query: RETRY_MOVE,
                variables: { tenantId, moveId }
            });
            return response.tenantManager.retryTenantMove;
        });
        return data;
    }
}

export const TenantMovesGateway = GatewayAbstraction.createImplementation({
    implementation: TenantMovesGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
