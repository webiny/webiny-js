import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { NodeFieldsData } from "~/admin/domain/NodeFieldDefinition.js";
import { ListNodeFieldsGateway as GatewayAbstraction } from "./abstractions/index.js";

const LIST_NODE_FIELDS = /* GraphQL */ `
    query ListNodeFields {
        navigationMenus {
            listNodeFields {
                data {
                    fields
                    layout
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

interface ListNodeFieldsEnvelope {
    data: NodeFieldsData | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface ListNodeFieldsNavigationMenus {
    listNodeFields: ListNodeFieldsEnvelope;
}

interface ListNodeFieldsResponse {
    navigationMenus: ListNodeFieldsNavigationMenus;
}

class ListNodeFieldsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListNodeFieldsResponse>({
                query: LIST_NODE_FIELDS
            });
            return response.navigationMenus.listNodeFields;
        });

        if (data === null) {
            throw new GatewayError({ message: "Could not load the node fields." });
        }

        return data;
    }
}

export const ListNodeFieldsGateway = GatewayAbstraction.createImplementation({
    implementation: ListNodeFieldsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
