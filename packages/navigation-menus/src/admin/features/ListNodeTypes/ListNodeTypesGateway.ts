import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import {
    NavigationMenuGatewayError,
    TRANSPORT_ERROR_CODE
} from "~/admin/domain/NavigationMenuGatewayError.js";
import type { NodeTypeInfo } from "~/admin/domain/NodeTypeInfo.js";
import { ListNodeTypesGateway as GatewayAbstraction } from "./abstractions.js";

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

interface ListNodeTypesErrorEnvelope {
    code: string | null;
    message: string | null;
    data: Record<string, unknown> | null;
}

interface ListNodeTypesEnvelope {
    data: NodeTypeInfo[] | null;
    error: ListNodeTypesErrorEnvelope | null;
}

interface ListNodeTypesNavigationMenus {
    listNodeTypes: ListNodeTypesEnvelope;
}

interface ListNodeTypesResponse {
    navigationMenus: ListNodeTypesNavigationMenus;
}

class ListNodeTypesGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(): Promise<NodeTypeInfo[]> {
        let envelope: ListNodeTypesEnvelope;
        try {
            const response = await this.client.execute<ListNodeTypesResponse>({
                query: LIST_NODE_TYPES
            });
            envelope = response.navigationMenus.listNodeTypes;
        } catch (e) {
            throw new NavigationMenuGatewayError({
                code: TRANSPORT_ERROR_CODE,
                message: e instanceof Error ? e.message : "Could not load the node types.",
                data: null
            });
        }

        if (envelope.error || envelope.data === null) {
            throw new NavigationMenuGatewayError({
                code: envelope.error?.code || TRANSPORT_ERROR_CODE,
                message: envelope.error?.message || "Could not load the node types.",
                data: envelope.error?.data ?? null
            });
        }

        return envelope.data;
    }
}

export const ListNodeTypesGateway = GatewayAbstraction.createImplementation({
    implementation: ListNodeTypesGatewayImpl,
    dependencies: [MainGraphQLClient]
});
