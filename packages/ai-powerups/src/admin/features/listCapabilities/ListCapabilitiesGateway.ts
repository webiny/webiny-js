import { MainGraphQLClient } from "@webiny/app/exports/admin.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { ListCapabilitiesGateway as GatewayAbstraction } from "./abstractions.js";
import type { AiCapability } from "./abstractions.js";

const LIST_CAPABILITIES = /* GraphQL */ `
    query ListAiCapabilities {
        aiPowerUps {
            listCapabilities {
                id
                label
                description
                defaultRole
            }
        }
    }
`;

type ListCapabilitiesResponse = {
    aiPowerUps: {
        listCapabilities: AiCapability[] | null;
    };
};

class ListCapabilitiesGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(): GatewayAbstraction.Return {
        // The query answers with a bare list, not a `{ data, error }` envelope: a failure comes
        // back as a GraphQL error, which `unwrapGraphQLResponse` turns into a `GatewayError`.
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListCapabilitiesResponse>({
                query: LIST_CAPABILITIES
            });
            return { data: response.aiPowerUps.listCapabilities ?? [] };
        });
        return data;
    }
}

export const ListCapabilitiesGateway = GatewayAbstraction.createImplementation({
    implementation: ListCapabilitiesGatewayImpl,
    dependencies: [MainGraphQLClient]
});
