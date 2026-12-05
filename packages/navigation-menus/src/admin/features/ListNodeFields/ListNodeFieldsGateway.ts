import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import {
    NavigationMenuGatewayError,
    TRANSPORT_ERROR_CODE
} from "~/admin/domain/NavigationMenuGatewayError.js";
import type { NodeFieldsData } from "~/admin/domain/NodeFieldDefinition.js";
import { ListNodeFieldsGateway as GatewayAbstraction } from "./abstractions.js";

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

interface ListNodeFieldsErrorEnvelope {
    code: string | null;
    message: string | null;
    data: Record<string, unknown> | null;
}

interface ListNodeFieldsEnvelope {
    data: NodeFieldsData | null;
    error: ListNodeFieldsErrorEnvelope | null;
}

interface ListNodeFieldsNavigationMenus {
    listNodeFields: ListNodeFieldsEnvelope;
}

interface ListNodeFieldsResponse {
    navigationMenus: ListNodeFieldsNavigationMenus;
}

class ListNodeFieldsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(): Promise<NodeFieldsData> {
        let envelope: ListNodeFieldsEnvelope;
        try {
            const response = await this.client.execute<ListNodeFieldsResponse>({
                query: LIST_NODE_FIELDS
            });
            envelope = response.navigationMenus.listNodeFields;
        } catch (e) {
            throw new NavigationMenuGatewayError({
                code: TRANSPORT_ERROR_CODE,
                message: e instanceof Error ? e.message : "Could not load the node fields.",
                data: null
            });
        }

        if (envelope.error || envelope.data === null) {
            throw new NavigationMenuGatewayError({
                code: envelope.error?.code || TRANSPORT_ERROR_CODE,
                message: envelope.error?.message || "Could not load the node fields.",
                data: envelope.error?.data ?? null
            });
        }

        return envelope.data;
    }
}

export const ListNodeFieldsGateway = GatewayAbstraction.createImplementation({
    implementation: ListNodeFieldsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
