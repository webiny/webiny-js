import type { GlobalComponentRecord } from "@webiny/website-builder-sdk";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { type GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { ListGlobalComponentsGateway as GatewayAbstraction } from "./abstractions.js";

type ListGlobalComponentsResponse = {
    websiteBuilder: {
        listGlobalComponents: GraphQLResponseEnvelope<GlobalComponentRecord[]>;
    };
};

const LIST_GLOBAL_COMPONENTS = /* GraphQL */ `
    query ListGlobalComponents($language: String, $fallback: Boolean) {
        websiteBuilder {
            listGlobalComponents(language: $language, fallback: $fallback) {
                data {
                    name
                    language
                    elements
                    bindings
                }
                error {
                    code
                    data
                    message
                }
            }
        }
    }
`;

class ListGlobalComponentsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(params: GatewayAbstraction.Params) {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListGlobalComponentsResponse>({
                query: LIST_GLOBAL_COMPONENTS,
                variables: { language: params.language, fallback: params.fallback ?? false }
            });
            return response.websiteBuilder.listGlobalComponents;
        });
        return data;
    }
}

export const ListGlobalComponentsGateway = GatewayAbstraction.createImplementation({
    implementation: ListGlobalComponentsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
