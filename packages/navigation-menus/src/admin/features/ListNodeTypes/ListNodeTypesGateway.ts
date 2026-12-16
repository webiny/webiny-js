import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { NodeTypeInfo } from "~/admin/domain/NodeTypeInfo.js";
import { ListNodeTypesGateway as GatewayAbstraction } from "./abstractions/index.js";

const LIST_NODE_TYPES = /* GraphQL */ `
    query ListNodeTypes {
        navigationMenus {
            listNodeTypes {
                data {
                    type
                    label
                    group
                    languageAware
                    expands
                    overridableSettings {
                        overrideKey
                        settingKey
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

interface ListNodeTypesEnvelope {
    data: NodeTypeInfo[] | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface ListNodeTypesNavigationMenus {
    listNodeTypes: ListNodeTypesEnvelope;
}

interface ListNodeTypesResponse {
    navigationMenus: ListNodeTypesNavigationMenus;
}

class ListNodeTypesGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListNodeTypesResponse>({
                query: LIST_NODE_TYPES
            });
            return response.navigationMenus.listNodeTypes;
        });

        if (data === null) {
            throw new GatewayError({ message: "Could not load the node types." });
        }

        return data;
    }
}

export const ListNodeTypesGateway = GatewayAbstraction.createImplementation({
    implementation: ListNodeTypesGatewayImpl,
    dependencies: [MainGraphQLClient]
});
